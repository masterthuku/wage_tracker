// app/dashboard/settings/actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentDbUser } from "@/lib/current-user";
import { normalizePhone } from "@/lib/phone";

export type ProfileResult =
  | { success: true; phone: string | null }
  | { success: false; error: string; fieldErrors?: Record<string, string> };

const profileSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(60, "Keep it under 60 characters"),
  phone: z.string().trim().max(25, "That number is too long").default(""),
});

export async function updateProfile(input: unknown): Promise<ProfileResult> {
  const user = await getCurrentDbUser();

  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors,
    };
  }

  const { name, phone } = parsed.data;

  // An empty box clears the number
  let normalized: string | null = null;
  if (phone) {
    normalized = normalizePhone(phone);
    if (!normalized) {
      return {
        success: false,
        error: "That phone number does not look right.",
        fieldErrors: {
          phone: "Enter a valid number, for example 0712 345 678",
        },
      };
    }
  }

  try {
    // Always your own row: the id comes from the signed-in session
    await prisma.user.update({
      where: { id: user.id },
      data: { name, phone: normalized },
    });
  } catch (error) {
    console.error("updateProfile failed:", error);
    return { success: false, error: "Could not save your details. Try again." };
  }

  revalidatePath("/dashboard", "layout");
  return { success: true, phone: normalized };
}