// lib/rate-utils.ts
import { RATES } from "@/lib/earnings";

export interface RateValues {
  setupRate: number;
  loadingRate: number;
  pickingDroppingRate: number;
  truckDriverRate: number;
  vanDriverRate: number;
}

export interface RateCardView extends RateValues {
  id: string;
  effectiveFrom: string; // YYYY-MM-DD
}

export const DEFAULT_RATES: RateValues = {
  setupRate: RATES.SETUP,
  loadingRate: RATES.LOADING,
  pickingDroppingRate: RATES.PICKING_AND_DROPPING,
  truckDriverRate: RATES.DRIVER_TRUCK,
  vanDriverRate: RATES.DRIVER_VAN,
};

const RATE_KEYS: (keyof RateValues)[] = [
  "setupRate",
  "loadingRate",
  "pickingDroppingRate",
  "truckDriverRate",
  "vanDriverRate",
];

/**
 * The rates in force on a date. Each rate comes from the latest card that
 * starts on or before the date AND has that rate set (above 0). Older cards
 * have no driver rates, so a newer card can supply them without you having
 * to re-enter every old card.
 */
export function pickRates(cards: RateCardView[], date: string): RateValues {
  const result: RateValues = { ...DEFAULT_RATES };

  for (const key of RATE_KEYS) {
    let best: RateCardView | undefined;
    for (const card of cards) {
      if (
        card.effectiveFrom <= date &&
        card[key] > 0 &&
        (!best || card.effectiveFrom > best.effectiveFrom)
      ) {
        best = card;
      }
    }
    if (best) result[key] = best[key];
  }

  return result;
}

export function resolveSiteRates(
  dateRates: RateValues,
  stored: RateValues | null,
  dateChanged: boolean
): RateValues {
  if (!stored) return dateRates;

  const base = dateChanged ? dateRates : stored;
  const alt = dateChanged ? stored : dateRates;

  return {
    setupRate: base.setupRate,
    loadingRate: base.loadingRate,
    pickingDroppingRate: base.pickingDroppingRate,
    truckDriverRate:
      base.truckDriverRate > 0 ? base.truckDriverRate : alt.truckDriverRate,
    vanDriverRate:
      base.vanDriverRate > 0 ? base.vanDriverRate : alt.vanDriverRate,
  };
}