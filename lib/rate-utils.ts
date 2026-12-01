// lib/rate-utils.ts
import { RATES } from "@/lib/earnings";

export interface RateValues {
  setupRate: number;
  loadingRate: number;
  pickingDroppingRate: number;
}

export interface RateCardView extends RateValues {
  id: string;
  effectiveFrom: string; // YYYY-MM-DD
}

export const DEFAULT_RATES: RateValues = {
  setupRate: RATES.SETUP,
  loadingRate: RATES.LOADING,
  pickingDroppingRate: RATES.PICKING_AND_DROPPING,
};

/** The rates in force on a date: the latest card starting on or before it. */
export function pickRates(cards: RateCardView[], date: string): RateValues {
  let best: RateCardView | undefined;
  for (const card of cards) {
    if (card.effectiveFrom <= date && (!best || card.effectiveFrom > best.effectiveFrom)) {
      best = card;
    }
  }
  return best
    ? {
        setupRate: best.setupRate,
        loadingRate: best.loadingRate,
        pickingDroppingRate: best.pickingDroppingRate,
      }
    : DEFAULT_RATES;
}