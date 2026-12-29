"use client";

import { useState } from "react";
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
import { ChevronLeft, ChevronRight, Info } from "lucide-react";
import { computeMonthlySummary, getAvailableMonths } from "@/lib/monthly";
import type { AppSettings, WeekRecord } from "@/lib/types";
import { cn, formatINR } from "@/lib/utils";

interface MonthlyReportViewProps {
  settings: AppSettings;
  weeks: WeekRecord[];
}

export function MonthlyReportView({ settings, weeks }: MonthlyReportViewProps) {
  const months = getAvailableMonths(weeks);
  const [selectedMonth, setSelectedMonth] = useState<string>(
    months[0] ?? new Date().toISOString().slice(0, 7)
  );
  const [prorateMonthly, setProrateMonthly] = useState(false);

  if (months.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        No monthly records yet. Add daily revenue or expenses to see monthly profit!
      </div>
    );
  }

  const monthIdx = months.indexOf(selectedMonth);
  const activeMonth = monthIdx >= 0 ? selectedMonth : months[0];
  const m = computeMonthlySummary(activeMonth, weeks, settings, prorateMonthly);
  const fixedLines = prorateMonthly ? m.fixedLinesProrated : m.fixedLinesFull;
  const fixedTotal = prorateMonthly ? m.totalFixedProrated : m.totalFixedFullMonth;
  const isPartialMonth = m.coveredDays < m.daysInMonth;

  const varChartData = m.variableByCategory
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  return (
    <div className="space-y-6">
      {/* Month Picker + Proration Toggle */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              disabled={monthIdx >= months.length - 1}
              onClick={() => setSelectedMonth(months[monthIdx + 1])}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-30"
              title="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <select
              value={activeMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-transparent px-2.5 py-1 text-sm font-bold text-slate-900 focus:outline-none"
            >
              {months.map((mk) => (
                <option key={mk} value={mk}>
                  {mk}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={monthIdx <= 0}
              onClick={() => setSelectedMonth(months[monthIdx - 1])}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-30"
              title="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">{m.monthLabel}</p>
            <p className="text-[11px] text-slate-500">
              {m.daysInMonth} calendar days · {m.coveredDays} days tracked ·{" "}
              {m.activeRevenueDays} days with sales
            </p>
          </div>
        </div>

        {isPartialMonth && (
          <label className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-900">
            <input
              type="checkbox"
              checked={prorateMonthly}
              onChange={(e) => setProrateMonthly(e.target.checked)}
              className="h-4 w-4 rounded accent-sky-600"
            />
            Prorate Rent/Monthly bills ({m.coveredDays}/{m.daysInMonth} days)
          </label>
        )}
      </div>

      {/* Clear Accounting Explanation Banner */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <p>
          <strong>Exact {m.daysInMonth}-day calculation (no double-counting):</strong>{" "}
          Revenue &amp; variable purchases are filtered strictly by exact date (
          <code>1–{m.daysInMonth}</code>). Monthly bills like Rent are counted{" "}
          <strong>exactly 1×</strong> per month (never multiplied by 4.43 weeks). Daily
          salaries &amp; weekly travel are prorated by the{" "}
          <strong>exact days inside {m.monthLabel}</strong> — so those extra 2–3 days in
          30/31-day months are always counted accurately!
        </p>
      </div>

      {/* 4 Monthly KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Month Revenue
          </p>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
            {formatINR(m.totalRevenue)}
          </p>
          <p className="tabular-nums mt-1 text-[11px] text-slate-500">
            Avg {formatINR(m.avgDailyRevenue)}/day · Online {formatINR(m.totalOnline)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Month Variable Cost
          </p>
          <p className="tabular-nums mt-2 text-2xl font-bold text-amber-700">
            {formatINR(m.totalVariable)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Food cost: {m.foodCostPct.toFixed(1)}% of sales
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Month Fixed Cost
          </p>
          <p className="tabular-nums mt-2 text-2xl font-bold text-teal-800">
            {formatINR(fixedTotal)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {prorateMonthly
              ? `Prorated for ${m.coveredDays} days`
              : "Full monthly bills + prorated daily"}
          </p>
        </div>

        <div
          className={cn(
            "rounded-2xl border p-4 shadow-xs",
            m.profitLoss >= 0
              ? "border-emerald-200 bg-emerald-50/70"
              : "border-rose-200 bg-rose-50/70"
          )}
        >
          <p
            className={cn(
              "text-[11px] font-semibold uppercase tracking-wide",
              m.profitLoss >= 0 ? "text-emerald-700" : "text-rose-700"
            )}
          >
            {m.monthLabel} P&amp;L
          </p>
          <p
            className={cn(
              "tabular-nums mt-2 text-2xl font-bold",
              m.profitLoss >= 0 ? "text-emerald-800" : "text-rose-700"
            )}
          >
            {formatINR(m.profitLoss, { accountingNegative: true })}
          </p>
          <p className="mt-1 text-[11px] text-slate-600">
            Net margin: {m.netMarginPct.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Daily Revenue vs Variable Cost across 1..31 */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Daily Revenue vs Variable Spend ({m.monthLabel})
            </h3>
            <p className="text-xs text-slate-500">
              Every single calendar day from day 1 to day {m.daysInMonth}
            </p>
          </div>
          <span className="tabular-nums rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            Cash {formatINR(m.totalCash)} · Online {formatINR(m.totalOnline)}
          </span>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={m.dailyRows}
              margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "#64748b", fontSize: 10 }}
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
                formatter={(value: number, name: string) => [formatINR(value), name]}
                labelFormatter={(day) => `${day} ${m.monthLabel}`}
                contentStyle={{
                  borderRadius: 12,
                  borderColor: "#e2e8f0",
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="revenue" name="Revenue" fill="#0284c7" radius={[4, 4, 0, 0]} />
              <Bar
                dataKey="variable"
                name="Variable Cost"
                fill="#f59e0b"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Exact Fixed Cost Math + Variable Category Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Exact Monthly Fixed Cost Breakdown
              </h3>
              <p className="text-[11px] text-slate-500">
                Shows exactly how every rupee is attributed to {m.monthLabel}
              </p>
            </div>
            <span className="tabular-nums text-sm font-bold text-slate-900">
              {formatINR(fixedTotal)}
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {fixedLines.map((line) => (
              <div
                key={line.key}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-900">
                    {line.name}{" "}
                    <span
                      className={cn(
                        "ml-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                        line.basis === "monthly"
                          ? "bg-teal-50 text-teal-700"
                          : line.basis === "daily"
                            ? "bg-sky-50 text-sky-700"
                            : "bg-slate-100 text-slate-600"
                      )}
                    >
                      {line.basis}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">{line.formula}</p>
                </div>
                <span className="tabular-nums font-semibold text-slate-900">
                  {formatINR(line.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Monthly Variable Cost by Category
            </h3>
            <span className="tabular-nums text-sm font-bold text-amber-700">
              {formatINR(m.totalVariable)}
            </span>
          </div>
          {varChartData.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              No variable expenses recorded in {m.monthLabel}.
            </p>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={varChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    tickFormatter={(v) => (v >= 1000 ? `₹${v / 1000}k` : `₹${v}`)}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={98}
                    tick={{ fill: "#334155", fontSize: 10.5 }}
                  />
                  <Tooltip formatter={(value: number) => formatINR(value)} />
                  <Bar dataKey="amount" radius={[0, 6, 6, 0]} barSize={18}>
                    {varChartData.map((entry) => (
                      <Cell key={entry.key} fill="#f59e0b" />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Monthly Item Ranking */}
      {m.itemTotals.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Menu Items Sold in {m.monthLabel}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                  <th className="px-4 py-2.5">Code</th>
                  <th className="px-4 py-2.5">Item</th>
                  <th className="px-4 py-2.5 text-right">Full</th>
                  <th className="px-4 py-2.5 text-right">Half</th>
                  <th className="px-4 py-2.5 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {m.itemTotals.map((it) => (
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
      )}
    </div>
  );
}
