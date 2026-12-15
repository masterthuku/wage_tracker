// components/deductions/add-item-dialog.tsx
"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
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
import { createDeductionItem } from "@/app/dashboard/deductions/actions";
import { todayInNairobi } from "@/lib/dates";
import {
  DEDUCTION_CATEGORIES,
  DEDUCTION_CATEGORY_LABELS,
  type DeductionCategory,
} from "@/lib/earnings";

const selectClass =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

export function AddItemDialog() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DeductionCategory>("PPE");
  const [totalAmount, setTotalAmount] = useState("");
  const [incurredAt, setIncurredAt] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  function reset() {
    setTitle("");
    setCategory("PPE");
    setTotalAmount("");
    setIncurredAt(todayInNairobi());
    setNotes("");
    setErrors({});
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    startTransition(async () => {
      const result = await createDeductionItem({
        title,
        category,
        totalAmount,
        incurredAt,
        notes,
      });

      if (result.success) {
        toast.success("Item added");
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
      <DialogTrigger render={<Button />}>
        <Plus />
        New item
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>New deduction item</DialogTitle>
          <DialogDescription>
            Record something you owe. You then take it off pay a bit at a time
            from each work period’s page.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="item-title">What is it for?</Label>
            <Input
              id="item-title"
              value={title}
              placeholder="e.g. Safety boots"
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={!!errors.title}
            />
            {errors.title && (
              <p className="text-sm text-destructive">{errors.title}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="item-category">Type</Label>
              <select
                id="item-category"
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
              <Label htmlFor="item-total">Total owed (KSh)</Label>
              <Input
                id="item-total"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                aria-invalid={!!errors.totalAmount}
              />
              {errors.totalAmount && (
                <p className="text-sm text-destructive">{errors.totalAmount}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="item-date">Date issued or lost</Label>
            <Input
              id="item-date"
              type="date"
              value={incurredAt}
              onChange={(e) => setIncurredAt(e.target.value)}
              aria-invalid={!!errors.incurredAt}
            />
            {errors.incurredAt && (
              <p className="text-sm text-destructive">{errors.incurredAt}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="item-notes">
              Notes <span className="text-muted-foreground">optional</span>
            </Label>
            <Input
              id="item-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}