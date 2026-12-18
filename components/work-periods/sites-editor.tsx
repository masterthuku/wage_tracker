// components/work-periods/sites-editor.tsx
"use client";

import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ACTIVITY_LABELS,
  SETUP_ACTIVITY_TYPES,
  calculateWorkdayEarnings,
  emptySetupSelection,
  type ActivityType,
  type SetupActivityType,
} from "@/lib/earnings";
import type { RateValues } from "@/lib/rate-utils";

export type Vehicle = "TRUCK" | "VAN";

export interface TripForm {
  key: number;
  vehicle: Vehicle;
  plate: string;
}

export interface SiteForm {
  key: number;
  /** Set for sites that already exist in the database */
  id?: string;
  venue: string;
  eventName: string;
  loadingCount: number;
  pickingDroppingCount: number;
  setup: Record<SetupActivityType, boolean>;
  trips: TripForm[];
  /** Rates saved with an existing site */
  storedRates?: RateValues;
}

/** A saved site, in plain form, as passed from the server to the edit dialog */
export interface SavedSite {
  id: string;
  venue: string;
  eventName: string;
  loadingCount: number;
  pickingDroppingCount: number;
  setup: SetupActivityType[];
  trips: { vehicle: Vehicle; plate: string }[];
  rates: RateValues;
}

// Keys for things added while the form is open (initial ones use small numbers)
let keySeed = 1000;
export const uid = () => keySeed++;

export function newSite(key: number = uid()): SiteForm {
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

export function siteFromSaved(index: number, saved: SavedSite): SiteForm {
  const setup = emptySetupSelection();
  for (const type of saved.setup) setup[type] = true;

  return {
    key: index,
    id: saved.id,
    venue: saved.venue,
    eventName: saved.eventName,
    loadingCount: saved.loadingCount,
    pickingDroppingCount: saved.pickingDroppingCount,
    setup,
    trips: saved.trips.map((t, i) => ({ key: i, ...t })),
    storedRates: saved.rates,
  };
}

export function siteToPayload(site: SiteForm) {
  return {
    ...(site.id ? { id: site.id } : {}),
    venue: site.venue,
    eventName: site.eventName,
    loadingCount: site.loadingCount,
    pickingDroppingCount: site.pickingDroppingCount,
    setupActivities: SETUP_ACTIVITY_TYPES.filter((t) => site.setup[t]),
    trips: site.trips.map((t) => ({ vehicle: t.vehicle, plate: t.plate })),
  };
}

function siteActivities(site: SiteForm): { type: ActivityType }[] {
  const list: { type: ActivityType }[] = [];
  for (let i = 0; i < site.loadingCount; i++) list.push({ type: "LOADING" });
  for (let i = 0; i < site.pickingDroppingCount; i++)
    list.push({ type: "PICKING_AND_DROPPING" });
  for (const t of SETUP_ACTIVITY_TYPES) if (site.setup[t]) list.push({ type: t });
  for (const trip of site.trips)
    list.push({ type: trip.vehicle === "TRUCK" ? "DRIVER_TRUCK" : "DRIVER_VAN" });
  return list;
}

/** The same calculator the server uses, so the live total always matches */
export function workdayTotal(
  sites: SiteForm[],
  ratesFor: (site: SiteForm) => RateValues
) {
  return calculateWorkdayEarnings({
    sites: sites.map((s) => ({ ...ratesFor(s), activities: siteActivities(s) })),
  });
}

export function driverRateProblems(
  sites: SiteForm[],
  ratesFor: (site: SiteForm) => RateValues
) {
  let missingTruck = false;
  let missingVan = false;
  for (const s of sites) {
    const r = ratesFor(s);
    if (s.trips.some((t) => t.vehicle === "TRUCK") && r.truckDriverRate <= 0)
      missingTruck = true;
    if (s.trips.some((t) => t.vehicle === "VAN") && r.vanDriverRate <= 0)
      missingVan = true;
  }
  return { missingTruck, missingVan };
}

export function DriverRateWarning({
  missingTruck,
  missingVan,
}: {
  missingTruck: boolean;
  missingVan: boolean;
}) {
  if (!missingTruck && !missingVan) return null;
  const which =
    missingTruck && missingVan ? "truck or van" : missingTruck ? "truck" : "van";

  return (
    <p className="rounded-md border border-destructive/50 p-3 text-sm text-destructive">
      There is no {which} driver rate for this date.{" "}
      <Link href="/dashboard/rates" className="underline">
        Add one on the Rates page
      </Link>{" "}
      first, or remove the vehicle.
    </p>
  );
}

const selectClass =
  "h-9 rounded-lg border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

const rateLabel = (n: number) =>
  n > 0 ? `KSh ${n.toLocaleString("en-US")}` : "not set";

function toCount(value: string) {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 50) : 0;
}

export function SitesEditor({
  sites,
  setSites,
  errors,
  ratesFor,
  idPrefix,
}: {
  sites: SiteForm[];
  setSites: React.Dispatch<React.SetStateAction<SiteForm[]>>;
  errors: Record<string, string>;
  ratesFor: (site: SiteForm) => RateValues;
  /** Keeps element ids unique when two forms exist on a page */
  idPrefix: string;
}) {
  function updateSite(index: number, patch: Partial<SiteForm>) {
    setSites((prev) =>
      prev.map((s, i) => (i === index ? { ...s, ...patch } : s))
    );
  }

  function addTrip(index: number) {
    setSites((prev) =>
      prev.map((s, i) =>
        i === index
          ? {
              ...s,
              trips: [...s.trips, { key: uid(), vehicle: "TRUCK", plate: "" }],
            }
          : s
      )
    );
  }

  function updateTrip(index: number, tripKey: number, patch: Partial<TripForm>) {
    setSites((prev) =>
      prev.map((s, i) =>
        i === index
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

  function removeTrip(index: number, tripKey: number) {
    setSites((prev) =>
      prev.map((s, i) =>
        i === index
          ? { ...s, trips: s.trips.filter((t) => t.key !== tripKey) }
          : s
      )
    );
  }

  return (
    <>
      {sites.map((site, index) => {
        const rates = ratesFor(site);
        const id = (name: string) => `${idPrefix}-${name}-${site.key}`;

        return (
          <fieldset key={site.key} className="space-y-4 rounded-lg border p-4">
            <div className="flex items-center justify-between">
              <legend className="text-sm font-semibold">Site {index + 1}</legend>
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
                <Label htmlFor={id("venue")}>Venue</Label>
                <Input
                  id={id("venue")}
                  value={site.venue}
                  onChange={(e) => updateSite(index, { venue: e.target.value })}
                  aria-invalid={!!errors[`sites.${index}.venue`]}
                />
                {errors[`sites.${index}.venue`] && (
                  <p className="text-sm text-destructive">
                    {errors[`sites.${index}.venue`]}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor={id("event")}>Event name</Label>
                <Input
                  id={id("event")}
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
                  <label key={type} className="flex items-center gap-2 text-sm">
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
                <Label htmlFor={id("loading")}>
                  Loading tasks ({rateLabel(rates.loadingRate)} each)
                </Label>
                <Input
                  id={id("loading")}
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
                <Label htmlFor={id("pd")}>
                  Picking & dropping ({rateLabel(rates.pickingDroppingRate)}{" "}
                  each)
                </Label>
                <Input
                  id={id("pd")}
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
        );
      })}

      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={sites.length >= 10}
        onClick={() => setSites((prev) => [...prev, newSite()])}
      >
        <Plus />
        Add another site
      </Button>
    </>
  );
}