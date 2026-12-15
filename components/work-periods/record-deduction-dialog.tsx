// components/work-periods/record-deduction-dialog.tsx
"use client";

import { useState, useTransition } from "react";
import { TrendingDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { recordDeduction } from "@/app/dashboard/work-periods/[periodId]/deduction-actions";
import {
  DEDUCTION_CATEGORIES,
  DEDUCTION_CATEGORY_LABELS,
  formatKES,
  type DeductionCategory,
} from "@/lib/earnings";

export interface OpenItem {
  id: string;
  title: string;
  category: DeductionCategory;
  remaining: number;
}

const selectClass =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export function RecordDeductionDialog({
  periodId,
  outstanding,
  items,
}: {
  periodId: string;
  outstanding: number;
  items: OpenItem[];
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"existing" | "new">("new");
  const [itemId, setItemId] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DeductionCategory>("PPE");
  const [totalAmount, setTotalAmount] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  if (outstanding <= 0) {
    return (
      <Button variant="outline" disabled>
        <TrendingDown />
        Nothing to deduct from
      </Button>
    );
  }

  const selectedItem = items.find((i) => i.id === itemId);

  function reset() {
    setMode(items.length > 0 ? "existing" : "new");
    setItemId(items[0]?.id ?? "");
    setTitle("");
    setCategory("PPE");
    setTotalAmount("");
    setAmount("");
    setNotes("");
    setErrors({});
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    startTransition(async () => {
      const result = await recordDeduction({
        periodId,
        mode,
        amount,
        notes,
        itemId,
        title,
        category,
        totalAmount,
      });

      if (result.success) {
        toast.success("Deduction recorded");
        setOpen(false);
      } else {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) reset();
        setOpen(next);
      }}
    >
      <DialogTrigger render={<Button variant="outline" />}>
        <TrendingDown />
        Add deduction
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add deduction</DialogTitle>
          <DialogDescription>
            Take part or all of an item from this period’s pay. You can deduct
            up to {formatKES(outstanding)} here.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {items.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={mode === "existing" ? "default" : "outline"}
                onClick={() => {
                  setMode("existing");
                  setErrors({});
                }}
              >
                Existing item
              </Button>
              <Button
                type="button"
                variant={mode === "new" ? "default" : "outline"}
                onClick={() => {
                  setMode("new");
                  setErrors({});
                }}
              >
                New item
              </Button>
            </div>
          )}

          {mode === "existing" ? (
            <div className="space-y-2">
              <Label htmlFor="itemId">Item</Label>
              <select
                id="itemId"
                value={itemId}
                onChange={(e) => setItemId(e.target.value)}
                className={selectClass}
              >
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} ({formatKES(item.remaining)} left)
                  </option>
                ))}
              </select>
              {errors.itemId && (
                <p className="text-sm text-destructive">{errors.itemId}</p>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="title">What is it for?</Label>
                <Input
                  id="title"
                  value={title}
                  placeholder="e.g. Reflective jacket"
                  onChange={(e) => setTitle(e.target.value)}
                  aria-invalid={!!errors.title}
                />
                {errors.title && (
                  <p className="text-sm text-destructive">{errors.title}</p>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="category">Type</Label>
                  <select
                    id="category"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as DeductionCategory)
                    }
                    className={selectClass}
                  >
                    {DEDUCTION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {DEDUCTION_CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="totalAmount">Total owed (KSh)</Label>
                  <Input
                    id="totalAmount"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                    aria-invalid={!!errors.totalAmount}
                  />
                  {errors.totalAmount && (
                    <p className="text-sm text-destructive">
                      {errors.totalAmount}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="deduction-amount">
                Deduct this period (KSh)
              </Label>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => {
                  const limit =
                    mode === "existing"
                      ? (selectedItem?.remaining ?? 0)
                      : Number(totalAmount) || 0;
                  if (limit > 0) setAmount(String(Math.min(limit, outstanding)));
                }}
              >
                {mode === "existing" ? "Deduct what is left" : "Deduct it all"}
              </Button>
            </div>
            <Input
              id="deduction-amount"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={!!errors.amount}
            />
            {errors.amount && (
              <p className="text-sm text-destructive">{errors.amount}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="deduction-notes">
              Notes <span className="text-muted-foreground">optional</span>
            </Label>
            <Input
              id="deduction-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save deduction"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}