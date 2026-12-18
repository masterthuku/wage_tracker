// app/dashboard/work-periods/[periodId]/workday-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentDbUser } from "@/lib/current-user";
import { parseDateInput } from "@/lib/dates";
import { getRatesForDate } from "@/lib/rates";
import { resolveSiteRates, type RateValues } from "@/lib/rate-utils";
import {
  NO_ACTIVITY,
  buildActivityEntries,
  hasAnyActivity,
  siteFieldsSchema,
} from "@/lib/site-schema";
import type { ActionResult } from "../actions";

const editSiteSchema = siteFieldsSchema
  .extend({ id: z.string().min(1).optional() })
  .refine(hasAnyActivity, NO_ACTIVITY);

const updateWorkdaySchema = z.object({
  workdayId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
  notes: z.string().trim().max(500).optional().default(""),
  sites: z.array(editSiteSchema).min(1, "Add at least one site").max(10),
});

export async function updateWorkday(input: unknown): Promise<ActionResult> {
  const user = await getCurrentDbUser();

  const parsed = updateWorkdaySchema.safeParse(input);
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

  const { workdayId, date: dateStr, notes, sites } = parsed.data;

  // Ownership check: the workday must belong to one of your periods
  const workday = await prisma.workday.findFirst({
    where: { id: workdayId, workPeriod: { userId: user.id } },
    include: {
      workPeriod: { select: { id: true, startDate: true, endDate: true } },
      sites: {
        select: {
          id: true,
          setupRate: true,
          loadingRate: true,
          pickingDroppingRate: true,
          truckDriverRate: true,
          vanDriverRate: true,
        },
      },
    },
  });
  if (!workday) {
    return { success: false, error: "Workday not found." };
  }

  const period = workday.workPeriod;
  const date = parseDateInput(dateStr);

  if (date < period.startDate || date > period.endDate) {
    return {
      success: false,
      error: "The date is outside this work period.",
      fieldErrors: { date: "Pick a date within this work period" },
    };
  }

  const dateChanged = date.getTime() !== workday.date.getTime();

  if (dateChanged) {
    const clash = await prisma.workday.findFirst({
      where: { workPeriodId: period.id, date, NOT: { id: workday.id } },
      select: { id: true },
    });
    if (clash) {
      return {
        success: false,
        error: "There is already a workday on that date.",
        fieldErrors: {
          date: "A workday already exists on this date. Edit that one instead.",
        },
      };
    }
  }

  // Every site id must belong to this workday, and appear only once
  const existing = new Map(workday.sites.map((s) => [s.id, s]));
  const keptIds = new Set<string>();
  for (const site of sites) {
    if (!site.id) continue;
    if (!existing.has(site.id) || keptIds.has(site.id)) {
      return {
        success: false,
        error: "A site on this day has changed. Close this window and try again.",
      };
    }
    keptIds.add(site.id);
  }

  const dateRates = await getRatesForDate(user.id, date);

  const prepared: Array<{
    site: (typeof sites)[number];
    rates: RateValues;
    activities: Array<{
      type: ReturnType<typeof buildActivityEntries>[number]["type"];
      vehiclePlate: string | null;
    }>;
  }> = [];
  for (const site of sites) {
    const stored: RateValues | null = site.id
      ? (existing.get(site.id) ?? null)
      : null;
    const rates = resolveSiteRates(dateRates, stored, dateChanged);

    if (site.trips.some((t) => t.vehicle === "TRUCK") && rates.truckDriverRate <= 0) {
      return {
        success: false,
        error:
          "No truck driver rate is set for this date. Add one on the Rates page.",
      };
    }
    if (site.trips.some((t) => t.vehicle === "VAN") && rates.vanDriverRate <= 0) {
      return {
        success: false,
        error:
          "No van driver rate is set for this date. Add one on the Rates page.",
      };
    }

    prepared.push({
      site,
      rates,
      activities: buildActivityEntries(site).map((e) => ({
        type: e.type,
        vehiclePlate: e.vehiclePlate ?? null,
      })),
    });
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        await tx.workday.update({
          where: { id: workday.id },
          data: { date, notes: notes || null },
        });

        // Sites removed in the form
        await tx.workSite.deleteMany({
          where: { workdayId: workday.id, id: { notIn: Array.from(keptIds) } },
        });

        // Existing sites start over with their new activities
        if (keptIds.size > 0) {
          await tx.workEntry.deleteMany({
            where: { siteId: { in: Array.from(keptIds) } },
          });
        }

        for (const { site, rates, activities } of prepared) {
          if (site.id) {
            await tx.workSite.update({
              where: { id: site.id },
              data: {
                venue: site.venue,
                eventName: site.eventName || null,
                ...rates,
                activities: { create: activities },
              },
            });
          } else {
            await tx.workSite.create({
              data: {
                workdayId: workday.id,
                venue: site.venue,
                eventName: site.eventName || null,
                ...rates,
                activities: { create: activities },
              },
            });
          }
        }
      },
      { timeout: 20_000, maxWait: 10_000 }
    );
  } catch (error) {
    console.error("updateWorkday failed:", error);
    return { success: false, error: "Could not save the changes. Try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/work-periods");
  revalidatePath(`/dashboard/work-periods/${period.id}`);
  revalidatePath("/dashboard/reports");
  return { success: true };
}