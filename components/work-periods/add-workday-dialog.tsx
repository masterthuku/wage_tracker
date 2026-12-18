// components/work-periods/add-workday-dialog.tsx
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
import { addWorkday } from "@/app/dashboard/work-periods/[periodId]/actions";
import { todayInNairobi } from "@/lib/dates";
import { formatKES } from "@/lib/earnings";
import { pickRates, type RateCardView } from "@/lib/rate-utils";
import {
  DriverRateWarning,
  SitesEditor,
  driverRateProblems,
  newSite,
  siteToPayload,
  workdayTotal,
  type SiteForm,
} from "@/components/work-periods/sites-editor";

export function AddWorkdayDialog({
  periodId,
  minDate,
  maxDate,
  rateCards,
}: {
  periodId: string;
  minDate: string;
  maxDate: string;
  rateCards: RateCardView[];
}) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [sites, setSites] = useState<SiteForm[]>(() => [newSite(0)]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  const rates = pickRates(rateCards, date || todayInNairobi());
  const ratesFor = () => rates;

  const total = workdayTotal(sites, ratesFor);
  const { missingTruck, missingVan } = driverRateProblems(sites, ratesFor);
  const missingDriverRate = missingTruck || missingVan;

  function reset() {
    setDate("");
    setNotes("");
    setSites([newSite(0)]);
    setErrors({});
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    startTransition(async () => {
      const result = await addWorkday({
        periodId,
        date,
        notes,
        sites: sites.map(siteToPayload),
      });

      if (result.success) {
        toast.success("Workday saved");
        reset();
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
        setOpen(next);
        if (!next) setErrors({});
      }}
    >
      <DialogTrigger render={<Button />}>
        <Plus />
        Add workday
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add workday</DialogTitle>
          <DialogDescription>
            Record the venues you worked on and what you did at each. Adding a
            date that already exists adds the sites to that day.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="space-y-2">
            <Label htmlFor="add-date">Date</Label>
            <Input
              id="add-date"
              type="date"
              min={minDate}
              max={maxDate}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={!!errors.date}
            />
            {errors.date && (
              <p className="text-sm text-destructive">{errors.date}</p>
            )}
          </div>

          <SitesEditor
            sites={sites}
            setSites={setSites}
            errors={errors}
            ratesFor={ratesFor}
            idPrefix="add"
          />

          <div className="space-y-2">
            <Label htmlFor="add-notes">
              Notes <span className="text-muted-foreground">optional</span>
            </Label>
            <Input
              id="add-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <DriverRateWarning
            missingTruck={missingTruck}
            missingVan={missingVan}
          />

          <DialogFooter className="items-center sm:justify-between">
            <p className="text-sm">
              This entry:{" "}
              <span className="font-semibold tabular-nums">
                {formatKES(total)}
              </span>
            </p>
            <Button type="submit" disabled={isPending || missingDriverRate}>
              {isPending ? "Saving…" : "Save workday"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}