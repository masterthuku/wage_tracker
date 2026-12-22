import { calculatePeriodEarnings, type ActivityType } from "./lib/earnings";
import {
  buildReportEntries,
  entriesTotal,
  type ReportSite,
  type ReportWorkday,
} from "./lib/report-entries";

let failures = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(
    ok ? "✅" : "❌",
    name,
    ok ? "" : `got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`
  );
}

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const site = (
  venue: string,
  types: ActivityType[],
  extra: Partial<ReportSite> = {}
): ReportSite => ({
  venue,
  eventName: null,
  activities: types.map((type) => ({ type })),
  ...extra,
});
const day = (date: string, sites: ReportSite[]): ReportWorkday => ({
  date: d(date),
  sites,
});

const summarize = (days: ReportWorkday[]) =>
  buildReportEntries(days).map((e) => ({
    kind: e.kind,
    days: e.days,
    amount: e.amount,
  }));

// 1. Four consecutive setup-type days at one venue become one line
const stay = [
  day("2026-12-05", [site("Romo House", ["POWER_SETUP"])]),
  day("2026-12-06", [site("Romo House", ["EVENT_FACILITATION"])]),
  day("2026-12-07", [site("Romo House", ["EVENT_FACILITATION"])]),
  day("2026-12-08", [site("Romo House", ["SETDOWN"])]),
];
check("four consecutive days compile", summarize(stay), [
  { kind: "setup", days: 4, amount: 3200 },
]);
check(
  "uniform daily rate is reported",
  buildReportEntries(stay)[0].dailyRate,
  800
);

// 2. A separate loading day is excluded from the stay
const withLoading = [
  day("2026-12-04", [site("Romo House", ["LOADING", "LOADING"])]),
  ...stay,
];
check("loading day stays separate", summarize(withLoading), [
  { kind: "tasks", days: 1, amount: 1000 },
  { kind: "setup", days: 4, amount: 3200 },
]);
check(
  "rows add up to the period total (loading + stay)",
  entriesTotal(buildReportEntries(withLoading)),
  calculatePeriodEarnings(withLoading)
);

// 3. A gap breaks the stay
check(
  "a missed date starts a new line",
  summarize([
    day("2026-12-05", [site("A", ["POWER_SETUP"])]),
    day("2026-12-06", [site("A", ["SETDOWN"])]),
    day("2026-12-08", [site("A", ["SETDOWN"])]),
  ]),
  [
    { kind: "setup", days: 2, amount: 1600 },
    { kind: "setup", days: 1, amount: 800 },
  ]
);

// 4. Different venues on the same days are not mixed
check(
  "two venues stay separate",
  summarize([
    day("2026-12-05", [site("A", ["POWER_SETUP"]), site("B", ["POWER_SETUP"])]),
    day("2026-12-06", [site("A", ["SETDOWN"]), site("B", ["SETDOWN"])]),
  ]),
  [
    { kind: "setup", days: 2, amount: 1600 },
    { kind: "setup", days: 2, amount: 1600 },
  ]
);

// 5. Venue names are compared ignoring capitals and extra spaces
check(
  "venue spelling differences are ignored",
  summarize([
    day("2026-12-05", [site("Romo House", ["POWER_SETUP"])]),
    day("2026-12-06", [site("  romo   house ", ["SETDOWN"])]),
  ]),
  [{ kind: "setup", days: 2, amount: 1600 }]
);

// 6. Setup and loading at the same site on the same day: two lines
const sameDay = [day("2026-12-05", [site("A", ["POWER_SETUP", "LOADING"])])];
check("setup + loading on one day", summarize(sameDay), [
  { kind: "setup", days: 1, amount: 800 },
  { kind: "tasks", days: 1, amount: 500 },
]);

// 7. Driving is once per day even across two sites, and adds up
const driving = [
  day("2026-12-05", [
    site("A", ["POWER_SETUP", "DRIVER_TRUCK"], { truckDriverRate: 2000 }),
    site("B", ["DRIVER_TRUCK", "LOADING"], { truckDriverRate: 2000 }),
  ]),
];
check("driving counted once per day", summarize(driving), [
  { kind: "setup", days: 1, amount: 800 },
  { kind: "tasks", days: 1, amount: 500 },
  { kind: "driving", days: 1, amount: 2000 },
]);
check(
  "rows add up to the period total (with driving)",
  entriesTotal(buildReportEntries(driving)),
  calculatePeriodEarnings(driving)
);

// 8. A rate change inside a stay still totals correctly
const rateChange = [
  day("2026-12-05", [site("A", ["POWER_SETUP"], { setupRate: 800 })]),
  day("2026-12-06", [site("A", ["SETDOWN"], { setupRate: 1000 })]),
];
check("mixed rates are summed day by day", summarize(rateChange), [
  { kind: "setup", days: 2, amount: 1800 },
]);
check(
  "no daily rate shown when rates differ",
  buildReportEntries(rateChange)[0].dailyRate,
  null
);

console.log(
  failures === 0 ? "\nAll checks passed" : `\n${failures} check(s) failed`
);
process.exit(failures === 0 ? 0 : 1);