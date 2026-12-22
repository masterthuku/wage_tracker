// lib/pdf/work-period-report.ts
import { jsPDF } from "jspdf";
import autoTable, { type RowInput } from "jspdf-autotable";
import { formatDate } from "@/lib/dates";
import { formatPhone } from "@/lib/phone";
import {
  DEDUCTION_CATEGORY_LABELS,
  calculatePeriodEarnings,
  summarizePeriodFinances,
} from "@/lib/earnings";
import { buildReportEntries } from "@/lib/report-entries";
import type { getWorkPeriodDetail } from "@/lib/queries";

type Period = NonNullable<Awaited<ReturnType<typeof getWorkPeriodDetail>>>;

const MARGIN = 14;
const DARK: [number, number, number] = [30, 41, 59];

// Plain "KSh 3,100": avoids the non-breaking space Intl inserts,
// which standard PDF fonts can render badly
const money = (n: number) => `KSh ${n.toLocaleString("en-US")}`;

/** "5 Dec 2026", "5 - 8 Dec 2026", "28 Nov - 2 Dec 2026" */
function dateRange(start: Date, end: Date): string {
  if (start.getTime() === end.getTime()) return formatDate(start);

  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const sameMonth = sameYear && start.getUTCMonth() === end.getUTCMonth();

  if (sameMonth) return `${start.getUTCDate()} - ${formatDate(end)}`;
  if (sameYear) {
    const dayMonth = new Intl.DateTimeFormat("en-KE", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(start);
    return `${dayMonth} - ${formatDate(end)}`;
  }
  return `${formatDate(start)} - ${formatDate(end)}`;
}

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

  const entries = buildReportEntries(period.workdays);

  if (entries.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text("No workdays recorded in this period.", MARGIN, y + 6);
    y += 12;
  } else {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(
      "Consecutive days of setup work at the same venue are combined into one line. Loading, picking & dropping and driving are listed separately.",
      MARGIN,
      y + 4,
      { maxWidth: pageWidth - MARGIN * 2 }
    );

    const body: RowInput[] = entries.map((e) => {
      const venueCell = e.venue
        ? e.events.length > 0
          ? `${e.venue}\n${e.events.join(", ")}`
          : e.venue
        : "-";

      const lines = [...e.lines];
      if (e.kind === "setup" && e.days > 1 && e.dailyRate !== null) {
        lines.push(`${e.days} days x ${money(e.dailyRate)}`);
      }

      return [
        dateRange(e.start, e.end),
        venueCell,
        lines.join("\n"),
        {
          content: String(e.days),
          styles: e.kind === "setup" ? { fontStyle: "bold" } : {},
        },
        money(e.amount),
      ];
    });

    autoTable(doc, {
      startY: y + 11,
      margin: { left: MARGIN, right: MARGIN },
      theme: "grid",
      head: [["Date(s)", "Venue / Event", "Work", "Days", "Amount"]],
      body,
      foot: [
        [
          { content: "Period total", colSpan: 4, styles: { halign: "right" } },
          money(earned),
        ],
      ],
      showFoot: "lastPage",
      styles: { fontSize: 8.5, cellPadding: 2, valign: "middle" },
      headStyles: { fillColor: DARK },
      footStyles: { fillColor: DARK, fontStyle: "bold" },
      columnStyles: {
        0: { cellWidth: 30 },
        1: { cellWidth: 46 },
        2: { cellWidth: 60 },
        3: { cellWidth: 14, halign: "center" },
        4: { cellWidth: 32, halign: "right" },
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