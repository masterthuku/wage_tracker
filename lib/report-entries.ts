// lib/report-entries.ts
import {
  ACTIVITY_LABELS,
  calculateDriverEarnings,
  calculateSiteEarnings,
  isSetupActivity,
  type ActivityType,
  type SiteInput,
} from "./earnings";

const DAY_MS = 86_400_000;

export interface ReportSite extends SiteInput {
  venue: string;
  eventName: string | null;
  activities: { type: ActivityType; vehiclePlate?: string | null }[];
}

export interface ReportWorkday {
  date: Date;
  sites: ReportSite[];
}

export type ReportEntryKind = "setup" | "tasks" | "driving";

export interface ReportEntry {
  kind: ReportEntryKind;
  start: Date;
  end: Date;
  days: number;
  venue: string; // empty for driving
  events: string[];
  lines: string[];
  /** Set when every day of a compiled stay paid the same amount, e.g. 800 */
  dailyRate: number | null;
  amount: number;
}

const normalize = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

function addDistinct(list: string[], value: string | null | undefined) {
  const v = value?.trim();
  if (v && !list.some((x) => normalize(x) === normalize(v))) list.push(v);
}

interface SetupDay {
  time: number;
  amount: number;
  types: ActivityType[];
  events: string[];
}

export function buildReportEntries(workdays: ReportWorkday[]): ReportEntry[] {
  const entries: ReportEntry[] = [];

  // ---------- 1. Setup-type work, compiled over consecutive days per venue ----------
  const venues = new Map<string, { name: string; days: Map<number, SetupDay> }>();

  for (const day of workdays) {
    const time = day.date.getTime();

    for (const site of day.sites) {
      const types = site.activities
        .map((a) => a.type)
        .filter((t) => isSetupActivity(t));
      if (types.length === 0) continue;

      const key = normalize(site.venue);
      let venue = venues.get(key);
      if (!venue) {
        venue = { name: site.venue.trim(), days: new Map() };
        venues.set(key, venue);
      }

      const entry: SetupDay = venue.days.get(time) ?? {
        time,
        amount: 0,
        types: [],
        events: [],
      };
      entry.amount += calculateSiteEarnings(site).setup;
      for (const t of types) if (!entry.types.includes(t)) entry.types.push(t);
      addDistinct(entry.events, site.eventName);
      venue.days.set(time, entry);
    }
  }

  for (const venue of venues.values()) {
    const sorted = Array.from(venue.days.values()).sort(
      (a, b) => a.time - b.time
    );

    let run: SetupDay[] = [];
    const flush = () => {
      if (run.length === 0) return;

      const types: ActivityType[] = [];
      const events: string[] = [];
      for (const d of run) {
        for (const t of d.types) if (!types.includes(t)) types.push(t);
        for (const e of d.events) addDistinct(events, e);
      }

      const amounts = run.map((d) => d.amount);
      const uniform = amounts.every((a) => a === amounts[0]);

      entries.push({
        kind: "setup",
        start: new Date(run[0].time),
        end: new Date(run[run.length - 1].time),
        days: run.length,
        venue: venue.name,
        events,
        lines: [`Setup work: ${types.map((t) => ACTIVITY_LABELS[t]).join(", ")}`],
        dailyRate: uniform ? amounts[0] : null,
        amount: amounts.reduce((sum, a) => sum + a, 0),
      });
      run = [];
    };

    for (const d of sorted) {
      // A gap of more than one calendar day starts a new stay
      if (run.length > 0 && d.time - run[run.length - 1].time !== DAY_MS) {
        flush();
      }
      run.push(d);
    }
    flush();
  }

  // ---------- 2. Loading and picking & dropping: listed per day, never compiled ----------
  for (const day of workdays) {
    for (const site of day.sites) {
      const e = calculateSiteEarnings(site);
      if (e.loadingCount === 0 && e.pickingDroppingCount === 0) continue;

      const lines: string[] = [];
      if (e.loadingCount > 0) lines.push(`Loading x${e.loadingCount}`);
      if (e.pickingDroppingCount > 0)
        lines.push(`Picking & dropping x${e.pickingDroppingCount}`);

      const events: string[] = [];
      addDistinct(events, site.eventName);

      entries.push({
        kind: "tasks",
        start: day.date,
        end: day.date,
        days: 1,
        venue: site.venue.trim(),
        events,
        lines,
        dailyRate: null,
        amount: e.loading + e.pickingDropping,
      });
    }
  }

  // ---------- 3. Driving: paid once per day, so it belongs to the day ----------
  for (const day of workdays) {
    const driver = calculateDriverEarnings(day);

    const platesFor = (type: ActivityType) => {
      const plates: string[] = [];
      for (const site of day.sites) {
        for (const a of site.activities) {
          if (a.type === type) addDistinct(plates, a.vehiclePlate);
        }
      }
      return plates;
    };

    const push = (label: string, type: ActivityType, amount: number) => {
      const plates = platesFor(type);
      entries.push({
        kind: "driving",
        start: day.date,
        end: day.date,
        days: 1,
        venue: "",
        events: [],
        lines: [
          `${label}, once per day${plates.length ? ` (${plates.join(", ")})` : ""}`,
        ],
        dailyRate: null,
        amount,
      });
    };

    if (driver.truckDay) push("Truck driver", "DRIVER_TRUCK", driver.truck);
    if (driver.vanDay) push("Van driver", "DRIVER_VAN", driver.van);
  }

  // Oldest first; on the same date: setup stays, then tasks, then driving
  const order: Record<ReportEntryKind, number> = {
    setup: 0,
    tasks: 1,
    driving: 2,
  };
  entries.sort(
    (a, b) =>
      a.start.getTime() - b.start.getTime() ||
      order[a.kind] - order[b.kind] ||
      a.venue.localeCompare(b.venue)
  );

  return entries;
}

export const entriesTotal = (entries: ReportEntry[]) =>
  entries.reduce((sum, e) => sum + e.amount, 0);