// app/dashboard/work-periods/[periodId]/page.tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AddWorkdayDialog } from "@/components/work-periods/add-workday-dialog";
import { PaymentsSection } from "@/components/work-periods/payments-section";
import { RecordPaymentDialog } from "@/components/work-periods/record-payment-dialog";
import { WorkdayCard } from "@/components/work-periods/workday-card";
import { getCurrentDbUser } from "@/lib/current-user";
import { getWorkPeriodDetail } from "@/lib/queries";
import { formatDate, toDateInputValue } from "@/lib/dates";
import {
  calculatePeriodEarnings,
  formatKES,
  summarizePayments,
} from "@/lib/earnings";
import { getRateCards } from "@/lib/rates";

export const instant = false;

export default async function WorkPeriodDetailPage({
  params,
}: {
  params: Promise<{ periodId: string }>;
}) {
  const { periodId } = await params;
  const user = await getCurrentDbUser();
  const period = await getWorkPeriodDetail(user.id, periodId);

  if (!period) notFound();

  const earned = calculatePeriodEarnings(period.workdays);
  const summary = summarizePayments(earned, period.payments);
  const percentPaid =
    earned > 0 ? Math.min(100, Math.round((summary.paid / earned) * 100)) : 0;

  

  const status =
    period.workdays.length === 0 || earned === 0
      ? { label: "No earnings yet", variant: "outline" as const }
      : summary.isSettled
        ? { label: "Paid", variant: "default" as const }
        : summary.paid > 0
          ? { label: "Partially paid", variant: "secondary" as const }
          : { label: "Unpaid", variant: "outline" as const };

  const stats = [
    { label: "Earned", value: formatKES(earned) },
    { label: "Paid", value: formatKES(summary.paid) },
    { label: "Outstanding", value: formatKES(summary.outstanding) },
    { label: "Workdays", value: String(period.workdays.length) },
  ];

  const rateCards = await getRateCards(user.id);

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/work-periods"
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        <ArrowLeft />
        Work periods
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold">{period.title}</h1>
            <Badge variant={status.variant}>{status.label}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {formatDate(period.startDate)} – {formatDate(period.endDate)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {period.workdays.length > 0 && (
            <a
              href={`/api/work-periods/${period.id}/report`}
              className={buttonVariants({ variant: "outline" })}
            >
              <Download />
              Download PDF
            </a>
          )}
          <RecordPaymentDialog
            periodId={period.id}
            outstanding={summary.outstanding}
          />
          <AddWorkdayDialog
            periodId={period.id}
            minDate={toDateInputValue(period.startDate)}
            maxDate={toDateInputValue(period.endDate)}
            rateCards={rateCards}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader>
              <CardDescription>{stat.label}</CardDescription>
              <CardTitle className="text-2xl tabular-nums">
                {stat.value}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      {earned > 0 && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{percentPaid}% paid</span>
            <span>
              {formatKES(summary.paid)} of {formatKES(earned)}
            </span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={percentPaid}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${percentPaid}%` }}
            />
          </div>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Payments</h2>
        <PaymentsSection payments={period.payments} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Workdays</h2>
        {period.workdays.length === 0 ? (
          <Card>
            <CardHeader>
              <CardDescription>
                No workdays recorded yet. Use “Add workday” to log your first
                one.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="grid gap-4">
            {period.workdays.map((workday) => (
              <WorkdayCard key={workday.id} workday={workday} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
