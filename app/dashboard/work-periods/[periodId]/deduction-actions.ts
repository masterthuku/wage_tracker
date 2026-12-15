// app/dashboard/work-periods/[periodId]/deduction-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentDbUser } from "@/lib/current-user";
import { parseDateInput, todayInNairobi } from "@/lib/dates";
import {
  DEDUCTION_CATEGORIES,
  calculatePeriodEarnings,
  formatKES,
  summarizePeriodFinances,
} from "@/lib/earnings";
import type { ActionResult } from "../actions";

const amountField = z.coerce
  .number({ error: "Enter an amount" })
  .int("Use whole shillings")
  .min(1, "Amount must be at least KSh 1");

const baseFields = {
  periodId: z.string().min(1),
  amount: amountField,
  notes: z.string().trim().max(200).optional().default(""),
};

const recordSchema = z.discriminatedUnion("mode", [
  z.object({
    ...baseFields,
    mode: z.literal("existing"),
    itemId: z.string().min(1, "Choose an item"),
  }),
  z.object({
    ...baseFields,
    mode: z.literal("new"),
    title: z.string().trim().min(1, "Name the item").max(100),
    category: z.enum(DEDUCTION_CATEGORIES),
    totalAmount: amountField,
  }),
]);

function revalidateAll(periodId: string) {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/deductions");
  revalidatePath("/dashboard/work-periods");
  revalidatePath(`/dashboard/work-periods/${periodId}`);
}

export async function recordDeduction(input: unknown): Promise<ActionResult> {
  const user = await getCurrentDbUser();

  const parsed = recordSchema.safeParse(input);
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

  const data = parsed.data;

  try {
    const result = await prisma.$transaction(
      async (tx): Promise<ActionResult> => {
        const period = await tx.workPeriod.findFirst({
          where: { id: data.periodId, userId: user.id },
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

        const gross = calculatePeriodEarnings(period.workdays);
        if (gross === 0) {
          return {
            success: false,
            error: "Record some workdays before adding a deduction.",
          };
        }

        // Cannot deduct more than what is still unpaid on this period
        const { outstanding } = summarizePeriodFinances(
          gross,
          period.deductions,
          period.payments
        );
        if (data.amount > outstanding) {
          return {
            success: false,
            error: "That is more than the outstanding balance.",
            fieldErrors: {
              amount: `Cannot exceed the outstanding balance of ${formatKES(outstanding)} for this period`,
            },
          };
        }

        let itemId: string;

        if (data.mode === "existing") {
          const item = await tx.deductionItem.findFirst({
            where: { id: data.itemId, userId: user.id },
            include: { deductions: { select: { amount: true } } },
          });
          if (!item) return { success: false, error: "Item not found." };

          const deducted = item.deductions.reduce((s, d) => s + d.amount, 0);
          const remaining = Math.max(item.totalAmount - deducted, 0);

          if (data.amount > remaining) {
            return {
              success: false,
              error: "That is more than what is left on this item.",
              fieldErrors: {
                amount: `Only ${formatKES(remaining)} is left on this item`,
              },
            };
          }
          itemId = item.id;
        } else {
          if (data.amount > data.totalAmount) {
            return {
              success: false,
              error: "That is more than the item's total.",
              fieldErrors: { amount: "Cannot exceed the item's total" },
            };
          }
          const item = await tx.deductionItem.create({
            data: {
              userId: user.id,
              title: data.title,
              category: data.category,
              totalAmount: data.totalAmount,
              incurredAt: parseDateInput(todayInNairobi()),
            },
          });
          itemId = item.id;
        }

        await tx.deduction.create({
          data: {
            workPeriodId: period.id,
            itemId,
            amount: data.amount,
            notes: data.notes || null,
          },
        });

        return { success: true };
      }
    );

    if (result.success) revalidateAll(data.periodId);
    return result;
  } catch (error) {
    console.error("recordDeduction failed:", error);
    return {
      success: false,
      error: "Could not save the deduction. Try again.",
    };
  }
}

export async function deleteDeduction(
  deductionId: string
): Promise<ActionResult> {
  const user = await getCurrentDbUser();

  const deduction = await prisma.deduction.findFirst({
    where: { id: deductionId, workPeriod: { userId: user.id } },
    select: { id: true, workPeriodId: true },
  });

  if (!deduction) {
    return { success: false, error: "Deduction not found." };
  }

  await prisma.deduction.delete({ where: { id: deduction.id } });

  revalidateAll(deduction.workPeriodId);
  return { success: true };
}