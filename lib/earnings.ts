// lib/earnings.ts

export const RATES = {
  LOADING: 500, // per loading task
  PICKING_AND_DROPPING: 500, // one combined task
  SETUP: 800, // per site, per day
} as const;

/** Every setup-category activity. Together they pay the setup rate once per site. */
export const SETUP_ACTIVITY_TYPES = [
  "POWER_SETUP",
  "LIGHTS_RIGGING",
  "G25",
  "STRUCTURE",
  "SOUND_SETUP",
  "SCREEN_SETUP",
  "EVENT_FACILITATION",
  "SETDOWN",
] as const;

export type SetupActivityType = (typeof SETUP_ACTIVITY_TYPES)[number];

export type ActivityType =
  | "LOADING"
  | "PICKING_AND_DROPPING"
  | SetupActivityType;

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  LOADING: "Loading",
  PICKING_AND_DROPPING: "Picking and Dropping",
  POWER_SETUP: "Power Setup",
  LIGHTS_RIGGING: "Lights Rigging",
  G25: "G25",
  STRUCTURE: "Structure",
  SOUND_SETUP: "Sound Setup",
  SCREEN_SETUP: "Screen Setup",
  EVENT_FACILITATION: "Event Facilitation",
  SETDOWN: "Setdown",
};

const SETUP_ACTIVITIES: ReadonlySet<ActivityType> = new Set<ActivityType>(
  SETUP_ACTIVITY_TYPES,
);

export function emptySetupSelection(): Record<SetupActivityType, boolean> {
  return Object.fromEntries(
    SETUP_ACTIVITY_TYPES.map((type) => [type, false]),
  ) as Record<SetupActivityType, boolean>;
}

export interface SiteInput {
  /** Rates stored on the site; fall back to RATES for old or missing data */
  setupRate?: number | null;
  loadingRate?: number | null;
  pickingDroppingRate?: number | null;
  activities: { type: ActivityType }[];
}

export interface WorkdayInput {
  sites: SiteInput[];
}

export interface SiteEarnings {
  loadingCount: number;
  pickingDroppingCount: number;
  setupEarned: boolean;
  loading: number;
  pickingDropping: number;
  setup: number;
  total: number;
}

export function calculateSiteEarnings(site: SiteInput): SiteEarnings {
  let loadingCount = 0;
  let pickingDroppingCount = 0;
  let hasSetup = false;

  for (const { type } of site.activities) {
    if (type === "LOADING") loadingCount++;
    else if (type === "PICKING_AND_DROPPING") pickingDroppingCount++;
    else if (SETUP_ACTIVITIES.has(type)) hasSetup = true;
  }

  const loading = loadingCount * (site.loadingRate ?? RATES.LOADING);
  const pickingDropping =
    pickingDroppingCount *
    (site.pickingDroppingRate ?? RATES.PICKING_AND_DROPPING);
  // Setup pays once per site, however many setup activities exist
  const setup = hasSetup ? (site.setupRate ?? RATES.SETUP) : 0;

  return {
    loadingCount,
    pickingDroppingCount,
    setupEarned: hasSetup,
    loading,
    pickingDropping,
    setup,
    total: loading + pickingDropping + setup,
  };
}

export function calculateWorkdayEarnings(workday: WorkdayInput): number {
  return workday.sites.reduce(
    (sum, site) => sum + calculateSiteEarnings(site).total,
    0,
  );
}

export function calculatePeriodEarnings(workdays: WorkdayInput[]): number {
  return workdays.reduce((sum, d) => sum + calculateWorkdayEarnings(d), 0);
}

export interface PaymentSummary {
  expected: number;
  paid: number;
  outstanding: number;
  isSettled: boolean;
}

export function summarizePayments(
  expected: number,
  payments: { amount: number }[],
): PaymentSummary {
  const paid = payments.reduce((sum, p) => sum + p.amount, 0);
  return {
    expected,
    paid,
    outstanding: Math.max(expected - paid, 0),
    isSettled: paid >= expected,
  };
}

export function formatKES(amount: number): string {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(amount);
}

// ---------- Deductions ----------

export const DEDUCTION_CATEGORIES = ["PPE", "LOST_ITEM", "OTHER"] as const;
export type DeductionCategory = (typeof DEDUCTION_CATEGORIES)[number];

export const DEDUCTION_CATEGORY_LABELS: Record<DeductionCategory, string> = {
  PPE: "PPE / company-issued",
  LOST_ITEM: "Lost item",
  OTHER: "Other",
};

export interface PeriodFinances {
  gross: number;
  deductions: number;
  net: number;
  paid: number;
  outstanding: number;
  overpaid: number;
  isSettled: boolean;
}

/** gross - deductions = net payable; net - payments = outstanding */
export function summarizePeriodFinances(
  gross: number,
  deductions: { amount: number }[],
  payments: { amount: number }[],
): PeriodFinances {
  const deducted = deductions.reduce((sum, d) => sum + d.amount, 0);
  const paid = payments.reduce((sum, p) => sum + p.amount, 0);
  const net = Math.max(gross - deducted, 0);

  return {
    gross,
    deductions: deducted,
    net,
    paid,
    outstanding: Math.max(net - paid, 0),
    overpaid: Math.max(paid - net, 0),
    isSettled: paid >= net,
  };
}