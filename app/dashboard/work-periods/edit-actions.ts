// app/dashboard/work-periods/edit-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentDbUser } from "@/lib/current-user";
import { formatDate, parseDateInput } from "@/lib/dates";
import type { ActionResult } from "./actions";

const updateSchema = z
  .object({
    periodId: z.string().min(1),
    title: z
      .string()
      .trim()
      .min(1, "Title is required")
      .max(100, "Keep the title under 100 characters"),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
    expectedEarnings: z.coerce
      .number()
      .int("Use whole shillings")
      .min(0, "Cannot be negative"),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after the start date",
    path: ["endDate"],
  });

export async function updateWorkPeriod(input: unknown): Promise<ActionResult> {
  const user = await getCurrentDbUser();

  const parsed = updateSchema.safeParse(input);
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

  const { periodId, title, startDate, endDate, expectedEarnings } = parsed.data;

  // Ownership check: only your own periods can be found here
  const period = await prisma.workPeriod.findFirst({
    where: { id: periodId, userId: user.id },
    select: { id: true },
  });
  if (!period) {
    return { success: false, error: "Work period not found." };
  }

  const start = parseDateInput(startDate);
  const end = parseDateInput(endDate);

  // Recorded workdays must stay inside the period
  const range = await prisma.workday.aggregate({
    where: { workPeriodId: period.id },
    _min: { date: true },
    _max: { date: true },
  });
  const earliest = range._min.date;
  const latest = range._max.date;

  const fieldErrors: Record<string, string> = {};
  if (earliest && start > earliest) {
    fieldErrors.startDate = `Workdays are recorded from ${formatDate(earliest)}. Start on or before that date.`;
  }
  if (latest && end < latest) {
    fieldErrors.endDate = `Workdays are recorded up to ${formatDate(latest)}. End on or after that date.`;
  }
  if (Object.keys(fieldErrors).length > 0) {
    return {
      success: false,
      error: "The dates must include every recorded workday.",
      fieldErrors,
    };
  }

  try {
    await prisma.workPeriod.update({
      where: { id: period.id },
      data: { title, startDate: start, endDate: end, expectedEarnings },
    });
  } catch (error) {
    console.error("updateWorkPeriod failed:", error);
    return { success: false, error: "Could not save the changes. Try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/work-periods");
  revalidatePath(`/dashboard/work-periods/${periodId}`);
  revalidatePath("/dashboard/reports");
  return { success: true };
}