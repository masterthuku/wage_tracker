// app/dashboard/page.tsx
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AddWorkdayDialog } from "@/components/work-periods/add-workday-dialog";
import { CreateWorkPeriodDialog } from "@/components/work-periods/create-work-period-dialog";
import { RecordPaymentDialog } from "@/components/work-periods/record-payment-dialog";
import { getCurrentDbUser } from "@/lib/current-user";
import { getDashboardOverview } from "@/lib/queries";
import { getRateCards } from "@/lib/rates";
import { formatDate, parseDateInput, todayInNairobi } from "@/lib/dates";
import { formatKES } from "@/lib/earnings";

export const instant = false;

function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "Africa/Nairobi",
    }).format(new Date())
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function todayLine() {
  return new Intl.DateTimeFormat("en-KE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Nairobi",
  }).format(new Date());
}

const DAY = 86_400_000;
const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / DAY);

export default async function DashboardPage() {
  const user = await getCurrentDbUser();
  const today = todayInNairobi();

  const [overview, rateCards] = await Promise.all([
    getDashboardOverview(user.id, today),
    getRateCards(user.id),
  ]);
  const { totals, current, recentWorkdays, recentPayments, chart } = overview;

  const percentPaid =
    totals.net > 0
      ? Math.min(100, Math.round((totals.paid / totals.net) * 100))
      : 0;

  // Where we are inside the current period
  let pace = "";
  if (current) {
    if (current.isCurrent) {
      const total = daysBetween(current.startDate, current.endDate) + 1;
      const day = daysBetween(current.startDate, today) + 1;
      const left = total - day;
      pace =
        left === 0
          ? `Day ${day} of ${total}, last day`
          : `Day ${day} of ${total}, ${left} ${left === 1 ? "day" : "days"} left`;
    } else {
      pace = "Your most recent period";
    }
  }

  const chartMax = Math.max(1, ...chart.map((c) => c.total));
  const firstName = user.name?.split(" ")[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">
          {greeting()}
          {firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="text-sm text-muted-foreground">{todayLine()}</p>
      </div>

      {/* Reminder shown until a payment number has been saved */}
      {!user.phone && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/50 bg-brand/10 p-4 text-sm">
          <p>
            Add the phone number your payments are sent to, and it will be
            printed on your PDF reports.
          </p>
          <Link
            href="/dashboard/settings"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Add phone number
          </Link>
        </div>
      )}

      {!overview.hasPeriods ? (
        <section className="rounded-2xl border border-sidebar-border bg-sidebar p-6 text-sidebar-foreground md:p-8">
          <h2 className="text-2xl font-semibold">Start your first work period</h2>
          <p className="mt-2 max-w-md text-sm text-sidebar-foreground/70">
            A work period groups your workdays into one pay cycle. Create one,
            log what you did each day, and the app works out what you are owed.
          </p>
        </section>
      ) : (
        <section className="rounded-2xl border border-sidebar-border bg-sidebar p-6 text-sidebar-foreground md:p-8">
          <p className="text-sm text-sidebar-foreground/70">Still owed to you</p>
          <p className="mt-1 text-4xl font-semibold tabular-nums text-brand md:text-5xl">
            {formatKES(totals.outstanding)}
          </p>
          <p className="mt-2 text-sm text-sidebar-foreground/70">
            {totals.outstanding === 0
              ? "Everything you have earned has been paid."
              : `After deductions, across ${totals.workdays} ${totals.workdays === 1 ? "workday" : "workdays"}.`}
          </p>

          <div
            className="mt-5 h-2.5 overflow-hidden rounded-full bg-white/15"
            role="progressbar"
            aria-label="Share of net pay received"
            aria-valuenow={percentPaid}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="bar-fill h-full rounded-full bg-brand"
              style={{ width: `${percentPaid}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-xs text-sidebar-foreground/70">
            <span>{percentPaid}% of net pay received</span>
            <span>
              {formatKES(totals.paid)} of {formatKES(totals.net)}
            </span>
          </div>

          <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-white/10 pt-5">
            <div>
              <dt className="text-xs text-sidebar-foreground/70">Gross earned</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {formatKES(totals.gross)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-sidebar-foreground/70">Deductions</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {formatKES(totals.deductions)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-sidebar-foreground/70">Received</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {formatKES(totals.paid)}
              </dd>
            </div>
          </dl>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {current && (
          <>
            <AddWorkdayDialog
              periodId={current.id}
              minDate={current.startDate}
              maxDate={current.endDate}
              rateCards={rateCards}
            />
            <RecordPaymentDialog
              periodId={current.id}
              outstanding={current.outstanding}
            />
          </>
        )}
        <CreateWorkPeriodDialog />
      </div>

      {current && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardDescription>
                {current.isCurrent ? "Current period" : "Latest period"}
              </CardDescription>
              <CardTitle className="text-xl">{current.title}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {formatDate(parseDateInput(current.startDate))} to{" "}
                {formatDate(parseDateInput(current.endDate))}
              </p>
              <p className="text-sm font-medium">{pace}</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <dt className="text-muted-foreground">Earned</dt>
                  <dd className="font-medium tabular-nums">
                    {formatKES(current.earned)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Workdays</dt>
                  <dd className="font-medium tabular-nums">
                    {current.workdayCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Still owed</dt>
                  <dd className="font-medium tabular-nums">
                    {formatKES(current.outstanding)}
                  </dd>
                </div>
              </dl>
              <Link
                href={`/dashboard/work-periods/${current.id}`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Open period
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardDescription>Where the money went</CardDescription>
              <CardTitle className="text-xl">Your last {chart.length || ""} periods</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {chart.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Record some workdays and your periods will show up here.
                </p>
              ) : (
                <>
                  <div className="flex h-36 items-end gap-3">
                    {chart.map((c) => {
                      const height = Math.max(
                        8,
                        Math.round((c.total / chartMax) * 144)
                      );
                      return (
                        <div
                          key={c.id}
                          className="flex min-w-0 flex-1 flex-col justify-end"
                        >
                          <div
                            className="flex flex-col overflow-hidden rounded-md"
                            style={{ height }}
                            title={`${c.title}: paid ${formatKES(c.paid)}, owed ${formatKES(c.owed)}, deductions ${formatKES(c.deducted)}`}
                          >
                            {c.deducted > 0 && (
                              <div
                                className="bg-danger"
                                style={{ flex: `${c.deducted} 1 0%` }}
                              />
                            )}
                            {c.owed > 0 && (
                              <div
                                className="bg-brand"
                                style={{ flex: `${c.owed} 1 0%` }}
                              />
                            )}
                            {c.paid > 0 && (
                              <div
                                className="bg-success"
                                style={{ flex: `${c.paid} 1 0%` }}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex gap-3">
                    {chart.map((c) => (
                      <p
                        key={c.id}
                        className="min-w-0 flex-1 truncate text-center text-xs text-muted-foreground"
                        title={c.title}
                      >
                        {c.title}
                      </p>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <span className="size-2.5 rounded-sm bg-success" />
                      Paid
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-2.5 rounded-sm bg-brand" />
                      Still owed
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="size-2.5 rounded-sm bg-danger" />
                      Deductions
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {overview.hasPeriods && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Recent workdays</CardTitle>
            </CardHeader>
            <CardContent>
              {recentWorkdays.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No workdays yet. Use Add workday to log your first one.
                </p>
              ) : (
                <ul className="-mx-2 space-y-1">
                  {recentWorkdays.map((w) => (
                    <li key={w.id}>
                      <Link
                        href={`/dashboard/work-periods/${w.periodId}`}
                        className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-muted"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {w.venues.join(", ") || "No venue"}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {formatDate(w.date)} in {w.periodTitle}
                          </p>
                        </div>
                        <span className="text-sm font-medium tabular-nums">
                          {formatKES(w.earned)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Recent payments</CardTitle>
            </CardHeader>
            <CardContent>
              {recentPayments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No payments recorded yet.
                </p>
              ) : (
                <ul className="-mx-2 space-y-1">
                  {recentPayments.map((p) => (
                    <li key={p.id}>
                      <Link
                        href={`/dashboard/work-periods/${p.workPeriod.id}`}
                        className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-muted"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {p.workPeriod.title}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {formatDate(p.paidAt)}
                            {p.method ? ` by ${p.method}` : ""}
                          </p>
                        </div>
                        <span className="text-sm font-medium tabular-nums text-success">
                          + {formatKES(p.amount)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}