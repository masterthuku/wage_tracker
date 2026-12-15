// lib/queries.ts
import { prisma } from "@/lib/prisma";
import {
  calculatePeriodEarnings,
  summarizePeriodFinances,
} from "@/lib/earnings";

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