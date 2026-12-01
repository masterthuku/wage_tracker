// app/dashboard/reports/page.tsx
import Link from "next/link";
import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentDbUser } from "@/lib/current-user";
import { getWorkPeriodList } from "@/lib/queries";
import { formatDate } from "@/lib/dates";
import { formatKES } from "@/lib/earnings";

export const instant = false;

export default async function ReportsPage() {
  const user = await getCurrentDbUser();
  const periods = await getWorkPeriodList(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Reports</h1>
        <p className="text-sm text-muted-foreground">
          Download a PDF of any work period: earnings by day and site, plus
          payments and balance.
        </p>
      </div>

      {periods.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No work periods yet. Create one to generate reports.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {periods.map((period) => (
            <Card key={period.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link
                    href={`/dashboard/work-periods/${period.id}`}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {period.title}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(period.startDate)} –{" "}
                    {formatDate(period.endDate)} · Earned{" "}
                    {formatKES(period.earned)} · Outstanding{" "}
                    {formatKES(period.outstanding)}
                  </p>
                </div>

                {period.workdayCount > 0 ? (
                  <a
                    href={`/api/work-periods/${period.id}/report`}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    <Download />
                    Download PDF
                  </a>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    No workdays yet
                  </span>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}