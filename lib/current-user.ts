// lib/current-user.ts
import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

/**
 * Returns the database user for the signed-in Clerk user,
 * creating the row on first visit. Cached per request.
 */
export const getCurrentDbUser = cache(async () => {
  const { userId: clerkId } = await auth();

  if (!clerkId) {
    redirect("/sign-in");
  }

  // Fast path: user already exists
  const existing = await prisma.user.findUnique({ where: { clerkId } });
  if (existing) return existing;

  // First visit: pull profile details from Clerk and create the row.
  // upsert avoids a race if two requests arrive at the same time.
  const clerkUser = await currentUser();

  return prisma.user.upsert({
    where: { clerkId },
    update: {},
    create: {
      clerkId,
      email: clerkUser?.emailAddresses[0]?.emailAddress ?? null,
      name:
        [clerkUser?.firstName, clerkUser?.lastName]
          .filter(Boolean)
          .join(" ") || null,
    },
  });
});