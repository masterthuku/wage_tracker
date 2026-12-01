// components/work-periods/payments-section.tsx
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DeletePaymentButton } from "@/components/work-periods/delete-payment-button";
import { formatDate } from "@/lib/dates";
import { formatKES } from "@/lib/earnings";

interface PaymentRow {
  id: string;
  amount: number;
  paidAt: Date;
  method: string | null;
  reference: string | null;
  notes: string | null;
}

export function PaymentsSection({ payments }: { payments: PaymentRow[] }) {
  if (payments.length === 0) {
    return (
      <Card>
        <CardContent className="py-6 text-center text-sm text-muted-foreground">
          No payments recorded yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell>{formatDate(payment.paidAt)}</TableCell>
                <TableCell>{payment.method ?? "—"}</TableCell>
                <TableCell>
                  {payment.reference ?? "—"}
                  {payment.notes && (
                    <p className="text-xs text-muted-foreground">
                      {payment.notes}
                    </p>
                  )}
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatKES(payment.amount)}
                </TableCell>
                <TableCell>
                  <DeletePaymentButton paymentId={payment.id} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}