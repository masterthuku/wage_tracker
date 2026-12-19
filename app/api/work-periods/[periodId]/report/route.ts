// app/api/work-periods/[periodId]/report/route.ts
import { auth } from "@clerk/nextjs/server";
import { getCurrentDbUser } from "@/lib/current-user";
import { getWorkPeriodDetail } from "@/lib/queries";
import { buildWorkPeriodReport } from "@/lib/pdf/work-period-report";
import { reportFileName } from "@/lib/filename";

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

  // Name used on the report and in the file name
  const displayName = user.name?.trim() || user.email?.split("@")[0] || "";

  try {
    const pdf = buildWorkPeriodReport(period, displayName, user.phone);

    return new Response(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${reportFileName(displayName, period.title)}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("PDF generation failed:", error);
    return new Response("Could not generate the report", { status: 500 });
  }
}