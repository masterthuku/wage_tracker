import { calculateWorkdayEarnings, summarizePayments, summarizePeriodFinances } from "./lib/earnings";

let failures = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(ok ? "✅" : "❌", name, ok ? "" : `got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
}

check(
  "deductions reduce net payable",
  summarizePeriodFinances(10000, [{ amount: 500 }, { amount: 500 }], [{ amount: 3000 }]),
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

// Three setup activities at one site pay setup once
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

// Two sites on one date: each earns setup independently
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
      }, // 800 + 1000 = 1800
      {
        activities: [
          { type: "EVENT_FACILITATION" },
          { type: "PICKING_AND_DROPPING" },
        ],
      }, // 800 + 500 = 1300
    ],
  }),
  3100
);

// Loading with no setup earns no setup
check(
  "loading only",
  calculateWorkdayEarnings({
    sites: [{ activities: [{ type: "LOADING" }] }],
  }),
  500
);

// Custom setup rate override
check(
  "custom setup rate",
  calculateWorkdayEarnings({
    sites: [{ setupRate: 1000, activities: [{ type: "POWER_SETUP" }] }],
  }),
  1000
);

// Empty day
check("empty day", calculateWorkdayEarnings({ sites: [] }), 0);



// Payments
check("partial payment", summarizePayments(5000, [{ amount: 2000 }, { amount: 1000 }]), {
  expected: 5000,
  paid: 3000,
  outstanding: 2000,
  isSettled: false,
});
check("overpayment never goes negative", summarizePayments(1000, [{ amount: 1500 }]).outstanding, 0);

console.log(failures === 0 ? "\nAll checks passed" : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);