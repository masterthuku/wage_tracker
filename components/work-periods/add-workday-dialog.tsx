// components/work-periods/add-workday-dialog.tsx
"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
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
import {
  ACTIVITY_LABELS,
  SETUP_ACTIVITY_TYPES,
  calculateWorkdayEarnings,
  emptySetupSelection,
  formatKES,
  type ActivityType,
  type SetupActivityType,
} from "@/lib/earnings";
import { pickRates, type RateCardView } from "@/lib/rate-utils";

type Vehicle = "TRUCK" | "VAN";

interface TripForm {
  key: number;
  vehicle: Vehicle;
  plate: string;
}

interface SiteForm {
  key: number;
  venue: string;
  eventName: string;
  loadingCount: number;
  pickingDroppingCount: number;
  setup: Record<SetupActivityType, boolean>;
  trips: TripForm[];
}

const selectClass =
  "h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

function newSite(key: number): SiteForm {
  return {
    key,
    venue: "",
    eventName: "",
    loadingCount: 0,
    pickingDroppingCount: 0,
    setup: emptySetupSelection(),
    trips: [],
  };
}

function toActivities(site: SiteForm): { type: ActivityType }[] {
  const list: { type: ActivityType }[] = [];
  for (let i = 0; i < site.loadingCount; i++) list.push({ type: "LOADING" });
  for (let i = 0; i < site.pickingDroppingCount; i++)
    list.push({ type: "PICKING_AND_DROPPING" });
  for (const t of SETUP_ACTIVITY_TYPES) if (site.setup[t]) list.push({ type: t });
  for (const trip of site.trips)
    list.push({ type: trip.vehicle === "TRUCK" ? "DRIVER_TRUCK" : "DRIVER_VAN" });
  return list;
}

function toCount(value: string) {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 50) : 0;
}

const rateLabel = (n: number) =>
  n > 0 ? `KSh ${n.toLocaleString("en-US")}` : "not set";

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
  const keyCounter = useRef(1);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [sites, setSites] = useState<SiteForm[]>([newSite(0)]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  const rates = pickRates(rateCards, date || todayInNairobi());

  // Uses the same calculator as the server, so driving counts once per day
  const dayTotal = calculateWorkdayEarnings({
    sites: sites.map((s) => ({ ...rates, activities: toActivities(s) })),
  });

  const usesTruck = sites.some((s) => s.trips.some((t) => t.vehicle === "TRUCK"));
  const usesVan = sites.some((s) => s.trips.some((t) => t.vehicle === "VAN"));
  const missingTruck = usesTruck && rates.truckDriverRate <= 0;
  const missingVan = usesVan && rates.vanDriverRate <= 0;
  const missingDriverRate = missingTruck || missingVan;

  function reset() {
    setDate("");
    setNotes("");
    setSites([newSite(0)]);
    setErrors({});
    keyCounter.current = 1;
  }

  function updateSite(index: number, patch: Partial<SiteForm>) {
    setSites((prev) =>
      prev.map((s, i) => (i === index ? { ...s, ...patch } : s))
    );
  }

  function addTrip(siteIndex: number) {
    setSites((prev) =>
      prev.map((s, i) =>
        i === siteIndex
          ? {
              ...s,
              trips: [
                ...s.trips,
                { key: keyCounter.current++, vehicle: "TRUCK", plate: "" },
              ],
            }
          : s
      )
    );
  }

  function updateTrip(
    siteIndex: number,
    tripKey: number,
    patch: Partial<TripForm>
  ) {
    setSites((prev) =>
      prev.map((s, i) =>
        i === siteIndex
          ? {
              ...s,
              trips: s.trips.map((t) =>
                t.key === tripKey ? { ...t, ...patch } : t
              ),
            }
          : s
      )
    );
  }

  function removeTrip(siteIndex: number, tripKey: number) {
    setSites((prev) =>
      prev.map((s, i) =>
        i === siteIndex
          ? { ...s, trips: s.trips.filter((t) => t.key !== tripKey) }
          : s
      )
    );
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    startTransition(async () => {
      const result = await addWorkday({
        periodId,
        date,
        notes,
        sites: sites.map((s) => ({
          venue: s.venue,
          eventName: s.eventName,
          loadingCount: s.loadingCount,
          pickingDroppingCount: s.pickingDroppingCount,
          setupActivities: SETUP_ACTIVITY_TYPES.filter((t) => s.setup[t]),
          trips: s.trips.map((t) => ({ vehicle: t.vehicle, plate: t.plate })),
        })),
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
            <Label htmlFor="date">Date</Label>
            <Input
              id="date"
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

          {sites.map((site, index) => (
            <fieldset
              key={site.key}
              className="space-y-4 rounded-lg border p-4"
            >
              <div className="flex items-center justify-between">
                <legend className="text-sm font-semibold">
                  Site {index + 1}
                </legend>
                {sites.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove site ${index + 1}`}
                    onClick={() =>
                      setSites((prev) => prev.filter((_, i) => i !== index))
                    }
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor={`venue-${site.key}`}>Venue</Label>
                  <Input
                    id={`venue-${site.key}`}
                    value={site.venue}
                    onChange={(e) =>
                      updateSite(index, { venue: e.target.value })
                    }
                    aria-invalid={!!errors[`sites.${index}.venue`]}
                  />
                  {errors[`sites.${index}.venue`] && (
                    <p className="text-sm text-destructive">
                      {errors[`sites.${index}.venue`]}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`event-${site.key}`}>Event name</Label>
                  <Input
                    id={`event-${site.key}`}
                    value={site.eventName}
                    onChange={(e) =>
                      updateSite(index, { eventName: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">
                  Setup{" "}
                  <span className="font-normal text-muted-foreground">
                    ({rateLabel(rates.setupRate)} once per site)
                  </span>
                </p>
                <div className="grid grid-cols-2 gap-x-5 gap-y-2 sm:grid-cols-3">
                  {SETUP_ACTIVITY_TYPES.map((type) => (
                    <label
                      key={type}
                      className="flex items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={site.setup[type]}
                        onChange={(e) =>
                          updateSite(index, {
                            setup: { ...site.setup, [type]: e.target.checked },
                          })
                        }
                      />
                      {ACTIVITY_LABELS[type]}
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor={`loading-${site.key}`}>
                    Loading tasks ({rateLabel(rates.loadingRate)} each)
                  </Label>
                  <Input
                    id={`loading-${site.key}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={50}
                    value={site.loadingCount}
                    onChange={(e) =>
                      updateSite(index, { loadingCount: toCount(e.target.value) })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`pd-${site.key}`}>
                    Picking & dropping ({rateLabel(rates.pickingDroppingRate)}{" "}
                    each)
                  </Label>
                  <Input
                    id={`pd-${site.key}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={50}
                    value={site.pickingDroppingCount}
                    onChange={(e) =>
                      updateSite(index, {
                        pickingDroppingCount: toCount(e.target.value),
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">
                  Driving{" "}
                  <span className="font-normal text-muted-foreground">
                    (paid once per day: truck {rateLabel(rates.truckDriverRate)},
                    van {rateLabel(rates.vanDriverRate)})
                  </span>
                </p>

                {site.trips.map((trip, tripIndex) => {
                  const plateError =
                    errors[`sites.${index}.trips.${tripIndex}.plate`];
                  return (
                    <div key={trip.key} className="space-y-1">
                      <div className="flex gap-2">
                        <select
                          aria-label="Vehicle type"
                          value={trip.vehicle}
                          onChange={(e) =>
                            updateTrip(index, trip.key, {
                              vehicle: e.target.value as Vehicle,
                            })
                          }
                          className={`${selectClass} w-28 shrink-0`}
                        >
                          <option value="TRUCK">Truck</option>
                          <option value="VAN">Van</option>
                        </select>
                        <Input
                          aria-label="Number plate"
                          placeholder="Number plate, e.g. KDA 123A"
                          autoCapitalize="characters"
                          maxLength={15}
                          value={trip.plate}
                          onChange={(e) =>
                            updateTrip(index, trip.key, {
                              plate: e.target.value.toUpperCase(),
                            })
                          }
                          aria-invalid={!!plateError}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Remove vehicle"
                          onClick={() => removeTrip(index, trip.key)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                      {plateError && (
                        <p className="text-sm text-destructive">{plateError}</p>
                      )}
                    </div>
                  );
                })}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addTrip(index)}
                >
                  <Plus />
                  Add vehicle
                </Button>
              </div>

              {errors[`sites.${index}.activities`] && (
                <p className="text-sm text-destructive">
                  {errors[`sites.${index}.activities`]}
                </p>
              )}
            </fieldset>
          ))}

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() =>
              setSites((prev) => [...prev, newSite(keyCounter.current++)])
            }
          >
            <Plus />
            Add another site
          </Button>

          <div className="space-y-2">
            <Label htmlFor="notes">
              Notes <span className="text-muted-foreground">optional</span>
            </Label>
            <Input
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {missingDriverRate && (
            <p className="rounded-md border border-destructive/50 p-3 text-sm text-destructive">
              There is no{" "}
              {missingTruck && missingVan
                ? "truck or van"
                : missingTruck
                  ? "truck"
                  : "van"}{" "}
              driver rate for this date.{" "}
              <Link href="/dashboard/rates" className="underline">
                Add one on the Rates page
              </Link>{" "}
              first, or remove the vehicle.
            </p>
          )}

          <DialogFooter className="items-center sm:justify-between">
            <p className="text-sm">
              This entry:{" "}
              <span className="font-semibold tabular-nums">
                {formatKES(dayTotal)}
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