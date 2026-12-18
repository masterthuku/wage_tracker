import { calculateWorkdayEarnings, summarizePayments, summarizePeriodFinances } from "./lib/earnings";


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

// ----- Site pay -----
check(
  "setup counted once per site",
  calculateWorkdayEarnings({
    sites: [
      {
        activities: [
          { type: "POWER_SETUP" },
          { type: "EVENT_FACILITATION" },
          { type: "SETDOWN" },
        ],
      },
    ],
  }),
  800
);

check(
  "two sites, same date",
  calculateWorkdayEarnings({
    sites: [
      {
        activities: [
          { type: "POWER_SETUP" },
          { type: "SETDOWN" },
          { type: "LOADING" },
          { type: "LOADING" },
        ],
      }, // 800 + 1000
      {
        activities: [
          { type: "EVENT_FACILITATION" },
          { type: "PICKING_AND_DROPPING" },
        ],
      }, // 800 + 500
    ],
  }),
  3100
);

check(
  "loading only",
  calculateWorkdayEarnings({ sites: [{ activities: [{ type: "LOADING" }] }] }),
  500
);

check(
  "custom setup rate",
  calculateWorkdayEarnings({
    sites: [{ setupRate: 1000, activities: [{ type: "POWER_SETUP" }] }],
  }),
  1000
);

check(
  "stored rates used",
  calculateWorkdayEarnings({
    sites: [
      {
        setupRate: 1000,
        loadingRate: 600,
        activities: [{ type: "SETDOWN" }, { type: "LOADING" }],
      },
    ],
  }),
  1600
);

check("empty day", calculateWorkdayEarnings({ sites: [] }), 0);

check(
  "five newer setup types pay once",
  calculateWorkdayEarnings({
    sites: [
      {
        activities: [
          { type: "LIGHTS_RIGGING" },
          { type: "G25" },
          { type: "STRUCTURE" },
          { type: "SOUND_SETUP" },
          { type: "SCREEN_SETUP" },
        ],
      },
    ],
  }),
  800
);

// ----- Driver pay: once per day -----
check(
  "truck and van each paid once per day",
  calculateWorkdayEarnings({
    sites: [
      {
        truckDriverRate: 2000,
        vanDriverRate: 1500,
        activities: [
          { type: "DRIVER_TRUCK" },
          { type: "DRIVER_TRUCK" },
          { type: "DRIVER_VAN" },
        ],
      },
    ],
  }),
  3500
);

check(
  "truck at two sites on one day pays once",
  calculateWorkdayEarnings({
    sites: [
      { truckDriverRate: 2000, activities: [{ type: "DRIVER_TRUCK" }] },
      {
        truckDriverRate: 2000,
        activities: [{ type: "DRIVER_TRUCK" }, { type: "LOADING" }],
      },
    ],
  }),
  2500
);

check(
  "driving does not trigger setup pay",
  calculateWorkdayEarnings({
    sites: [{ truckDriverRate: 2000, activities: [{ type: "DRIVER_TRUCK" }] }],
  }),
  2000
);

check(
  "site visit pays the setup rate once",
  calculateWorkdayEarnings({
    sites: [
      { activities: [{ type: "SITE_VISIT" }, { type: "POWER_SETUP" }] },
    ],
  }),
  800
);

// ----- Payments -----
check(
  "partial payment",
  summarizePayments(5000, [{ amount: 2000 }, { amount: 1000 }]),
  { expected: 5000, paid: 3000, outstanding: 2000, isSettled: false }
);

check(
  "overpayment never goes negative",
  summarizePayments(1000, [{ amount: 1500 }]).outstanding,
  0
);

// ----- Deductions -----
check(
  "deductions reduce net payable",
  summarizePeriodFinances(
    10000,
    [{ amount: 500 }, { amount: 500 }],
    [{ amount: 3000 }]
  ),
  {
    gross: 10000,
    deductions: 1000,
    net: 9000,
    paid: 3000,
    outstanding: 6000,
    overpaid: 0,
    isSettled: false,
  }
);

check(
  "paid more than net shows as overpaid",
  summarizePeriodFinances(1000, [{ amount: 300 }], [{ amount: 1000 }]).overpaid,
  300
);

console.log(
  failures === 0 ? "\nAll checks passed" : `\n${failures} check(s) failed`
);
process.exit(failures === 0 ? 0 : 1);