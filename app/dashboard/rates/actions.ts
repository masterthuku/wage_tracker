// app/dashboard/rates/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentDbUser } from "@/lib/current-user";
import { parseDateInput, toDateInputValue } from "@/lib/dates";
import { pickRates, type RateCardView } from "@/lib/rate-utils";

export type SaveRateResult =
  | { success: true; updatedSites: number }
  | { success: false; error: string; fieldErrors?: Record<string, string> };

const rate = z.coerce
  .number()
  .int("Use whole shillings")
  .min(1, "Enter a rate")
  .max(1_000_000, "That looks too high");

const driverRate = z.coerce
  .number()
  .int("Use whole shillings")
  .min(0, "Cannot be negative")
  .max(1_000_000, "That looks too high");

const rateSchema = z.object({
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
  setupRate: rate,
  loadingRate: rate,
  pickingDroppingRate: rate,
  truckDriverRate: driverRate,
  vanDriverRate: driverRate,
  applyToExisting: z.boolean(),
});

function revalidateRates() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/rates");
  revalidatePath("/dashboard/work-periods");
  revalidatePath("/dashboard/work-periods/[periodId]", "page");
}

export async function saveRateCard(input: unknown): Promise<SaveRateResult> {
  const user = await getCurrentDbUser();

  const parsed = rateSchema.safeParse(input);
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

  const {
    effectiveFrom,
    setupRate,
    loadingRate,
    pickingDroppingRate,
    truckDriverRate,
    vanDriverRate,
    applyToExisting,
  } = parsed.data;
  const date = parseDateInput(effectiveFrom);

  try {
    const updatedSites = await prisma.$transaction(async (tx) => {
      // Same start date = correction: replaces the earlier entry
      await tx.rateCard.upsert({
        where: { userId_effectiveFrom: { userId: user.id, effectiveFrom: date } },
        update: {
          setupRate,
          loadingRate,
          pickingDroppingRate,
          truckDriverRate,
          vanDriverRate,
        },
        create: {
          userId: user.id,
          effectiveFrom: date,
          setupRate,
          loadingRate,
          pickingDroppingRate,
          truckDriverRate,
          vanDriverRate,
        },
      });

      if (!applyToExisting) return 0;

      // Only workdays this rate governs: from its start date up to
      // (not including) the start of the next rate, if there is one
      const next = await tx.rateCard.findFirst({
        where: { userId: user.id, effectiveFrom: { gt: date } },
        orderBy: { effectiveFrom: "asc" },
        select: { effectiveFrom: true },
      });

      const result = await tx.workSite.updateMany({
        where: {
          workday: {
            workPeriod: { userId: user.id },
            date: next
              ? { gte: date, lt: next.effectiveFrom }
              : { gte: date },
          },
        },
        data: {
          setupRate,
          loadingRate,
          pickingDroppingRate,
          // A driver rate of 0 means "not set", so it never overwrites a saved one
          ...(truckDriverRate > 0 ? { truckDriverRate } : {}),
          ...(vanDriverRate > 0 ? { vanDriverRate } : {}),
        },
      });

      return result.count;
    });

    revalidateRates();
    return { success: true, updatedSites };
  } catch (error) {
    console.error("saveRateCard failed:", error);
    return { success: false, error: "Could not save the rate. Try again." };
  }
}

export type DeleteRateResult =
  | { success: true; updatedSites: number }
  | { success: false; error: string };

const deleteRateSchema = z.object({
  id: z.string().min(1),
  revertExisting: z.boolean(),
});

export async function deleteRateCard(input: unknown): Promise<DeleteRateResult> {
  const user = await getCurrentDbUser();

  const parsed = deleteRateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid request." };
  }
  const { id, revertExisting } = parsed.data;

  try {
    const updatedSites = await prisma.$transaction(async (tx) => {
      // Ownership check: only your own rate cards can be found here
      const card = await tx.rateCard.findFirst({
        where: { id, userId: user.id },
      });
      if (!card) throw new Error("NOT_FOUND");

      const next = await tx.rateCard.findFirst({
        where: { userId: user.id, effectiveFrom: { gt: card.effectiveFrom } },
        orderBy: { effectiveFrom: "asc" },
        select: { effectiveFrom: true },
      });

      await tx.rateCard.delete({ where: { id: card.id } });

      if (!revertExisting) return 0;

      // What was in force on that date, now that the card is gone
      const remaining = await tx.rateCard.findMany({
        where: { userId: user.id },
      });
      const views: RateCardView[] = remaining.map((c) => ({
        id: c.id,
        effectiveFrom: toDateInputValue(c.effectiveFrom),
        setupRate: c.setupRate,
        loadingRate: c.loadingRate,
        pickingDroppingRate: c.pickingDroppingRate,
        truckDriverRate: c.truckDriverRate,
        vanDriverRate: c.vanDriverRate,
      }));
      const fallback = pickRates(views, toDateInputValue(card.effectiveFrom));

      const result = await tx.workSite.updateMany({
        where: {
          workday: {
            workPeriod: { userId: user.id },
            date: next
              ? { gte: card.effectiveFrom, lt: next.effectiveFrom }
              : { gte: card.effectiveFrom },
          },
        },
        data: {
          setupRate: fallback.setupRate,
          loadingRate: fallback.loadingRate,
          pickingDroppingRate: fallback.pickingDroppingRate,
          ...(fallback.truckDriverRate > 0
            ? { truckDriverRate: fallback.truckDriverRate }
            : {}),
          ...(fallback.vanDriverRate > 0
            ? { vanDriverRate: fallback.vanDriverRate }
            : {}),
        },
      });

      return result.count;
    });

    revalidateRates();
    return { success: true, updatedSites };
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return { success: false, error: "Rate not found." };
    }
    console.error("deleteRateCard failed:", error);
    return { success: false, error: "Could not delete the rate. Try again." };
  }
}