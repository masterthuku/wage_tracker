// components/rates/add-rate-dialog.tsx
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

function RateField({
  id,
  label,
  value,
  onChange,
  error,
  min = 1,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  min?: number;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export function AddRateDialog({ current }: { current: RateValues }) {
  const [open, setOpen] = useState(false);
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [setupRate, setSetupRate] = useState("");
  const [loadingRate, setLoadingRate] = useState("");
  const [pickingDroppingRate, setPickingDroppingRate] = useState("");
  const [truckDriverRate, setTruckDriverRate] = useState("");
  const [vanDriverRate, setVanDriverRate] = useState("");
  const [applyToExisting, setApplyToExisting] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  function reset() {
    setEffectiveFrom(todayInNairobi());
    setSetupRate(String(current.setupRate));
    setLoadingRate(String(current.loadingRate));
    setPickingDroppingRate(String(current.pickingDroppingRate));
    setTruckDriverRate(String(current.truckDriverRate));
    setVanDriverRate(String(current.vanDriverRate));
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
        truckDriverRate,
        vanDriverRate,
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
      <DialogTrigger render={<Button />}>
        <Plus />
        New rate
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto">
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
              <p className="text-sm text-destructive">{errors.effectiveFrom}</p>
            )}
          </div>

          <RateField
            id="setupRate"
            label="Setup, Facilitation & Setdown (per site, per day)"
            value={setupRate}
            onChange={setSetupRate}
            error={errors.setupRate}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <RateField
              id="loadingRate"
              label="Loading (per task)"
              value={loadingRate}
              onChange={setLoadingRate}
              error={errors.loadingRate}
            />
            <RateField
              id="pickingDroppingRate"
              label="Picking & dropping"
              value={pickingDroppingRate}
              onChange={setPickingDroppingRate}
              error={errors.pickingDroppingRate}
            />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">
              Driver rates{" "}
              <span className="font-normal text-muted-foreground">
                per day. Leave 0 if you do not drive.
              </span>
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <RateField
                id="truckDriverRate"
                label="Truck driver (per day)"
                value={truckDriverRate}
                onChange={setTruckDriverRate}
                error={errors.truckDriverRate}
                min={0}
              />
              <RateField
                id="vanDriverRate"
                label="Van driver (per day)"
                value={vanDriverRate}
                onChange={setVanDriverRate}
                error={errors.vanDriverRate}
                min={0}
              />
            </div>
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