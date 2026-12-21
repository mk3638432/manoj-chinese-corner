"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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

export function DashboardCharts({ week, summary }: DashboardChartsProps) {
  const dailyData = week.dailyEntries.map((d) => {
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
            <p className="text-xs text-slate-500">Online vs Cash (Sun – Sat)</p>
          </div>
          <span className="tabular-nums rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">
            {formatINR(summary.totalRevenue)}
          </span>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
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
              <Tooltip
                formatter={(value: number) => formatINR(value)}
                contentStyle={{
                  borderRadius: 12,
                  borderColor: "#e2e8f0",
                  boxShadow: "0 10px 25px -5px rgba(15,23,42,0.08)",
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Online" stackId="a" fill="#0284c7" radius={[0, 0, 4, 4]} />
              <Bar dataKey="Cash" stackId="a" fill="#10b981" radius={[6, 6, 0, 0]} />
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
