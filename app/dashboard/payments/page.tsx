// app/dashboard/payments/page.tsx
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getCurrentDbUser } from "@/lib/current-user";
import { getPaymentsForUser } from "@/lib/queries";
import { formatDate } from "@/lib/dates";
import { formatKES } from "@/lib/earnings";

export const instant = false;

export default async function PaymentsPage() {
  const user = await getCurrentDbUser();
  const payments = await getPaymentsForUser(user.id);
  const total = payments.reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Payments</h1>
        <p className="text-sm text-muted-foreground">
          Everything you have received, across all work periods.
          {payments.length > 0 && <> Total: {formatKES(total)}.</>}
        </p>
      </div>

      {payments.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No payments yet. Record one from a work period’s page.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Work period</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{formatDate(p.paidAt)}</TableCell>
                    <TableCell>
                      <Link
                        href={`/dashboard/work-periods/${p.workPeriod.id}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {p.workPeriod.title}
                      </Link>
                    </TableCell>
                    <TableCell>{p.method ?? "—"}</TableCell>
                    <TableCell>{p.reference ?? "—"}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatKES(p.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}