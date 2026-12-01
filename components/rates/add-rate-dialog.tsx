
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
import { saveRateCard } from "@/app/dashboard/rates/actions";
import { todayInNairobi } from "@/lib/dates";
import type { RateValues } from "@/lib/rate-utils";

type RateFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  errors: Record<string, string>;
};

// Declare RateField outside AddRateDialog
function RateField({
  id,
  label,
  value,
  onChange,
  errors,
}: RateFieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!errors[id]}
      />
      {errors[id] && (
        <p className="text-sm text-destructive">{errors[id]}</p>
      )}
    </div>
  );
}

export function AddRateDialog({ current }: { current: RateValues }) {
  const [open, setOpen] = useState(false);
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [setupRate, setSetupRate] = useState("");
  const [loadingRate, setLoadingRate] = useState("");
  const [pickingDroppingRate, setPickingDroppingRate] = useState("");
  const [applyToExisting, setApplyToExisting] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  function reset() {
    setEffectiveFrom(todayInNairobi());
    setSetupRate(String(current.setupRate));
    setLoadingRate(String(current.loadingRate));
    setPickingDroppingRate(String(current.pickingDroppingRate));
    setApplyToExisting(true);
    setErrors({});
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    startTransition(async () => {
      const result = await saveRateCard({
        effectiveFrom,
        setupRate,
        loadingRate,
        pickingDroppingRate,
        applyToExisting,
      });

      if (result.success) {
        toast.success(
          result.updatedSites > 0
            ? `Rate saved. Updated ${result.updatedSites} existing site${result.updatedSites === 1 ? "" : "s"}.`
            : "Rate saved"
        );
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
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New rate
          </Button>
        }
      />

      <DialogContent>
        <DialogHeader>
          <DialogTitle>New rate</DialogTitle>
          <DialogDescription>
            Enter the rates and the date they start. Workdays on or after that
            date use them. Earlier workdays keep their old rates.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="effectiveFrom">Effective from</Label>
            <Input
              id="effectiveFrom"
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              aria-invalid={!!errors.effectiveFrom}
            />
            {errors.effectiveFrom && (
              <p className="text-sm text-destructive">
                {errors.effectiveFrom}
              </p>
            )}
          </div>

          <RateField
            id="setupRate"
            label="Setup, Facilitation & Setdown (per site, per day)"
            value={setupRate}
            onChange={setSetupRate}
            errors={errors}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <RateField
              id="loadingRate"
              label="Loading (per task)"
              value={loadingRate}
              onChange={setLoadingRate}
              errors={errors}
            />

            <RateField
              id="pickingDroppingRate"
              label="Picking & dropping"
              value={pickingDroppingRate}
              onChange={setPickingDroppingRate}
              errors={errors}
            />
          </div>

          <label className="flex items-start gap-2 rounded-md border p-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-primary"
              checked={applyToExisting}
              onChange={(e) => setApplyToExisting(e.target.checked)}
            />
            <span>
              Also update workdays I have already recorded on or after this date
              <span className="block text-muted-foreground">
                Earned totals for those days will change. Recorded payments will
                not.
              </span>
            </span>
          </label>

          <DialogFooter>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save rate"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
