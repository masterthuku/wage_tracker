// lib/pdf/work-period-report.ts
import { jsPDF } from "jspdf";
import autoTable, { type RowInput } from "jspdf-autotable";
import { formatDate } from "@/lib/dates";
import {
  ACTIVITY_LABELS,
  DEDUCTION_CATEGORY_LABELS,
  calculateDriverEarnings,
  calculatePeriodEarnings,
  calculateSiteEarnings,
  calculateWorkdayEarnings,
  isSetupActivity,
  summarizePeriodFinances,
} from "@/lib/earnings";
import type { getWorkPeriodDetail } from "@/lib/queries";
import { formatPhone } from "../phone";

type Period = NonNullable<Awaited<ReturnType<typeof getWorkPeriodDetail>>>;

const MARGIN = 14;
const DARK: [number, number, number] = [30, 41, 59];
const LIGHT: [number, number, number] = [241, 245, 249];

// Plain "KSh 3,100": avoids the non-breaking space Intl inserts,
// which standard PDF fonts can render badly
const money = (n: number) => `KSh ${n.toLocaleString("en-US")}`;

function lastTableBottom(doc: jsPDF): number {
  return (doc as unknown as { lastAutoTable: { finalY: number } })
    .lastAutoTable.finalY;
}

function sectionHeading(doc: jsPDF, text: string, y: number): number {
  // Start a new page if a heading would end up stranded at the bottom
  if (y > 255) {
    doc.addPage();
    y = 20;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(0);
  doc.text(text, MARGIN, y);
  return y + 3;
}

export function buildWorkPeriodReport(
 period: Period,
  preparedFor: string,
  paymentPhone?: string | null
): ArrayBuffer {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  const earned = calculatePeriodEarnings(period.workdays);
  const summary = summarizePeriodFinances(
    earned,
    period.deductions,
    period.payments
  );
  const status =
    earned === 0
      ? "No earnings yet"
      : summary.isSettled
        ? "Paid"
        : summary.paid > 0
          ? "Partially paid"
          : "Unpaid";

  const generated = new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Nairobi",
  }).format(new Date());

  // ---------- Header ----------
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(0);
  doc.text("Work Report", MARGIN, 20);

  doc.setFontSize(13);
  doc.text(period.title, MARGIN, 28);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(
    `${formatDate(period.startDate)} - ${formatDate(period.endDate)}`,
    MARGIN,
    34
  );
   let headerY = 20;
  if (preparedFor) {
    doc.text(`Prepared for: ${preparedFor}`, pageWidth - MARGIN, headerY, {
      align: "right",
    });
    headerY += 6;
  }
  if (paymentPhone) {
    doc.text(
      `Payment number: ${formatPhone(paymentPhone)}`,
      pageWidth - MARGIN,
      headerY,
      { align: "right" }
    );
    headerY += 6;
  }
  doc.text(`Generated: ${generated}`, pageWidth - MARGIN, headerY, {
    align: "right",
  });

  // ---------- Summary ----------
  autoTable(doc, {
    startY: 40,
    margin: { left: MARGIN, right: MARGIN },
    theme: "grid",
    head: [
      ["Gross earned", "Deductions", "Net payable", "Paid", "Outstanding", "Status"],
    ],
    body: [
      [
        money(earned),
        summary.deductions > 0 ? `- ${money(summary.deductions)}` : money(0),
        money(summary.net),
        money(summary.paid),
        money(summary.outstanding),
        status,
      ],
    ],
    styles: { halign: "center", fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: DARK, fontSize: 8.5 },
    bodyStyles: { fontStyle: "bold" },
  });

  // ---------- Earnings breakdown ----------
  let y = sectionHeading(doc, "Earnings breakdown", lastTableBottom(doc) + 12);

  const days = [...period.workdays].sort(
    (a, b) => a.date.getTime() - b.date.getTime()
  );

  if (days.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text("No workdays recorded in this period.", MARGIN, y + 6);
    y += 12;
  } else {
    const body: RowInput[] = [];

    for (const day of days) {
      day.sites.forEach((site, index) => {
        const e = calculateSiteEarnings(site);
        const setupNames = site.activities
          .filter((a) => isSetupActivity(a.type))
          .map((a) => ACTIVITY_LABELS[a.type]);

        body.push([
          index === 0 ? formatDate(day.date) : "",
          site.eventName ? `${site.venue}\n${site.eventName}` : site.venue,
          e.setupEarned ? `${money(e.setup)}\n${setupNames.join(", ")}` : "-",
          e.loadingCount ? `${e.loadingCount} (${money(e.loading)})` : "-",
          e.pickingDroppingCount
            ? `${e.pickingDroppingCount} (${money(e.pickingDropping)})`
            : "-",
          money(e.total),
        ]);
      });

      // Driver pay is once per day, so it gets its own row
      const driver = calculateDriverEarnings(day);
      if (driver.total > 0) {
        const platesFor = (type: string) =>
          Array.from(
            new Set(
              day.sites.flatMap((s) =>
                s.activities
                  .filter((a) => a.type === type && a.vehiclePlate)
                  .map((a) => a.vehiclePlate as string)
              )
            )
          );
        const lines: string[] = [];
        if (driver.truckDay) {
          const plates = platesFor("DRIVER_TRUCK");
          lines.push(
            `Truck driver${plates.length ? ` (${plates.join(", ")})` : ""}: ${money(driver.truck)}`
          );
        }
        if (driver.vanDay) {
          const plates = platesFor("DRIVER_VAN");
          lines.push(
            `Van driver${plates.length ? ` (${plates.join(", ")})` : ""}: ${money(driver.van)}`
          );
        }

        body.push([
          {
            content: `Driving (paid once per day)\n${lines.join("\n")}`,
            colSpan: 5,
          },
          money(driver.total),
        ]);
      }

      body.push([
        {
          content: "Day total",
          colSpan: 5,
          styles: { halign: "right", fontStyle: "bold", fillColor: LIGHT },
        },
        {
          content: money(calculateWorkdayEarnings(day)),
          styles: { fontStyle: "bold", fillColor: LIGHT },
        },
      ]);
    }

    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN },
      theme: "grid",
      head: [
        ["Date", "Venue / Event", "Setup", "Loading", "Pick & Drop", "Total"],
      ],
      body,
      foot: [
        [
          {
            content: "Period total",
            colSpan: 5,
            styles: { halign: "right" },
          },
          money(earned),
        ],
      ],
      showFoot: "lastPage",
      styles: { fontSize: 8.5, cellPadding: 2, valign: "middle" },
      headStyles: { fillColor: DARK },
      footStyles: { fillColor: DARK, fontStyle: "bold" },
      columnStyles: {
        0: { cellWidth: 24 },
        1: { cellWidth: 42 },
        2: { cellWidth: 36 },
        3: { cellWidth: 28 },
        4: { cellWidth: 28 },
        5: { cellWidth: 24, halign: "right" },
      },
    });
    y = lastTableBottom(doc);
  }

  // ---------- Deductions ----------
  if (period.deductions.length > 0) {
    y = sectionHeading(doc, "Deductions", y + 12);

    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN },
      theme: "grid",
      head: [["Item", "Type", "Notes", "Amount"]],
      body: period.deductions.map((d) => [
        d.item.title,
        DEDUCTION_CATEGORY_LABELS[d.item.category],
        d.notes ?? "-",
        money(d.amount),
      ]),
      foot: [
        [
          {
            content: "Total deductions",
            colSpan: 3,
            styles: { halign: "right" },
          },
          money(summary.deductions),
        ],
      ],
      showFoot: "lastPage",
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: DARK },
      footStyles: { fillColor: DARK, fontStyle: "bold" },
      columnStyles: { 3: { halign: "right" } },
    });
    y = lastTableBottom(doc);
  }

  // ---------- Payments ----------
  y = sectionHeading(doc, "Payments", y + 12);

  if (period.payments.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text("No payments recorded yet.", MARGIN, y + 6);
  } else {
    const payments = [...period.payments].sort(
      (a, b) => a.paidAt.getTime() - b.paidAt.getTime()
    );

    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN },
      theme: "grid",
      head: [["Date", "Method", "Reference", "Amount"]],
      body: payments.map((p) => [
        formatDate(p.paidAt),
        p.method ?? "-",
        p.reference ?? "-",
        money(p.amount),
      ]),
      foot: [
        [
          { content: "Total paid", colSpan: 3, styles: { halign: "right" } },
          money(summary.paid),
        ],
        [
          { content: "Outstanding", colSpan: 3, styles: { halign: "right" } },
          money(summary.outstanding),
        ],
      ],
      showFoot: "lastPage",
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: DARK },
      footStyles: { fillColor: DARK, fontStyle: "bold" },
      columnStyles: { 3: { halign: "right" } },
    });
  }

  // ---------- Footer on every page ----------
  const pageCount = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(140);
    doc.text(`${period.title} - Work Report`, MARGIN, pageHeight - 8);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - MARGIN, pageHeight - 8, {
      align: "right",
    });
  }

  return doc.output("arraybuffer");
}