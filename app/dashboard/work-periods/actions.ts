// app/dashboard/work-periods/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentDbUser } from "@/lib/current-user";
import { parseDateInput } from "@/lib/dates";

export type ActionResult =
  | { success: true }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string>;
    };

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date");

const createWorkPeriodSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title is required")
      .max(100, "Keep the title under 100 characters"),
    startDate: dateString,
    endDate: dateString,
    expectedEarnings: z.coerce
      .number()
      .int("Use whole shillings")
      .min(0, "Cannot be negative"),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after the start date",
    path: ["endDate"],
  });

export async function createWorkPeriod(
  formData: FormData
): Promise<ActionResult> {
  // Always resolve the user on the server; never trust a client-sent user id
  const user = await getCurrentDbUser();

  const parsed = createWorkPeriodSchema.safeParse({
    title: formData.get("title") ?? "",
    startDate: formData.get("startDate") ?? "",
    endDate: formData.get("endDate") ?? "",
    expectedEarnings: formData.get("expectedEarnings") ?? "0",
  });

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

  const { title, startDate, endDate, expectedEarnings } = parsed.data;

  try {
    await prisma.workPeriod.create({
      data: {
        userId: user.id,
        title,
        startDate: parseDateInput(startDate),
        endDate: parseDateInput(endDate),
        expectedEarnings,
        currency: "KES",
      },
    });
  } catch (error) {
    console.error("createWorkPeriod failed:", error);
    return {
      success: false,
      error: "Could not save the work period. Please try again.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/work-periods");
  return { success: true };
}