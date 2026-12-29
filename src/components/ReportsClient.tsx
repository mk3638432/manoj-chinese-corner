"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowUpRight, Download, FileJson } from "lucide-react";
import { computeWeekSummary } from "@/lib/calculations";
import { MonthlyReportView } from "./MonthlyReportView";
import type { AppSettings, WeekRecord } from "@/lib/types";
import { cn, formatINR } from "@/lib/utils";

interface ReportsClientProps {
  settings: AppSettings;
  weeks: WeekRecord[];
}

export function ReportsClient({ settings, weeks }: ReportsClientProps) {
  const [viewMode, setViewMode] = useState<"weekly" | "monthly">("weekly");
  const chronological = [...weeks].sort((a, b) =>
    a.weekStartDate.localeCompare(b.weekStartDate)
  );

  const weekRows = chronological.map((week) => ({
    week,
    summary: computeWeekSummary(week, settings.variableCategories),
  }));

  const totals = weekRows.reduce(
    (acc, r) => ({
      fixed: acc.fixed + r.summary.totalFixedCost,
      variable: acc.variable + r.summary.totalVariableCost,
      cost: acc.cost + r.summary.totalCost,
      revenue: acc.revenue + r.summary.totalRevenue,
      online: acc.online + r.summary.totalOnlineRevenue,
      cash: acc.cash + r.summary.totalCashRevenue,
      profit: acc.profit + r.summary.profitLoss,
    }),
    { fixed: 0, variable: 0, cost: 0, revenue: 0, online: 0, cash: 0, profit: 0 }
  );

  const chartData = weekRows.map(({ week, summary }) => ({
    label: week.label,
    Revenue: summary.totalRevenue,
    "Total Cost": summary.totalCost,
    "Profit/Loss": summary.profitLoss,
    Fixed: summary.totalFixedCost,
    Variable: summary.totalVariableCost,
  }));

  // Aggregate item totals across all weeks
  const itemAgg = new Map<
    string,
    { code: string; name: string; fullQty: number; halfQty: number; revenue: number }
  >();
  for (const { summary } of weekRows) {
    for (const item of summary.itemTotals) {
      const existing = itemAgg.get(item.code);
      if (existing) {
        existing.fullQty += item.fullQty;
        existing.halfQty += item.halfQty;
        existing.revenue += item.totalRevenue;
      } else {
        itemAgg.set(item.code, {
          code: item.code,
          name: item.name,
          fullQty: item.fullQty,
          halfQty: item.halfQty,
          revenue: item.totalRevenue,
        });
      }
    }
  }
  const topItems = Array.from(itemAgg.values()).sort((a, b) => b.revenue - a.revenue);

  const avgMargin = totals.revenue > 0 ? (totals.profit / totals.revenue) * 100 : 0;
  const foodCostPct = totals.revenue > 0 ? (totals.variable / totals.revenue) * 100 : 0;
  const onlineShare = totals.revenue > 0 ? (totals.online / totals.revenue) * 100 : 0;
  const weeksCount = Math.max(1, weekRows.length);
  const activeWeeksWithData = weekRows.filter((r) => r.summary.totalRevenue > 0 || r.summary.totalVariableCost > 0);
  const avgDivisor = Math.max(1, activeWeeksWithData.length);
  const avgFixedPerWeek = totals.fixed / weeksCount;
  const avgVarPerWeek = activeWeeksWithData.reduce((s, r) => s + r.summary.totalVariableCost, 0) / avgDivisor;
  const avgCostPerWeek = activeWeeksWithData.reduce((s, r) => s + r.summary.totalCost, 0) / avgDivisor;
  const avgOnlinePerWeek = activeWeeksWithData.reduce((s, r) => s + r.summary.totalOnlineRevenue, 0) / avgDivisor;
  const avgCashPerWeek = activeWeeksWithData.reduce((s, r) => s + r.summary.totalCashRevenue, 0) / avgDivisor;
  const avgRevPerWeek = activeWeeksWithData.reduce((s, r) => s + r.summary.totalRevenue, 0) / avgDivisor;
  const avgProfitPerWeek = activeWeeksWithData.reduce((s, r) => s + r.summary.profitLoss, 0) / avgDivisor;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {viewMode === "weekly" ? "Weekly Reports & Comparisons" : "Monthly Profit Report"}
          </h1>
          <p className="text-sm text-slate-500">
            {viewMode === "weekly"
              ? `Compare revenue, costs, food cost %, and profit across ${weeks.length} ${weeks.length === 1 ? "week" : "weeks"}.`
              : "Exact calendar-month profit (28/30/31 days) with zero double-counting of monthly bills."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => setViewMode("weekly")}
              className={cn(
                "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "weekly"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setViewMode("monthly")}
              className={cn(
                "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "monthly"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              Monthly (Exact)
            </button>
          </div>
          <a
            href="/api/export?format=csv"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
          <a
            href="/api/export?format=json"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <FileJson className="h-3.5 w-3.5" /> Full JSON Backup
          </a>
        </div>
      </div>

      {viewMode === "monthly" ? (
        <MonthlyReportView settings={settings} weeks={weeks} />
      ) : (
      <>
      {/* Aggregate KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Revenue
          </p>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
            {formatINR(totals.revenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Online share: {onlineShare.toFixed(0)}%
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Expenses
          </p>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
            {formatINR(totals.cost)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Fixed {formatINR(totals.fixed)} · Var {formatINR(totals.variable)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Food / Variable Cost %
          </p>
          <p className="tabular-nums mt-2 text-2xl font-bold text-amber-700">
            {foodCostPct.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500">Variable ÷ Revenue</p>
        </div>
        <div
          className={cn(
            "rounded-2xl border p-4 shadow-xs",
            totals.profit >= 0
              ? "border-emerald-200 bg-emerald-50/70"
              : "border-rose-200 bg-rose-50/70"
          )}
        >
          <p
            className={cn(
              "text-xs font-semibold uppercase tracking-wide",
              totals.profit >= 0 ? "text-emerald-700" : "text-rose-700"
            )}
          >
            Cumulative Profit/Loss
          </p>
          <p
            className={cn(
              "tabular-nums mt-2 text-2xl font-bold",
              totals.profit >= 0 ? "text-emerald-800" : "text-rose-700"
            )}
          >
            {formatINR(totals.profit, { accountingNegative: true })}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Net margin: {avgMargin.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">
            Revenue vs Total Cost by Week
          </h3>
          <p className="mb-4 text-xs text-slate-500">
            Side-by-side weekly performance comparison
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 11 }} />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)}
                />
                <Tooltip formatter={(value: number) => formatINR(value)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Revenue" fill="#0284c7" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Total Cost" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">Profit / Loss Trend</h3>
          <p className="mb-4 text-xs text-slate-500">
            Track weekly profitability as more weeks are recorded
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 11 }} />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip formatter={(value: number) => formatINR(value, { accountingNegative: true })} />
                <Line
                  type="monotone"
                  dataKey="Profit/Loss"
                  stroke="#059669"
                  strokeWidth={3}
                  dot={{ r: 5, fill: "#059669" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">
            Expense Mix by Week (Fixed vs Variable)
          </h3>
          <p className="mb-4 text-xs text-slate-500">
            Steady fixed overheads vs fluctuating weekly purchases
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 11 }} />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)}
                />
                <Tooltip formatter={(value: number) => formatINR(value)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Fixed" stackId="cost" fill="#0f766e" radius={[0, 0, 4, 4]} />
                <Bar dataKey="Variable" stackId="cost" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-1 text-sm font-semibold text-slate-900">
            Top Selling Menu Items (All Weeks)
          </h3>
          <p className="mb-4 text-xs text-slate-500">
            Total itemized revenue ranking across all weeks
          </p>
          {topItems.every((t) => t.revenue === 0) ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
              No itemized sales logged yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topItems.filter((t) => t.revenue > 0)}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)}
                  />
                  <YAxis
                    type="category"
                    dataKey="code"
                    width={42}
                    tick={{ fill: "#334155", fontSize: 11, fontWeight: 700 }}
                  />
                  <Tooltip
                    formatter={(value: number) => [formatINR(value), "Revenue"]}
                    labelFormatter={(code) => {
                      const hit = topItems.find((t) => t.code === code);
                      return hit ? `${hit.name} (${hit.code})` : code;
                    }}
                  />
                  <Bar dataKey="revenue" fill="#0284c7" radius={[0, 6, 6, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Week-by-Week Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Weekly P&amp;L Summary Table
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                <th className="px-4 py-3">Week</th>
                <th className="px-4 py-3 text-right">Fixed Cost</th>
                <th className="px-4 py-3 text-right">Variable Cost</th>
                <th className="px-4 py-3 text-right">Total Cost</th>
                <th className="px-4 py-3 text-right">Online</th>
                <th className="px-4 py-3 text-right">Cash</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-4 py-3 text-right">Profit / Loss</th>
                <th className="px-4 py-3 text-right">Open</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...weekRows].reverse().map(({ week, summary }) => (
                <tr key={week.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{week.label}</p>
                    <p className="text-[11px] text-slate-500">
                      {week.weekStartDate} → {week.weekEndDate}
                    </p>
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right text-slate-700">
                    {formatINR(summary.totalFixedCost)}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right text-slate-700">
                    {formatINR(summary.totalVariableCost)}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-medium text-slate-900">
                    {formatINR(summary.totalCost)}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right text-sky-700">
                    {formatINR(summary.totalOnlineRevenue)}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right text-emerald-700">
                    {formatINR(summary.totalCashRevenue)}
                  </td>
                  <td className="tabular-nums px-4 py-3 text-right font-semibold text-slate-900">
                    {formatINR(summary.totalRevenue)}
                  </td>
                  <td
                    className={cn(
                      "tabular-nums px-4 py-3 text-right font-bold",
                      summary.profitLoss >= 0 ? "text-emerald-700" : "text-rose-600"
                    )}
                  >
                    {formatINR(summary.profitLoss, { accountingNegative: true })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/?week=${encodeURIComponent(week.id)}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      View <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-sky-50/70 font-semibold text-slate-900">
                <td className="px-4 py-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-sky-800">
                    Average / Week
                  </p>
                  <p className="text-[10px] font-normal text-slate-500">
                    Across {avgDivisor} active {avgDivisor === 1 ? "week" : "weeks"}
                  </p>
                </td>
                <td className="tabular-nums px-4 py-3 text-right">
                  {formatINR(avgFixedPerWeek)}
                </td>
                <td className="tabular-nums px-4 py-3 text-right">
                  {formatINR(avgVarPerWeek)}
                </td>
                <td className="tabular-nums px-4 py-3 text-right">
                  {formatINR(avgCostPerWeek)}
                </td>
                <td className="tabular-nums px-4 py-3 text-right text-sky-700">
                  {formatINR(avgOnlinePerWeek)}
                </td>
                <td className="tabular-nums px-4 py-3 text-right text-emerald-700">
                  {formatINR(avgCashPerWeek)}
                </td>
                <td className="tabular-nums px-4 py-3 text-right">
                  {formatINR(avgRevPerWeek)}
                </td>
                <td
                  className={cn(
                    "tabular-nums px-4 py-3 text-right font-bold",
                    avgProfitPerWeek >= 0 ? "text-emerald-700" : "text-rose-600"
                  )}
                >
                  {formatINR(avgProfitPerWeek, { accountingNegative: true })}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Top Selling Menu Items */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Menu Item Performance (All Weeks)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                <th className="px-4 py-2.5">Code</th>
                <th className="px-4 py-2.5">Item</th>
                <th className="px-4 py-2.5 text-right">Full Qty</th>
                <th className="px-4 py-2.5 text-right">Half Qty</th>
                <th className="px-4 py-2.5 text-right">Itemized Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {topItems.map((it) => (
                <tr key={it.code} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5">
                    <span className="rounded bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-700">
                      {it.code}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{it.name}</td>
                  <td className="tabular-nums px-4 py-2.5 text-right text-slate-700">
                    {it.fullQty}
                  </td>
                  <td className="tabular-nums px-4 py-2.5 text-right text-slate-700">
                    {it.halfQty}
                  </td>
                  <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-emerald-700">
                    {formatINR(it.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}
    </div>
  );
}
