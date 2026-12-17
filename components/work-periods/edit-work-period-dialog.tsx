// components/work-periods/edit-work-period-dialog.tsx
"use client";

import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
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
import { updateWorkPeriod } from "@/app/dashboard/work-periods/edit-actions";

export interface WorkPeriodInitial {
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  expectedEarnings: number;
}

export function EditWorkPeriodDialog({
  periodId,
  initial,
  earliestWorkday,
  latestWorkday,
}: {
  periodId: string;
  initial: WorkPeriodInitial;
  /** First and last recorded workday (YYYY-MM-DD), or null if there are none */
  earliestWorkday: string | null;
  latestWorkday: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(initial.title);
  const [startDate, setStartDate] = useState(initial.startDate);
  const [endDate, setEndDate] = useState(initial.endDate);
  const [expectedEarnings, setExpectedEarnings] = useState(
    String(initial.expectedEarnings)
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  function reset() {
    setTitle(initial.title);
    setStartDate(initial.startDate);
    setEndDate(initial.endDate);
    setExpectedEarnings(String(initial.expectedEarnings));
    setErrors({});
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    startTransition(async () => {
      const result = await updateWorkPeriod({
        periodId,
        title,
        startDate,
        endDate,
        expectedEarnings,
      });

      if (result.success) {
        toast.success("Work period updated");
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
      {/* Base UI: `render`, not `asChild`, so no nested <button> */}
      <DialogTrigger render={<Button variant="outline" />}>
        <Pencil />
        Edit period
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit work period</DialogTitle>
          <DialogDescription>
            {earliestWorkday && latestWorkday
              ? `Workdays are recorded from ${earliestWorkday} to ${latestWorkday}, so the period must include those dates.`
              : "Change the name, dates or target for this period."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="edit-title">Title</Label>
            <Input
              id="edit-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={!!errors.title}
            />
            {errors.title && (
              <p className="text-sm text-destructive">{errors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-start">Start date</Label>
              <Input
                id="edit-start"
                type="date"
                max={earliestWorkday ?? undefined}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-invalid={!!errors.startDate}
              />
              {errors.startDate && (
                <p className="text-sm text-destructive">{errors.startDate}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-end">End date</Label>
              <Input
                id="edit-end"
                type="date"
                min={latestWorkday ?? undefined}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-invalid={!!errors.endDate}
              />
              {errors.endDate && (
                <p className="text-sm text-destructive">{errors.endDate}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-target">
              Target earnings (KSh){" "}
              <span className="text-muted-foreground">optional</span>
            </Label>
            <Input
              id="edit-target"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={expectedEarnings}
              onChange={(e) => setExpectedEarnings(e.target.value)}
              aria-invalid={!!errors.expectedEarnings}
            />
            {errors.expectedEarnings && (
              <p className="text-sm text-destructive">
                {errors.expectedEarnings}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}