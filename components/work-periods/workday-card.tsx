// components/work-periods/workday-card.tsx
import { Card, CardContent } from "@/components/ui/card";
import { DeleteWorkdayButton } from "@/components/work-periods/delete-workday-button";
import { EditWorkdayDialog } from "@/components/work-periods/edit-workday-dialog";
import type { SavedSite } from "@/components/work-periods/sites-editor";
import { formatDate, toDateInputValue } from "@/lib/dates";
import {
  ACTIVITY_LABELS,
  SETUP_ACTIVITY_TYPES,
  calculateDriverEarnings,
  calculateSiteEarnings,
  calculateWorkdayEarnings,
  formatKES,
  isSetupActivity,
} from "@/lib/earnings";
import type { RateCardView } from "@/lib/rate-utils";
import type { getWorkPeriodDetail } from "@/lib/queries";

type Period = NonNullable<Awaited<ReturnType<typeof getWorkPeriodDetail>>>;
type Workday = Period["workdays"][number];

export function WorkdayCard({
  workday,
  rateCards,
  periodStart,
  periodEnd,
}: {
  workday: Workday;
  rateCards: RateCardView[];
  periodStart: string;
  periodEnd: string;
}) {
  const dayTotal = calculateWorkdayEarnings(workday);
  const driver = calculateDriverEarnings(workday);

  const platesFor = (type: "DRIVER_TRUCK" | "DRIVER_VAN") =>
    Array.from(
      new Set(
        workday.sites.flatMap((s) =>
          s.activities
            .filter((a) => a.type === type && a.vehiclePlate)
            .map((a) => a.vehiclePlate as string)
        )
      )
    );
  const truckPlates = platesFor("DRIVER_TRUCK");
  const vanPlates = platesFor("DRIVER_VAN");

  // The saved day in plain form, for the edit dialog
  const savedSites: SavedSite[] = workday.sites.map((site) => ({
    id: site.id,
    venue: site.venue,
    eventName: site.eventName ?? "",
    loadingCount: site.activities.filter((a) => a.type === "LOADING").length,
    pickingDroppingCount: site.activities.filter(
      (a) => a.type === "PICKING_AND_DROPPING"
    ).length,
    setup: SETUP_ACTIVITY_TYPES.filter((t) =>
      site.activities.some((a) => a.type === t)
    ),
    trips: site.activities
      .filter((a) => a.type === "DRIVER_TRUCK" || a.type === "DRIVER_VAN")
      .map((a) => ({
        vehicle: a.type === "DRIVER_TRUCK" ? ("TRUCK" as const) : ("VAN" as const),
        plate: a.vehiclePlate ?? "",
      })),
    rates: {
      setupRate: site.setupRate,
      loadingRate: site.loadingRate,
      pickingDroppingRate: site.pickingDroppingRate,
      truckDriverRate: site.truckDriverRate,
      vanDriverRate: site.vanDriverRate,
    },
  }));

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-semibold">
              {new Intl.DateTimeFormat("en-KE", {
                weekday: "long",
                timeZone: "UTC",
              }).format(workday.date)}
              , {formatDate(workday.date)}
            </h3>
            {workday.notes && (
              <p className="text-sm text-muted-foreground">{workday.notes}</p>
            )}
          </div>
          <div className="flex items-center gap-1">
            <span className="mr-1 font-semibold tabular-nums">
              {formatKES(dayTotal)}
            </span>
            <EditWorkdayDialog
              workdayId={workday.id}
              initialDate={toDateInputValue(workday.date)}
              initialNotes={workday.notes ?? ""}
              initialSites={savedSites}
              minDate={periodStart}
              maxDate={periodEnd}
              rateCards={rateCards}
            />
            <DeleteWorkdayButton workdayId={workday.id} />
          </div>
        </div>

        <div className="space-y-3">
          {workday.sites.map((site) => {
            const e = calculateSiteEarnings(site);
            const setupNames = site.activities
              .filter((a) => isSetupActivity(a.type))
              .map((a) => ACTIVITY_LABELS[a.type]);
            const drove = site.activities.filter(
              (a) => a.type === "DRIVER_TRUCK" || a.type === "DRIVER_VAN"
            );

            return (
              <div key={site.id} className="rounded-lg border p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{site.venue}</p>
                    {site.eventName && (
                      <p className="text-muted-foreground">{site.eventName}</p>
                    )}
                  </div>
                  <span className="font-medium tabular-nums">
                    {formatKES(e.total)}
                  </span>
                </div>

                <ul className="mt-2 space-y-1 text-muted-foreground">
                  {e.setupEarned && (
                    <li className="flex justify-between">
                      <span>Setup ({setupNames.join(", ")})</span>
                      <span className="tabular-nums">{formatKES(e.setup)}</span>
                    </li>
                  )}
                  {e.loadingCount > 0 && (
                    <li className="flex justify-between">
                      <span>Loading × {e.loadingCount}</span>
                      <span className="tabular-nums">
                        {formatKES(e.loading)}
                      </span>
                    </li>
                  )}
                  {e.pickingDroppingCount > 0 && (
                    <li className="flex justify-between">
                      <span>Picking & dropping × {e.pickingDroppingCount}</span>
                      <span className="tabular-nums">
                        {formatKES(e.pickingDropping)}
                      </span>
                    </li>
                  )}
                </ul>

                {drove.length > 0 && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Drove:{" "}
                    {drove
                      .map(
                        (a) =>
                          `${a.type === "DRIVER_TRUCK" ? "Truck" : "Van"}${
                            a.vehiclePlate ? ` ${a.vehiclePlate}` : ""
                          }`
                      )
                      .join(", ")}
                  </p>
                )}
              </div>
            );
          })}

          {driver.total > 0 && (
            <div className="rounded-lg border border-dashed p-3 text-sm">
              <ul className="space-y-1 text-muted-foreground">
                {driver.truckDay && (
                  <li className="flex justify-between gap-2">
                    <span>
                      Truck driver, paid once for the day
                      {truckPlates.length > 0 && ` (${truckPlates.join(", ")})`}
                    </span>
                    <span className="tabular-nums">
                      {formatKES(driver.truck)}
                    </span>
                  </li>
                )}
                {driver.vanDay && (
                  <li className="flex justify-between gap-2">
                    <span>
                      Van driver, paid once for the day
                      {vanPlates.length > 0 && ` (${vanPlates.join(", ")})`}
                    </span>
                    <span className="tabular-nums">
                      {formatKES(driver.van)}
                    </span>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}