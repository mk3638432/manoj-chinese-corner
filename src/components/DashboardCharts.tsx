"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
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

export function PrimaryCharts({ week, summary }: DashboardChartsProps) {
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
      {/* 1. Daily Revenue Chart */}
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
                  formatter={(v: number) => (v > 0 ? formatINR(v) : "")}
                  style={{ fill: "#0f172a", fontSize: 10, fontWeight: 700 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Top Expense Categories */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Top Expense Categories
            </h3>
            <p className="text-xs text-slate-500">
              Variable (amber) &amp; Fixed (teal)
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
                margin={{ top: 4, right: 20, left: 16, bottom: 0 }}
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

export function SecondaryCharts({ summary }: { summary: ComputedWeekSummary }) {
  const paymentData = [
    { name: "Online / UPI", value: summary.totalOnlineRevenue, color: "#0284c7" },
    { name: "Cash", value: summary.totalCashRevenue, color: "#10b981" },
  ].filter((d) => d.value > 0);

  const onlinePct =
    summary.totalRevenue > 0
      ? Math.round((summary.totalOnlineRevenue / summary.totalRevenue) * 100)
      : 0;
  const cashPct = summary.totalRevenue > 0 ? 100 - onlinePct : 0;

  const itemChartData = summary.itemTotals
    .map((it) => ({
      code: it.code,
      name: it.name,
      Full: it.fullRevenue,
      Half: it.halfRevenue,
      Total: it.totalRevenue,
    }))
    .sort((a, b) => b.Total - a.Total);

  const hasItemSales = itemChartData.some((i) => i.Total > 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* 3. Payment Method Split Donut (Online vs Cash) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Payment Split (Online vs Cash)
            </h3>
            <p className="text-xs text-slate-500">Share of weekly revenue</p>
          </div>
        </div>
        {paymentData.length === 0 ? (
          <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
            No revenue logged for this week yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="relative h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={4}
                    strokeWidth={0}
                  >
                    {paymentData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => formatINR(value)}
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: "#e2e8f0",
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Total
                </span>
                <span className="tabular-nums text-base font-bold text-slate-900">
                  {formatINR(summary.totalRevenue)}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="rounded-xl border border-sky-100 bg-sky-50/70 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-sky-900">
                    <span className="h-2.5 w-2.5 rounded-full bg-sky-600" />
                    Online / UPI
                  </span>
                  <span className="tabular-nums font-bold text-sky-700">
                    {onlinePct}%
                  </span>
                </div>
                <p className="tabular-nums mt-1 text-lg font-bold text-slate-900">
                  {formatINR(summary.totalOnlineRevenue)}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-emerald-900">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    Cash
                  </span>
                  <span className="tabular-nums font-bold text-emerald-700">
                    {cashPct}%
                  </span>
                </div>
                <p className="tabular-nums mt-1 text-lg font-bold text-slate-900">
                  {formatINR(summary.totalCashRevenue)}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Menu Item Sales Revenue Chart (Full vs Half) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Menu Item Revenue (Full vs Half)
            </h3>
            <p className="text-xs text-slate-500">Top-performing items this week</p>
          </div>
          <span className="tabular-nums rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            {formatINR(summary.totalItemizedRevenue)}
          </span>
        </div>
        {!hasItemSales ? (
          <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
            Log item counts to see dish-by-dish revenue.
          </div>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={itemChartData}
                margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="code"
                  tick={{ fill: "#334155", fontSize: 11, fontWeight: 600 }}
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
                  formatter={(value: number, name: string) => [
                    formatINR(value),
                    `${name} plates`,
                  ]}
                  labelFormatter={(label) => {
                    const hit = itemChartData.find((i) => i.code === label);
                    return hit ? `${hit.name} (${hit.code})` : label;
                  }}
                  contentStyle={{
                    borderRadius: 12,
                    borderColor: "#e2e8f0",
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Full" stackId="a" fill="#0284c7" radius={[0, 0, 4, 4]} />
                <Bar dataKey="Half" stackId="a" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

export function WeekComparisonChart({
  currentLabel,
  prevLabel,
  currentSummary,
  prevSummary,
}: {
  currentLabel: string;
  prevLabel: string;
  currentSummary: ComputedWeekSummary;
  prevSummary: ComputedWeekSummary;
}) {
  const data = [
    {
      metric: "Revenue",
      [prevLabel]: prevSummary.totalRevenue,
      [currentLabel]: currentSummary.totalRevenue,
    },
    {
      metric: "Variable",
      [prevLabel]: prevSummary.totalVariableCost,
      [currentLabel]: currentSummary.totalVariableCost,
    },
    {
      metric: "Fixed",
      [prevLabel]: prevSummary.totalFixedCost,
      [currentLabel]: currentSummary.totalFixedCost,
    },
    {
      metric: "Total Cost",
      [prevLabel]: prevSummary.totalCost,
      [currentLabel]: currentSummary.totalCost,
    },
  ];

  return (
    <div className="mt-4 h-56 w-full rounded-xl border border-slate-100 bg-slate-50/50 p-3">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="metric"
            tick={{ fill: "#334155", fontSize: 11, fontWeight: 600 }}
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
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey={prevLabel} fill="#94a3b8" radius={[6, 6, 0, 0]} />
          <Bar dataKey={currentLabel} fill="#059669" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
