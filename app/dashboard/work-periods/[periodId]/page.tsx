// app/dashboard/work-periods/[periodId]/page.tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AddWorkdayDialog } from "@/components/work-periods/add-workday-dialog";
import { DeductionsSection } from "@/components/work-periods/deductions-section";
import { PaymentsSection } from "@/components/work-periods/payments-section";
import { RecordDeductionDialog } from "@/components/work-periods/record-deduction-dialog";
import { RecordPaymentDialog } from "@/components/work-periods/record-payment-dialog";
import { WorkdayCard } from "@/components/work-periods/workday-card";
import { getCurrentDbUser } from "@/lib/current-user";
import { getDeductionItems, getWorkPeriodDetail } from "@/lib/queries";
import { getRateCards } from "@/lib/rates";
import { formatDate, toDateInputValue } from "@/lib/dates";
import {
  calculatePeriodEarnings,
  formatKES,
  summarizePeriodFinances,
} from "@/lib/earnings";
import { EditWorkPeriodDialog } from "@/components/work-periods/edit-work-period-dialog";

export const instant = false;

function StatementRow({
  label,
  value,
  hint,
  bold,
}: {
  label: string;
  value: string;
  hint?: string;
  bold?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 py-2 ${
        bold ? "border-t font-semibold" : ""
      }`}
    >
      <dt className="text-sm">
        {label}
        {hint && (
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {hint}
          </span>
        )}
      </dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

export default async function WorkPeriodDetailPage({
  params,
}: {
  params: Promise<{ periodId: string }>;
}) {
  const { periodId } = await params;
  const user = await getCurrentDbUser();

  const [period, rateCards, allItems] = await Promise.all([
    getWorkPeriodDetail(user.id, periodId),
    getRateCards(user.id),
    getDeductionItems(user.id),
  ]);

  if (!period) notFound();

  const earned = calculatePeriodEarnings(period.workdays);

  const workdayDates = period.workdays
    .map((w) => toDateInputValue(w.date))
    .sort();
  const earliestWorkday = workdayDates[0] ?? null;
  const latestWorkday = workdayDates[workdayDates.length - 1] ?? null;

  const fin = summarizePeriodFinances(
    earned,
    period.deductions,
    period.payments,
  );
  const percentPaid =
    fin.net > 0 ? Math.min(100, Math.round((fin.paid / fin.net) * 100)) : 0;

  const openItems = allItems
    .filter((i) => i.remaining > 0)
    .map((i) => ({
      id: i.id,
      title: i.title,
      category: i.category,
      remaining: i.remaining,
    }));

  const status =
    period.workdays.length === 0 || earned === 0
      ? { label: "No earnings yet", variant: "outline" as const }
      : fin.isSettled
        ? { label: "Paid", variant: "default" as const }
        : fin.paid > 0
          ? { label: "Partially paid", variant: "secondary" as const }
          : { label: "Unpaid", variant: "outline" as const };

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
          <EditWorkPeriodDialog
            periodId={period.id}
            initial={{
              title: period.title,
              startDate: toDateInputValue(period.startDate),
              endDate: toDateInputValue(period.endDate),
              expectedEarnings: period.expectedEarnings,
            }}
            earliestWorkday={earliestWorkday}
            latestWorkday={latestWorkday}
          />

          {period.workdays.length > 0 && (
            <a
              href={`/api/work-periods/${period.id}/report`}
              className={buttonVariants({ variant: "outline" })}
            >
              <Download />
              Download PDF
            </a>
          )}
          <RecordDeductionDialog
            periodId={period.id}
            outstanding={fin.outstanding}
            items={openItems}
          />
          <RecordPaymentDialog
            periodId={period.id}
            outstanding={fin.outstanding}
          />
          <AddWorkdayDialog
            periodId={period.id}
            minDate={toDateInputValue(period.startDate)}
            maxDate={toDateInputValue(period.endDate)}
            rateCards={rateCards}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Pay statement</CardTitle>
          <CardDescription>
            What you earned, what was taken off, and what is left to be paid.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl>
            <StatementRow
              label="Gross earnings"
              hint={`${period.workdays.length} ${period.workdays.length === 1 ? "workday" : "workdays"}`}
              value={formatKES(fin.gross)}
            />
            <StatementRow
              label="Less: deductions"
              value={`− ${formatKES(fin.deductions)}`}
            />
            <StatementRow label="Net payable" value={formatKES(fin.net)} bold />
            <StatementRow
              label="Less: payments received"
              value={`− ${formatKES(fin.paid)}`}
            />
            <StatementRow
              label="Balance outstanding"
              value={formatKES(fin.outstanding)}
              bold
            />
          </dl>

          {fin.net > 0 && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{percentPaid}% of net pay received</span>
                <span>
                  {formatKES(fin.paid)} of {formatKES(fin.net)}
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

          {fin.overpaid > 0 && (
            <p className="text-sm text-destructive">
              Payments are {formatKES(fin.overpaid)} more than the net payable.
              This can happen if a workday was deleted or a deduction was added
              after payment. Review the payments below.
            </p>
          )}
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Deductions</h2>
        <DeductionsSection deductions={period.deductions} />
      </section>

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
              <WorkdayCard
                key={workday.id}
                workday={workday}
                rateCards={rateCards}
                periodStart={toDateInputValue(period.startDate)}
                periodEnd={toDateInputValue(period.endDate)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
