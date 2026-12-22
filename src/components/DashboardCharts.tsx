"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ComputedWeekSummary, WeekRecord } from "@/lib/types";
import { formatINR } from "@/lib/utils";

interface DashboardChartsProps {
  week: WeekRecord;
  summary: ComputedWeekSummary;
}

interface DailyChartDatum {
  day: string;
  Online: number;
  Cash: number;
  Total: number;
}

function RevenueTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ payload: DailyChartDatum }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
      <p className="mb-1.5 font-semibold text-slate-900">{label}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2 w-2 rounded-full bg-sky-600" />
            Online
          </span>
          <span className="tabular-nums font-medium text-slate-800">
            {formatINR(row.Online)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Cash
          </span>
          <span className="tabular-nums font-medium text-slate-800">
            {formatINR(row.Cash)}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-5 border-t border-slate-200 pt-1.5">
          <span className="font-bold text-slate-900">Day Total</span>
          <span className="tabular-nums font-bold text-slate-900">
            {formatINR(row.Total)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function DashboardCharts({ week, summary }: DashboardChartsProps) {
  const dailyData: DailyChartDatum[] = week.dailyEntries.map((d) => {
    const [y, m, day] = d.date.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, day));
    const label = dt.toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    return {
      day: label,
      Online: d.onlineRevenue,
      Cash: d.cashRevenue,
      Total: d.totalRevenue,
    };
  });

  const costData = [
    ...summary.variableByCategory
      .filter((c) => c.amount > 0)
      .map((c) => ({ name: c.name, amount: c.amount, type: "Variable" })),
    ...week.fixedCosts
      .filter((f) => f.amount > 0)
      .map((f) => ({ name: f.name, amount: f.amount, type: "Fixed" })),
  ]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 8);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Daily Revenue Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Daily Revenue Breakdown
            </h3>
            <p className="text-xs text-slate-500">
              Online + Cash with daily total (Sun – Sat)
            </p>
          </div>
          <span className="tabular-nums rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">
            {formatINR(summary.totalRevenue)}
          </span>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyData} margin={{ top: 22, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="day"
                tick={{ fill: "#64748b", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#64748b", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)}
              />
              <Tooltip content={<RevenueTooltip />} cursor={{ fill: "#f1f5f9" }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Online" stackId="a" fill="#0284c7" radius={[0, 0, 4, 4]} />
              <Bar dataKey="Cash" stackId="a" fill="#10b981" radius={[6, 6, 0, 0]}>
                <LabelList
                  dataKey="Total"
                  position="top"
                  formatter={(v: number) =>
                    v > 0 ? formatINR(v) : ""
                  }
                  style={{ fill: "#0f172a", fontSize: 10, fontWeight: 700 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Expense Breakdown Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Top Expense Categories
            </h3>
            <p className="text-xs text-slate-500">
              Variable (amber) &amp; Fixed (slate-emerald)
            </p>
          </div>
          <span className="tabular-nums rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            {formatINR(summary.totalCost)}
          </span>
        </div>
        {costData.length === 0 ? (
          <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
            No expenses logged for this week yet.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={costData}
                layout="vertical"
                margin={{ top: 4, right: 18, left: 16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={98}
                  tick={{ fill: "#334155", fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: number, _name, item) => [
                    `${formatINR(value)} (${item.payload.type})`,
                    "Cost",
                  ]}
                  contentStyle={{
                    borderRadius: 12,
                    borderColor: "#e2e8f0",
                    boxShadow: "0 10px 25px -5px rgba(15,23,42,0.08)",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="amount" radius={[0, 6, 6, 0]} barSize={18}>
                  {costData.map((entry) => (
                    <Cell
                      key={`${entry.type}-${entry.name}`}
                      fill={entry.type === "Fixed" ? "#0f766e" : "#f59e0b"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
