// app/dashboard/work-periods/[periodId]/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentDbUser } from "@/lib/current-user";
import { parseDateInput } from "@/lib/dates";
import type { ActivityType } from "@/lib/earnings";
import type { ActionResult } from "../actions";
import { getRatesForDate } from "@/lib/rates";

const SETUP_TYPES = [
  "POWER_SETUP",
  "EVENT_FACILITATION",
  "SETDOWN",
] as const;

const siteSchema = z
  .object({
    venue: z.string().trim().min(1, "Venue is required").max(100),
    eventName: z.string().trim().max(100).optional().default(""),
    loadingCount: z.number().int().min(0).max(50),
    pickingDroppingCount: z.number().int().min(0).max(50),
    setupActivities: z.array(z.enum(SETUP_TYPES)),
  })
  .refine(
    (s) =>
      s.loadingCount + s.pickingDroppingCount + s.setupActivities.length > 0,
    { message: "Add at least one activity", path: ["activities"] }
  );

const addWorkdaySchema = z.object({
  periodId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
  notes: z.string().trim().max(500).optional().default(""),
  sites: z.array(siteSchema).min(1, "Add at least one site").max(10),
});

export async function addWorkday(input: unknown): Promise<ActionResult> {
  const user = await getCurrentDbUser();

  const parsed = addWorkdaySchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "form";
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors,
    };
  }

  const { periodId, date: dateStr, notes, sites } = parsed.data;

  // Ownership check: the period must belong to the signed-in user
  const period = await prisma.workPeriod.findFirst({
    where: { id: periodId, userId: user.id },
    select: { id: true, startDate: true, endDate: true },
  });
  if (!period) {
    return { success: false, error: "Work period not found." };
  }

  const date = parseDateInput(dateStr);
  if (date < period.startDate || date > period.endDate) {
    return {
      success: false,
      error: "The date is outside this work period.",
      fieldErrors: { date: "Pick a date within this work period" },
    };
  }
  const rates = await getRatesForDate(user.id, date);

  try {
    await prisma.$transaction(async (tx) => {
      // One workday per date. If it exists, new sites are added to it.
      const workday = await tx.workday.upsert({
        where: { workPeriodId_date: { workPeriodId: period.id, date } },
        update: notes ? { notes } : {},
        create: { workPeriodId: period.id, date, notes: notes || null },
      });

      for (const site of sites) {
        const types: ActivityType[] = [
          ...Array<ActivityType>(site.loadingCount).fill("LOADING"),
          ...Array<ActivityType>(site.pickingDroppingCount).fill(
            "PICKING_AND_DROPPING"
          ),
          ...site.setupActivities,
        ];

                await tx.workSite.create({
          data: {
            workdayId: workday.id,
            venue: site.venue,
            eventName: site.eventName || null,
            setupRate: rates.setupRate,
            loadingRate: rates.loadingRate,
            pickingDroppingRate: rates.pickingDroppingRate,
            activities: { create: types.map((type) => ({ type })) },
          },
        });
      }
    });
  } catch (error) {
    console.error("addWorkday failed:", error);
    return { success: false, error: "Could not save the workday. Try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/work-periods");
  revalidatePath(`/dashboard/work-periods/${periodId}`);
  return { success: true };
}

export async function deleteWorkday(workdayId: string): Promise<ActionResult> {
  const user = await getCurrentDbUser();

  // The relation filter guarantees you can only delete your own data
  const result = await prisma.workday.deleteMany({
    where: { id: workdayId, workPeriod: { userId: user.id } },
  });

  if (result.count === 0) {
    return { success: false, error: "Workday not found." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/work-periods");
  revalidatePath("/dashboard/work-periods/[periodId]", "page");
  return { success: true };
}