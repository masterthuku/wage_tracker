// lib/rates.ts
import { prisma } from "@/lib/prisma";
import { toDateInputValue } from "@/lib/dates";
import { pickRates, type RateCardView } from "@/lib/rate-utils";

export async function getRateCards(userId: string): Promise<RateCardView[]> {
  const cards = await prisma.rateCard.findMany({
    where: { userId },
    orderBy: { effectiveFrom: "desc" },
  });

  return cards.map((c) => ({
    id: c.id,
    effectiveFrom: toDateInputValue(c.effectiveFrom),
    setupRate: c.setupRate,
    loadingRate: c.loadingRate,
    pickingDroppingRate: c.pickingDroppingRate,
    truckDriverRate: c.truckDriverRate,
    vanDriverRate: c.vanDriverRate,
  }));
}

export async function getRatesForDate(userId: string, date: Date) {
  return pickRates(await getRateCards(userId), toDateInputValue(date));
}