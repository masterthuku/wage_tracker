// app/dashboard/work-periods/page.tsx
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CreateWorkPeriodDialog } from "@/components/work-periods/create-work-period-dialog";
import { getCurrentDbUser } from "@/lib/current-user";
import { getWorkPeriodList } from "@/lib/queries";
import { formatDate } from "@/lib/dates";
import { formatKES } from "@/lib/earnings";

export const instant = false;

type Period = Awaited<ReturnType<typeof getWorkPeriodList>>[number];

function StatusBadge({ period }: { period: Period }) {
  if (period.workdayCount === 0)
    return <Badge variant="outline">No workdays</Badge>;
  if (period.isSettled && period.earned > 0) return <Badge>Paid</Badge>;
  if (period.paid > 0) return <Badge variant="secondary">Partially paid</Badge>;
  return <Badge variant="outline">Unpaid</Badge>;
}

export default async function WorkPeriodsPage() {
  const user = await getCurrentDbUser();
  const periods = await getWorkPeriodList(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Work Periods</h1>
          <p className="text-sm text-muted-foreground">
            Pay periods and what you have earned in each.
          </p>
        </div>
        <CreateWorkPeriodDialog />
      </div>

      {periods.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No work periods yet. Create your first one to start recording
            workdays.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {periods.map((period) => (
            <Link
              key={period.id}
              href={`/dashboard/work-periods/${period.id}`}
              className="block"
            >
              <Card className="transition-colors hover:bg-muted/50">
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="font-semibold">{period.title}</h2>
                      <p className="text-sm text-muted-foreground">
                        {formatDate(period.startDate)} –{" "}
                        {formatDate(period.endDate)} · {period.workdayCount}{" "}
                        {period.workdayCount === 1 ? "workday" : "workdays"}
                      </p>
                    </div>
                    <StatusBadge period={period} />
                  </div>

                  <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                    <div>
                      <dt className="text-muted-foreground">Earned</dt>
                      <dd className="font-medium tabular-nums">
                        {formatKES(period.earned)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Deductions</dt>
                      <dd className="font-medium tabular-nums">
                        {formatKES(period.deductions)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Paid</dt>
                      <dd className="font-medium tabular-nums">
                        {formatKES(period.paid)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Outstanding</dt>
                      <dd className="font-medium tabular-nums">
                        {formatKES(period.outstanding)}
                      </dd>
                    </div>
                  </dl>

                  {period.target > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Target: {formatKES(period.target)}
                    </p>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
