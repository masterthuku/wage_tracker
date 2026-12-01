// app/api/work-periods/[periodId]/report/route.ts
import { auth } from "@clerk/nextjs/server";
import { getCurrentDbUser } from "@/lib/current-user";
import { getWorkPeriodDetail } from "@/lib/queries";
import { buildWorkPeriodReport } from "@/lib/pdf/work-period-report";

function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "work-period"
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ periodId: string }> }
) {
  // Return a proper 401 for API callers instead of redirecting
  const { userId } = await auth();
  if (!userId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { periodId } = await params;
  const user = await getCurrentDbUser();

  // Filtered by user id: someone else's period comes back as null
  const period = await getWorkPeriodDetail(user.id, periodId);
  if (!period) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const pdf = buildWorkPeriodReport(period, user.name ?? user.email ?? "");

    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${slugify(period.title)}-report.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("PDF generation failed:", error);
    return new Response("Could not generate the report", { status: 500 });
  }
}