// app/dashboard/work-periods/[periodId]/payment-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentDbUser } from "@/lib/current-user";
import { parseDateInput } from "@/lib/dates";
import {
  calculatePeriodEarnings,
  formatKES,
  summarizePeriodFinances,
} from "@/lib/earnings";
import type { ActionResult } from "../actions";

const paymentSchema = z.object({
  periodId: z.string().min(1),
  amount: z.coerce
    .number({ error: "Enter an amount" })
    .int("Use whole shillings")
    .min(1, "Amount must be at least KSh 1"),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
  method: z.string().trim().max(50).optional().default(""),
  reference: z.string().trim().max(100).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
});

function revalidateAll(periodId: string) {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/work-periods");
  revalidatePath(`/dashboard/work-periods/${periodId}`);
}

export async function recordPayment(input: unknown): Promise<ActionResult> {
  const user = await getCurrentDbUser();

  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors,
    };
  }

  const { periodId, amount, paidAt, method, reference, notes } = parsed.data;

  try {
    const result = await prisma.$transaction(
      async (tx): Promise<ActionResult> => {
        // Ownership check + everything needed to compute the balance
        const period = await tx.workPeriod.findFirst({
          where: { id: periodId, userId: user.id },
          include: {
            payments: { select: { amount: true } },
            deductions: { select: { amount: true } },
            workdays: {
              include: {
                sites: {
                  include: { activities: { select: { type: true } } },
                },
              },
            },
          },
        });

        if (!period) {
          return { success: false, error: "Work period not found." };
        }

        const earned = calculatePeriodEarnings(period.workdays);
        const { outstanding } = summarizePeriodFinances(
          earned,
          period.deductions,
          period.payments
        );

        if (earned === 0) {
          return {
            success: false,
            error: "Record some workdays before adding a payment.",
          };
        }

        // Overpayment guard: net payable (after deductions), on the server
        if (amount > outstanding) {
          return {
            success: false,
            error: "That is more than the outstanding balance.",
            fieldErrors: {
              amount: `Cannot exceed the outstanding balance of ${formatKES(outstanding)}`,
            },
          };
        }

        await tx.payment.create({
          data: {
            workPeriodId: period.id,
            amount,
            paidAt: parseDateInput(paidAt),
            method: method || null,
            reference: reference || null,
            notes: notes || null,
          },
        });

        return { success: true };
      }
    );

    if (result.success) revalidateAll(periodId);
    return result;
  } catch (error) {
    console.error("recordPayment failed:", error);
    return { success: false, error: "Could not save the payment. Try again." };
  }
}

export async function deletePayment(paymentId: string): Promise<ActionResult> {
  const user = await getCurrentDbUser();

  const payment = await prisma.payment.findFirst({
    where: { id: paymentId, workPeriod: { userId: user.id } },
    select: { id: true, workPeriodId: true },
  });

  if (!payment) {
    return { success: false, error: "Payment not found." };
  }

  await prisma.payment.delete({ where: { id: payment.id } });

  revalidateAll(payment.workPeriodId);
  return { success: true };
}