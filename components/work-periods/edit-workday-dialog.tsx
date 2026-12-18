// components/work-periods/edit-workday-dialog.tsx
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
import { updateWorkday } from "@/app/dashboard/work-periods/[periodId]/workday-actions";
import { formatKES } from "@/lib/earnings";
import {
  pickRates,
  resolveSiteRates,
  type RateCardView,
} from "@/lib/rate-utils";
import {
  DriverRateWarning,
  SitesEditor,
  driverRateProblems,
  siteFromSaved,
  siteToPayload,
  workdayTotal,
  type SavedSite,
  type SiteForm,
} from "@/components/work-periods/sites-editor";

export function EditWorkdayDialog({
  workdayId,
  initialDate,
  initialNotes,
  initialSites,
  minDate,
  maxDate,
  rateCards,
}: {
  workdayId: string;
  initialDate: string; // YYYY-MM-DD
  initialNotes: string;
  initialSites: SavedSite[];
  minDate: string;
  maxDate: string;
  rateCards: RateCardView[];
}) {
  const buildSites = () => initialSites.map((s, i) => siteFromSaved(i, s));

  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(initialDate);
  const [notes, setNotes] = useState(initialNotes);
  const [sites, setSites] = useState<SiteForm[]>(buildSites);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  const dateChanged = date !== initialDate;
  const dateRates = pickRates(rateCards, date || initialDate);
  const ratesFor = (site: SiteForm) =>
    resolveSiteRates(dateRates, site.storedRates ?? null, dateChanged);

  const total = workdayTotal(sites, ratesFor);
  const { missingTruck, missingVan } = driverRateProblems(sites, ratesFor);
  const missingDriverRate = missingTruck || missingVan;

  function reset() {
    setDate(initialDate);
    setNotes(initialNotes);
    setSites(buildSites());
    setErrors({});
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    startTransition(async () => {
      const result = await updateWorkday({
        workdayId,
        date,
        notes,
        sites: sites.map(siteToPayload),
      });

      if (result.success) {
        toast.success("Workday updated");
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
      <DialogTrigger
        render={
          <Button variant="ghost" size="icon" aria-label="Edit workday" />
        }
      >
        <Pencil />
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit workday</DialogTitle>
          <DialogDescription>
            Fix the date, venues or activities. Sites keep the rates they were
            saved with, unless you change the date.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="space-y-2">
            <Label htmlFor={`edit-date-${workdayId}`}>Date</Label>
            <Input
              id={`edit-date-${workdayId}`}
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
            {dateChanged && !errors.date && (
              <p className="text-xs text-muted-foreground">
                Changing the date applies the rates for the new date.
              </p>
            )}
          </div>

          <SitesEditor
            sites={sites}
            setSites={setSites}
            errors={errors}
            ratesFor={ratesFor}
            idPrefix={`edit-${workdayId}`}
          />

          <div className="space-y-2">
            <Label htmlFor={`edit-notes-${workdayId}`}>
              Notes <span className="text-muted-foreground">optional</span>
            </Label>
            <Input
              id={`edit-notes-${workdayId}`}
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
              Day total:{" "}
              <span className="font-semibold tabular-nums">
                {formatKES(total)}
              </span>
            </p>
            <Button type="submit" disabled={isPending || missingDriverRate}>
              {isPending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}