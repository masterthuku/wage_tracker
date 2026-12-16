// lib/site-schema.ts
import { z } from "zod";
import { SETUP_ACTIVITY_TYPES, type ActivityType } from "@/lib/earnings";

export const VEHICLE_TYPES = ["TRUCK", "VAN"] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];

/** "kda  123a" -> "KDA 123A" */
export function normalizePlate(value: string) {
  return value.toUpperCase().replace(/[\s-]+/g, " ").trim();
}

const tripSchema = z.object({
  vehicle: z.enum(VEHICLE_TYPES),
  plate: z
    .string()
    .trim()
    .max(15, "Plate is too long")
    .regex(/^[A-Za-z0-9 -]*$/, "Use letters and numbers only")
    .transform(normalizePlate),
});

export const siteFieldsSchema = z.object({
  venue: z.string().trim().min(1, "Venue is required").max(100),
  eventName: z.string().trim().max(100).optional().default(""),
  loadingCount: z.number().int().min(0).max(50),
  pickingDroppingCount: z.number().int().min(0).max(50),
  setupActivities: z.array(z.enum(SETUP_ACTIVITY_TYPES)),
  trips: z.array(tripSchema).max(10).default([]),
});

type SiteFields = z.output<typeof siteFieldsSchema>;

export const hasAnyActivity = (s: {
  loadingCount: number;
  pickingDroppingCount: number;
  setupActivities: unknown[];
  trips: unknown[];
}) =>
  s.loadingCount +
    s.pickingDroppingCount +
    s.setupActivities.length +
    s.trips.length >
  0;

export const NO_ACTIVITY = {
  message: "Add at least one activity",
  path: ["activities"],
};

export const siteSchema = siteFieldsSchema.refine(hasAnyActivity, NO_ACTIVITY);

export interface ActivityEntryInput {
  type: ActivityType;
  vehiclePlate?: string | null;
}

/** The WorkEntry rows to store for a site, including vehicles and plates. */
export function buildActivityEntries(
  s: Pick<
    SiteFields,
    "loadingCount" | "pickingDroppingCount" | "setupActivities" | "trips"
  >
): ActivityEntryInput[] {
  const entries: ActivityEntryInput[] = [];

  for (let i = 0; i < s.loadingCount; i++) entries.push({ type: "LOADING" });
  for (let i = 0; i < s.pickingDroppingCount; i++)
    entries.push({ type: "PICKING_AND_DROPPING" });
  for (const type of s.setupActivities) entries.push({ type });
  for (const trip of s.trips) {
    entries.push({
      type: trip.vehicle === "TRUCK" ? "DRIVER_TRUCK" : "DRIVER_VAN",
      vehiclePlate: trip.plate || null,
    });
  }

  return entries;
}