// app/dashboard/deductions/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentDbUser } from "@/lib/current-user";
import { parseDateInput } from "@/lib/dates";
import { DEDUCTION_CATEGORIES } from "@/lib/earnings";
import type { ActionResult } from "../work-periods/actions";

const itemSchema = z.object({
  title: z.string().trim().min(1, "Name the item").max(100),
  category: z.enum(DEDUCTION_CATEGORIES),
  totalAmount: z.coerce
    .number({ error: "Enter an amount" })
    .int("Use whole shillings")
    .min(1, "Amount must be at least KSh 1"),
  incurredAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
  notes: z.string().trim().max(200).optional().default(""),
});

export async function createDeductionItem(
  input: unknown
): Promise<ActionResult> {
  const user = await getCurrentDbUser();

  const parsed = itemSchema.safeParse(input);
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

  const { title, category, totalAmount, incurredAt, notes } = parsed.data;

  try {
    await prisma.deductionItem.create({
      data: {
        userId: user.id,
        title,
        category,
        totalAmount,
        incurredAt: parseDateInput(incurredAt),
        notes: notes || null,
      },
    });
  } catch (error) {
    console.error("createDeductionItem failed:", error);
    return { success: false, error: "Could not save the item. Try again." };
  }

  revalidatePath("/dashboard/deductions");
  return { success: true };
}

export async function deleteDeductionItem(id: string): Promise<ActionResult> {
  const user = await getCurrentDbUser();

  const item = await prisma.deductionItem.findFirst({
    where: { id, userId: user.id },
    select: { id: true, _count: { select: { deductions: true } } },
  });

  if (!item) return { success: false, error: "Item not found." };

  if (item._count.deductions > 0) {
    return {
      success: false,
      error:
        "Deductions have already been taken for this item. Delete those first.",
    };
  }

  await prisma.deductionItem.delete({ where: { id: item.id } });

  revalidatePath("/dashboard/deductions");
  return { success: true };
}