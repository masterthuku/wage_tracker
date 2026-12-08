// lib/site-schema.ts
import { z } from "zod";
import { SETUP_ACTIVITY_TYPES, type ActivityType } from "@/lib/earnings";

export const siteFieldsSchema = z.object({
  venue: z.string().trim().min(1, "Venue is required").max(100),
  eventName: z.string().trim().max(100).optional().default(""),
  loadingCount: z.number().int().min(0).max(50),
  pickingDroppingCount: z.number().int().min(0).max(50),
  setupActivities: z.array(z.enum(SETUP_ACTIVITY_TYPES)),
});

type Counts = {
  loadingCount: number;
  pickingDroppingCount: number;
  setupActivities: unknown[];
};

export const hasAnyActivity = (s: Counts) =>
  s.loadingCount + s.pickingDroppingCount + s.setupActivities.length > 0;

export const NO_ACTIVITY = {
  message: "Add at least one activity",
  path: ["activities"],
};

export const siteSchema = siteFieldsSchema.refine(hasAnyActivity, NO_ACTIVITY);

export function buildActivityTypes(
  s: Counts & { setupActivities: (typeof SETUP_ACTIVITY_TYPES)[number][] }
): ActivityType[] {
  return [
    ...Array<ActivityType>(s.loadingCount).fill("LOADING"),
    ...Array<ActivityType>(s.pickingDroppingCount).fill("PICKING_AND_DROPPING"),
    ...s.setupActivities,
  ];
}