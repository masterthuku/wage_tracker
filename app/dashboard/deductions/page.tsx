// app/dashboard/deductions/page.tsx
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AddItemDialog } from "@/components/deductions/add-item-dialog";
import { DeleteItemButton } from "@/components/deductions/delete-item-button";
import { getCurrentDbUser } from "@/lib/current-user";
import { getDeductionItems } from "@/lib/queries";
import { formatDate } from "@/lib/dates";
import { DEDUCTION_CATEGORY_LABELS, formatKES } from "@/lib/earnings";

export const instant = false;

export default async function DeductionsPage() {
  const user = await getCurrentDbUser();
  const items = await getDeductionItems(user.id);
  const stillOwed = items.reduce((sum, i) => sum + i.remaining, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Deductions</h1>
          <p className="text-sm text-muted-foreground">
            Items being taken off your pay a bit at a time.
            {items.length > 0 && <> Still to be deducted: {formatKES(stillOwed)}.</>}
          </p>
        </div>
        <AddItemDialog />
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No deduction items yet. Add one here, or create it directly from a
            work period with “Add deduction”.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Deducted</TableHead>
                  <TableHead className="text-right">Remaining</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="sticky right-0 bg-card text-right">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      {item.title}
                      {item.notes && (
                        <p className="text-xs text-muted-foreground">
                          {item.notes}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      {DEDUCTION_CATEGORY_LABELS[item.category]}
                    </TableCell>
                    <TableCell>{formatDate(item.incurredAt)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatKES(item.totalAmount)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatKES(item.deducted)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatKES(item.remaining)}
                    </TableCell>
                    <TableCell>
                      {item.remaining === 0 ? (
                        <Badge>Cleared</Badge>
                      ) : item.deducted > 0 ? (
                        <Badge variant="secondary">
                          In progress ({item.installments})
                        </Badge>
                      ) : (
                        <Badge variant="outline">Not started</Badge>
                      )}
                    </TableCell>
                    <TableCell className="sticky right-0 bg-card text-right">
                      <DeleteItemButton
                        id={item.id}
                        title={item.title}
                        inUse={item.installments > 0}
                      />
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