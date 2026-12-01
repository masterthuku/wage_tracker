// components/work-periods/create-work-period-dialog.tsx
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
import { createWorkPeriod } from "@/app/dashboard/work-periods/actions";

export function CreateWorkPeriodDialog() {
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    startTransition(async () => {
      const result = await createWorkPeriod(formData);

      if (result.success) {
        toast.success("Work period created");
        form.reset();
        setErrors({});
        setOpen(false);
      } else {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) toast.error(result.error);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setErrors({});
      }}
    >
      {/* Base UI: `render`, not `asChild`, so no nested <button> */}
      <DialogTrigger render={<Button />}>
        <Plus />
        New work period
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>New work period</DialogTitle>
          <DialogDescription>
            Group your workdays into a pay period, for example a month or a
            single event run.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              name="title"
              placeholder="December 2026"
              aria-invalid={!!errors.title}
            />
            {errors.title && (
              <p className="text-sm text-destructive">{errors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="startDate">Start date</Label>
              <Input
                id="startDate"
                name="startDate"
                type="date"
                aria-invalid={!!errors.startDate}
              />
              {errors.startDate && (
                <p className="text-sm text-destructive">{errors.startDate}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="endDate">End date</Label>
              <Input
                id="endDate"
                name="endDate"
                type="date"
                aria-invalid={!!errors.endDate}
              />
              {errors.endDate && (
                <p className="text-sm text-destructive">{errors.endDate}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="expectedEarnings">
              Target earnings (KSh){" "}
              <span className="text-muted-foreground">optional</span>
            </Label>
            <Input
              id="expectedEarnings"
              name="expectedEarnings"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              defaultValue={0}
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
              {isPending ? "Saving…" : "Create work period"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}