// lib/queries.ts
import { prisma } from "@/lib/prisma";
import { calculatePeriodEarnings, summarizePayments } from "@/lib/earnings";

export async function getDashboardSummary(userId: string) {
  const periods = await prisma.workPeriod.findMany({
    where: { userId },
    include: {
      payments: { select: { amount: true } },
      workdays: {
        include: {
          sites: {
            include: { activities: { select: { type: true } } },
          },
        },
      },
    },
  });

  let expected = 0;
  let paid = 0;
  let outstanding = 0;
  let workdays = 0;

  for (const period of periods) {
    const periodExpected = calculatePeriodEarnings(period.workdays);
    const summary = summarizePayments(periodExpected, period.payments);

    expected += summary.expected;
    paid += summary.paid;
    // Summed per period so an overpaid period doesn't hide
    // an unpaid balance in another one
    outstanding += summary.outstanding;
    workdays += period.workdays.length;
  }

  return { expected, paid, outstanding, workdays, periodCount: periods.length };
}

export async function getWorkPeriodList(userId: string) {
  const periods = await prisma.workPeriod.findMany({
    where: { userId },
    orderBy: { startDate: "desc" },
    include: {
      payments: { select: { amount: true } },
      workdays: {
        include: {
          sites: {
            include: { activities: { select: { type: true } } },
          },
        },
      },
    },
  });

  return periods.map((p) => {
    const earned = calculatePeriodEarnings(p.workdays);
    const summary = summarizePayments(earned, p.payments);

    return {
      id: p.id,
      title: p.title,
      startDate: p.startDate,
      endDate: p.endDate,
      target: p.expectedEarnings,
      workdayCount: p.workdays.length,
      earned,
      paid: summary.paid,
      outstanding: summary.outstanding,
      isSettled: summary.isSettled,
    };
  });
}

export async function getWorkPeriodDetail(userId: string, periodId: string) {
  // Filtering by userId means another user's period id returns null
  return prisma.workPeriod.findFirst({
    where: { id: periodId, userId },
    include: {
      payments: { orderBy: { paidAt: "desc" } },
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