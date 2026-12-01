// app/dashboard/rates/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentDbUser } from "@/lib/current-user";
import { parseDateInput } from "@/lib/dates";
import { DEFAULT_RATES } from "@/lib/rate-utils";

export type SaveRateResult =
  | { success: true; updatedSites: number }
  | { success: false; error: string; fieldErrors?: Record<string, string> };

const rate = z.coerce
  .number()
  .int("Use whole shillings")
  .min(1, "Enter a rate")
  .max(1_000_000, "That looks too high");

const rateSchema = z.object({
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
  setupRate: rate,
  loadingRate: rate,
  pickingDroppingRate: rate,
  applyToExisting: z.boolean(),
});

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

  const { effectiveFrom, setupRate, loadingRate, pickingDroppingRate, applyToExisting } =
    parsed.data;
  const date = parseDateInput(effectiveFrom);

  try {
    const updatedSites = await prisma.$transaction(async (tx) => {
      // Same start date = correction: replaces the earlier entry
      await tx.rateCard.upsert({
        where: { userId_effectiveFrom: { userId: user.id, effectiveFrom: date } },
        update: { setupRate, loadingRate, pickingDroppingRate },
        create: {
          userId: user.id,
          effectiveFrom: date,
          setupRate,
          loadingRate,
          pickingDroppingRate,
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
        data: { setupRate, loadingRate, pickingDroppingRate },
      });

      return result.count;
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/rates");
    revalidatePath("/dashboard/work-periods");
    revalidatePath("/dashboard/work-periods/[periodId]", "page");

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

      const [previous, next] = await Promise.all([
        tx.rateCard.findFirst({
          where: { userId: user.id, effectiveFrom: { lt: card.effectiveFrom } },
          orderBy: { effectiveFrom: "desc" },
        }),
        tx.rateCard.findFirst({
          where: { userId: user.id, effectiveFrom: { gt: card.effectiveFrom } },
          orderBy: { effectiveFrom: "asc" },
        }),
      ]);

      await tx.rateCard.delete({ where: { id: card.id } });

      if (!revertExisting) return 0;

      // Workdays this card governed: from its start date up to the next card
      const fallback = previous ?? DEFAULT_RATES;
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
        },
      });

      return result.count;
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/rates");
    revalidatePath("/dashboard/work-periods");
    revalidatePath("/dashboard/work-periods/[periodId]", "page");

    return { success: true, updatedSites };
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return { success: false, error: "Rate not found." };
    }
    console.error("deleteRateCard failed:", error);
    return { success: false, error: "Could not delete the rate. Try again." };
  }
}