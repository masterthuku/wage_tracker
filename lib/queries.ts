// lib/queries.ts
import { prisma } from "@/lib/prisma";
import {
  calculatePeriodEarnings,
  calculateWorkdayEarnings,
  summarizePeriodFinances,
} from "@/lib/earnings";
import { toDateInputValue } from "./dates";

export async function getDashboardSummary(userId: string) {
  const periods = await prisma.workPeriod.findMany({
    where: { userId },
    include: {
      payments: { select: { amount: true } },
      deductions: { select: { amount: true } },
      workdays: {
        include: {
          sites: { include: { activities: { select: { type: true } } } },
        },
      },
    },
  });

  let gross = 0;
  let deductions = 0;
  let paid = 0;
  let outstanding = 0;
  let workdays = 0;

  for (const period of periods) {
    const earned = calculatePeriodEarnings(period.workdays);
    const f = summarizePeriodFinances(earned, period.deductions, period.payments);

    gross += f.gross;
    deductions += f.deductions;
    paid += f.paid;
    // Summed per period so an overpaid period doesn't hide
    // an unpaid balance in another one
    outstanding += f.outstanding;
    workdays += period.workdays.length;
  }

  return {
    gross,
    deductions,
    paid,
    outstanding,
    workdays,
    periodCount: periods.length,
  };
}

export async function getWorkPeriodList(userId: string) {
  const periods = await prisma.workPeriod.findMany({
    where: { userId },
    orderBy: { startDate: "desc" },
    include: {
      payments: { select: { amount: true } },
      deductions: { select: { amount: true } },
      workdays: {
        include: {
          sites: { include: { activities: { select: { type: true } } } },
        },
      },
    },
  });

  return periods.map((p) => {
    const earned = calculatePeriodEarnings(p.workdays);
    const f = summarizePeriodFinances(earned, p.deductions, p.payments);

    return {
      id: p.id,
      title: p.title,
      startDate: p.startDate,
      endDate: p.endDate,
      target: p.expectedEarnings,
      workdayCount: p.workdays.length,
      earned,
      deductions: f.deductions,
      net: f.net,
      paid: f.paid,
      outstanding: f.outstanding,
      isSettled: f.isSettled,
    };
  });
}

export async function getWorkPeriodDetail(userId: string, periodId: string) {
  // Filtering by userId means another user's period id returns null
  return prisma.workPeriod.findFirst({
    where: { id: periodId, userId },
    include: {
      payments: { orderBy: { paidAt: "desc" } },
      deductions: {
        orderBy: { createdAt: "desc" },
        include: {
          item: { select: { id: true, title: true, category: true } },
        },
      },
      workdays: {
        orderBy: { date: "desc" },
        include: {
          sites: {
            orderBy: { createdAt: "asc" },
            include: { activities: true },
          },
        },
      },
    },
  });
}

export async function getPaymentsForUser(userId: string) {
  return prisma.payment.findMany({
    where: { workPeriod: { userId } },
    orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
    include: { workPeriod: { select: { id: true, title: true } } },
  });
}

export async function getDeductionItems(userId: string) {
  const items = await prisma.deductionItem.findMany({
    where: { userId },
    orderBy: [{ incurredAt: "desc" }, { createdAt: "desc" }],
    include: { deductions: { select: { amount: true } } },
  });

  return items.map((item) => {
    const deducted = item.deductions.reduce((sum, d) => sum + d.amount, 0);
    return {
      id: item.id,
      title: item.title,
      category: item.category,
      totalAmount: item.totalAmount,
      incurredAt: item.incurredAt,
      notes: item.notes,
      deducted,
      remaining: Math.max(item.totalAmount - deducted, 0),
      installments: item.deductions.length,
    };
  });
}

export async function getDashboardOverview(userId: string, today: string) {
  const periods = await prisma.workPeriod.findMany({
    where: { userId },
    orderBy: { startDate: "desc" },
    include: {
      payments: { select: { amount: true } },
      deductions: { select: { amount: true } },
      workdays: {
        include: {
          sites: { include: { activities: { select: { type: true } } } },
        },
      },
    },
  });

  const rows = periods.map((p) => {
    const earned = calculatePeriodEarnings(p.workdays);
    const f = summarizePeriodFinances(earned, p.deductions, p.payments);
    return {
      id: p.id,
      title: p.title,
      startDate: toDateInputValue(p.startDate),
      endDate: toDateInputValue(p.endDate),
      workdayCount: p.workdays.length,
      earned,
      deductions: f.deductions,
      net: f.net,
      paid: f.paid,
      outstanding: f.outstanding,
    };
  });

  const totals = rows.reduce(
    (t, r) => ({
      gross: t.gross + r.earned,
      deductions: t.deductions + r.deductions,
      net: t.net + r.net,
      paid: t.paid + r.paid,
      // Summed per period so an overpaid period doesn't hide
      // an unpaid balance in another one
      outstanding: t.outstanding + r.outstanding,
      workdays: t.workdays + r.workdayCount,
    }),
    { gross: 0, deductions: 0, net: 0, paid: 0, outstanding: 0, workdays: 0 }
  );

  // The period that contains today, otherwise the most recent one
  const containing = rows.find((r) => r.startDate <= today && today <= r.endDate);
  const currentRow = containing ?? rows[0] ?? null;
  const current = currentRow
    ? { ...currentRow, isCurrent: Boolean(containing) }
    : null;

  const recentWorkdays = periods
    .flatMap((p) =>
      p.workdays.map((w) => ({
        id: w.id,
        periodId: p.id,
        periodTitle: p.title,
        date: w.date,
        earned: calculateWorkdayEarnings(w),
        venues: Array.from(new Set(w.sites.map((s) => s.venue))),
      }))
    )
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 5);

  const recentPayments = await prisma.payment.findMany({
    where: { workPeriod: { userId } },
    orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
    take: 4,
    include: { workPeriod: { select: { id: true, title: true } } },
  });

  // Last six periods, oldest first, split into paid / still owed / deducted
  const chart = rows
    .slice(0, 6)
    .reverse()
    .map((r) => {
      const paid = Math.min(r.paid, r.net);
      return {
        id: r.id,
        title: r.title,
        paid,
        owed: r.outstanding,
        deducted: r.deductions,
        total: paid + r.outstanding + r.deductions,
      };
    })
    .filter((c) => c.total > 0);

  return { totals, current, recentWorkdays, recentPayments, chart, hasPeriods: rows.length > 0 };
}