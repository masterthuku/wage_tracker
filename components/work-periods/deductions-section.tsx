// components/work-periods/deductions-section.tsx
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DeleteDeductionButton } from "@/components/work-periods/delete-deduction-button";
import {
  DEDUCTION_CATEGORY_LABELS,
  formatKES,
  type DeductionCategory,
} from "@/lib/earnings";

interface DeductionRow {
  id: string;
  amount: number;
  notes: string | null;
  item: { title: string; category: DeductionCategory };
}

export function DeductionsSection({
  deductions,
}: {
  deductions: DeductionRow[];
}) {
  if (deductions.length === 0) {
    return (
      <Card>
        <CardContent className="py-6 text-center text-sm text-muted-foreground">
          No deductions in this period.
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
              <TableHead>Item</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {deductions.map((d) => (
              <TableRow key={d.id}>
                <TableCell>
                  {d.item.title}
                  {d.notes && (
                    <p className="text-xs text-muted-foreground">{d.notes}</p>
                  )}
                </TableCell>
                <TableCell>{DEDUCTION_CATEGORY_LABELS[d.item.category]}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatKES(d.amount)}
                </TableCell>
                <TableCell>
                  <DeleteDeductionButton deductionId={d.id} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}