import { NextResponse } from "next/server";
import { requireApprovedSession } from "@/lib/auth-guard";
import { computeWeekSummary } from "@/lib/calculations";
import { exportFullBackup } from "@/lib/repository";

export const dynamic = "force-dynamic";

function csvEscape(val: string | number): string {
  const s = String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: Request) {
  const guard = await requireApprovedSession();
  if (!guard.ok) return guard.response;

  try {
    const url = new URL(req.url);
    const format = url.searchParams.get("format") ?? "json";
    const backup = await exportFullBackup();
    const stamp = new Date().toISOString().slice(0, 10);

    if (format === "csv") {
      const headers = [
        "Week Label",
        "Start Date",
        "End Date",
        "Status",
        "Fixed Cost (INR)",
        "Variable Cost (INR)",
        "Total Cost (INR)",
        "Online Revenue (INR)",
        "Cash Revenue (INR)",
        "Total Revenue (INR)",
        "Profit/Loss (INR)",
        "Full Items Sold",
        "Half Items Sold",
        "Itemized Sales (INR)",
        "Variance (INR)",
      ];

      const rows = backup.weeks.map((week) => {
        const s = computeWeekSummary(week, backup.settings.variableCategories);
        return [
          week.label,
          week.weekStartDate,
          week.weekEndDate,
          week.status,
          s.totalFixedCost,
          s.totalVariableCost,
          s.totalCost,
          s.totalOnlineRevenue,
          s.totalCashRevenue,
          s.totalRevenue,
          s.profitLoss,
          s.totalFullItems,
          s.totalHalfItems,
          s.totalItemizedRevenue,
          s.reconciliationGap,
        ]
          .map(csvEscape)
          .join(",");
      });

      const csv = [headers.join(","), ...rows].join("\n");
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="manoj-chinese-corner-weekly-report-${stamp}.csv"`,
        },
      });
    }

    return new NextResponse(JSON.stringify(backup, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="manoj-chinese-corner-backup-${stamp}.json"`,
      },
    });
  } catch (error) {
    console.error("GET /api/export error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Export failed." },
      { status: 500 }
    );
  }
}
