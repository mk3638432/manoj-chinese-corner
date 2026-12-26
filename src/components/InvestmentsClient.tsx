"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  Hammer,
  Landmark,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { computeWeekSummary } from "@/lib/calculations";
import { useLedgerCacheUpdater } from "@/lib/queries";
import type {
  AppSettings,
  InvestmentEntry,
  InvestmentType,
  WeekRecord,
} from "@/lib/types";
import { cn, formatINR, formatTinyDate, getTodayIST, makeId } from "@/lib/utils";

interface InvestmentsClientProps {
  initialSettings: AppSettings;
  weeks: WeekRecord[];
}

const INVESTMENT_CATEGORIES = [
  "Setup & Deposit",
  "Equipment & Stove",
  "Electrical",
  "Plumbing & Repair",
  "Signage & Branding",
  "Furniture & Utensils",
  "Renovation",
  "Other",
];

function estimateTargetMonth(monthsFromNow: number): string {
  const dt = new Date();
  dt.setMonth(dt.getMonth() + Math.ceil(monthsFromNow));
  return dt.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

export function InvestmentsClient({
  initialSettings,
  weeks,
}: InvestmentsClientProps) {
  const cache = useLedgerCacheUpdater();
  const [entries, setEntries] = useState<InvestmentEntry[]>(
    [...(initialSettings.investments ?? [])].sort((a, b) =>
      b.date.localeCompare(a.date)
    )
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | InvestmentType>("all");

  // Add form state
  const [type, setType] = useState<InvestmentType>("improvement");
  const [date, setDate] = useState(getTodayIST());
  const [category, setCategory] = useState("Electrical");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    date: string;
    type: InvestmentType;
    category: string;
    title: string;
    amount: string;
    note: string;
  }>({
    date: getTodayIST(),
    type: "improvement",
    category: "Electrical",
    title: "",
    amount: "",
    note: "",
  });

  async function persist(nextEntries: InvestmentEntry[]) {
    setSaving(true);
    setError(null);
    const prev = entries;
    const sorted = [...nextEntries].sort((a, b) => b.date.localeCompare(a.date));
    setEntries(sorted);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ investments: sorted }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEntries(prev);
        setError(data.error ?? "Failed to save investment entries.");
        return;
      }
      if (data.settings) {
        cache.updateSettings(data.settings);
      }
    } catch {
      setEntries(prev);
      setError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Math.max(0, Math.round(Number(amount) || 0));
    if (!title.trim() || numeric <= 0) return;
    const item: InvestmentEntry = {
      id: makeId("inv"),
      date,
      type,
      category,
      title: title.trim(),
      amount: numeric,
      note: note.trim() || undefined,
    };
    await persist([...entries, item]);
    setTitle("");
    setAmount("");
    setNote("");
  }

  function startEdit(item: InvestmentEntry) {
    setEditingId(item.id);
    setEditDraft({
      date: item.date,
      type: item.type,
      category: item.category,
      title: item.title,
      amount: String(item.amount),
      note: item.note ?? "",
    });
  }

  async function saveEdit(id: string) {
    const numeric = Math.max(0, Math.round(Number(editDraft.amount) || 0));
    if (!editDraft.title.trim() || numeric <= 0) return;
    const next = entries.map((item) =>
      item.id === id
        ? {
            ...item,
            date: editDraft.date,
            type: editDraft.type,
            category: editDraft.category,
            title: editDraft.title.trim(),
            amount: numeric,
            note: editDraft.note.trim() || undefined,
          }
        : item
    );
    setEditingId(null);
    await persist(next);
  }

  async function deleteEntry(id: string) {
    await persist(entries.filter((i) => i.id !== id));
  }

  // Capital totals
  const initialTotal = entries
    .filter((i) => i.type === "initial")
    .reduce((s, i) => s + i.amount, 0);
  const improvementTotal = entries
    .filter((i) => i.type === "improvement")
    .reduce((s, i) => s + i.amount, 0);
  const totalInvestment = initialTotal + improvementTotal;

  // Automatic Weekly P&L calculations from all weeks in MongoDB
  const chronologicalWeeks = [...weeks].sort((a, b) =>
    a.weekStartDate.localeCompare(b.weekStartDate)
  );
  let runningPnL = 0;
  const weeklyTimeline = chronologicalWeeks.map((week) => {
    const s = computeWeekSummary(week, initialSettings.variableCategories);
    const hasActivity = s.totalRevenue > 0 || s.totalVariableCost > 0;
    runningPnL += s.profitLoss;
    return {
      week,
      summary: s,
      hasActivity,
      cumulativePnL: runningPnL,
      netOverall: runningPnL - totalInvestment,
    };
  });

  const cumulativeWeeklyPnL = runningPnL;
  const netOverallPosition = cumulativeWeeklyPnL - totalInvestment;
  const remainingToRecover = Math.max(0, totalInvestment - cumulativeWeeklyPnL);
  const isOverallProfit = netOverallPosition >= 0 && (totalInvestment > 0 || cumulativeWeeklyPnL > 0);
  const recoveryPct =
    totalInvestment > 0
      ? Math.max(0, Math.min(100, (cumulativeWeeklyPnL / totalInvestment) * 100))
      : cumulativeWeeklyPnL > 0
        ? 100
        : 0;

  // Average weekly profit across active weeks (for months-to-profit forecast)
  const activeWeeks = weeklyTimeline.filter((w) => w.hasActivity);
  const avgWeeklyProfit =
    activeWeeks.length > 0
      ? activeWeeks.reduce((s, w) => s + w.summary.profitLoss, 0) / activeWeeks.length
      : 0;

  const recent4Active = activeWeeks.slice(-4);
  const recent4AvgProfit =
    recent4Active.length > 0
      ? recent4Active.reduce((s, w) => s + w.summary.profitLoss, 0) / recent4Active.length
      : 0;

  const forecastWeeks =
    remainingToRecover > 0 && avgWeeklyProfit > 0
      ? remainingToRecover / avgWeeklyProfit
      : null;
  const forecastMonths = forecastWeeks !== null ? forecastWeeks / 4.33 : null;

  const chartData = [
    { label: "Start", Net: -totalInvestment },
    ...weeklyTimeline.map((w) => ({
      label: w.week.label,
      Net: w.netOverall,
    })),
  ];

  const visibleEntries =
    filter === "all" ? entries : entries.filter((e) => e.type === filter);
  const visibleTotal = visibleEntries.reduce((s, e) => s + e.amount, 0);

  const INV_COLORS = [
    "#0f766e",
    "#0284c7",
    "#f59e0b",
    "#8b5cf6",
    "#10b981",
    "#e11d48",
    "#64748b",
    "#0ea5e9",
  ];
  const categoryMap = new Map<string, number>();
  for (const e of entries) {
    categoryMap.set(e.category, (categoryMap.get(e.category) ?? 0) + e.amount);
  }
  const categoryChartData = Array.from(categoryMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
            <Landmark className="h-5 w-5 text-emerald-600" />
            Shop Investments &amp; Overall Profit Tracker
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              Opened 13 Dec 2026
            </span>
          </h1>
          <p className="text-sm text-slate-500">
            Track initial setup costs, ongoing shop repairs/improvements, and automatic
            weekly Profit/Loss to see when you reach overall profit.
          </p>
        </div>
        {saving && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total Investment
          </p>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
            {formatINR(totalInvestment)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Setup {formatINR(initialTotal)} · Upgrades {formatINR(improvementTotal)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Cumulative Weekly P&amp;L
          </p>
          <p
            className={cn(
              "tabular-nums mt-2 text-2xl font-bold",
              cumulativeWeeklyPnL >= 0 ? "text-emerald-700" : "text-rose-600"
            )}
          >
            {formatINR(cumulativeWeeklyPnL, { accountingNegative: true })}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Auto-summed from {weeks.length} {weeks.length === 1 ? "week" : "weeks"}
          </p>
        </div>

        <div
          className={cn(
            "rounded-2xl border p-4 shadow-xs",
            isOverallProfit
              ? "border-emerald-200 bg-emerald-50/70"
              : "border-rose-200 bg-rose-50/70"
          )}
        >
          <div className="flex items-center justify-between">
            <p
              className={cn(
                "text-[11px] font-semibold uppercase tracking-wide",
                isOverallProfit ? "text-emerald-700" : "text-rose-700"
              )}
            >
              Overall Position
            </p>
            {isOverallProfit ? (
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            ) : (
              <TrendingDown className="h-4 w-4 text-rose-600" />
            )}
          </div>
          <p
            className={cn(
              "tabular-nums mt-2 text-2xl font-bold",
              isOverallProfit ? "text-emerald-800" : "text-rose-700"
            )}
          >
            {formatINR(netOverallPosition, { accountingNegative: true })}
          </p>
          <p
            className={cn(
              "mt-1 text-[11px] font-medium",
              isOverallProfit ? "text-emerald-700" : "text-rose-600"
            )}
          >
            {isOverallProfit
              ? "Overall profit achieved!"
              : `${formatINR(remainingToRecover)} left to recover`}
          </p>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-800">
              Time to Profit
            </p>
            <CalendarClock className="h-4 w-4 text-sky-700" />
          </div>
          {isOverallProfit ? (
            <>
              <p className="mt-2 flex items-center gap-1.5 text-xl font-bold text-emerald-700">
                <Sparkles className="h-5 w-5" /> Reached!
              </p>
              <p className="mt-1 text-[11px] text-emerald-700">
                Investment fully recovered
              </p>
            </>
          ) : forecastMonths !== null && forecastWeeks !== null ? (
            <>
              <p className="tabular-nums mt-2 text-2xl font-bold text-sky-900">
                ~{forecastMonths.toFixed(1)} mo
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-sky-800">
                ~{Math.ceil(forecastWeeks)} wks · Est.{" "}
                {estimateTargetMonth(forecastMonths)}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-lg font-bold text-slate-800">
                {activeWeeks.length === 0 ? "Needs data" : "In loss trend"}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-slate-600">
                Avg: {formatINR(avgWeeklyProfit, { accountingNegative: true })}/wk
              </p>
            </>
          )}
        </div>
      </div>

      {/* Recovery Progress Bar + Weekly Profit Targets */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Capital Recovery Progress
            </h2>
            <p className="text-xs text-slate-500">
              {totalInvestment === 0
                ? "Add your initial setup & shop improvement costs below to calculate break-even time."
                : `${recoveryPct.toFixed(1)}% recovered (${formatINR(Math.max(0, cumulativeWeeklyPnL))} of ${formatINR(totalInvestment)})`}
            </p>
          </div>
          {recent4Active.length >= 2 && (
            <span className="tabular-nums rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700">
              Last {recent4Active.length} wks avg:{" "}
              {formatINR(recent4AvgProfit, { accountingNegative: true })}/wk
            </span>
          )}
        </div>
        <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              isOverallProfit ? "bg-emerald-500" : "bg-sky-500"
            )}
            style={{ width: `${recoveryPct}%` }}
          />
        </div>

        {/* Helpful target roadmap when not yet in profit */}
        {remainingToRecover > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {[
              { label: "Break even in 3 months", weeksCount: 13 },
              { label: "Break even in 6 months", weeksCount: 26 },
              { label: "Break even in 8 months", weeksCount: 35 },
            ].map((goal) => (
              <div
                key={goal.weeksCount}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
              >
                <span className="flex items-center gap-1.5 text-slate-600">
                  <Target className="h-3.5 w-3.5 text-emerald-600" />
                  {goal.label}
                </span>
                <strong className="tabular-nums text-slate-900">
                  {formatINR(remainingToRecover / goal.weeksCount)}/wk
                </strong>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Investment / Improvement Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Add Investment or Shop Improvement
            </h2>
            <p className="text-xs text-slate-500">
              Record both <strong>from-scratch setup costs</strong> and{" "}
              <strong>daily upgrades/repairs</strong> (e.g., today&apos;s electricity issue
              fix).
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setType("initial");
                setCategory("Setup & Deposit");
              }}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                type === "initial"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              From Scratch Setup
            </button>
            <button
              type="button"
              onClick={() => {
                setType("improvement");
                setCategory("Electrical");
              }}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                type === "improvement"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              Shop Improvement
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="lg:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              {INVESTMENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Item / Work Done *
            </label>
            <input
              type="text"
              required
              placeholder={
                type === "initial"
                  ? "e.g. Shop advance, Stove & setup"
                  : "e.g. Electricity wiring issue fix"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Amount (₹) *
            </label>
            <input
              type="number"
              min={1}
              required
              placeholder="e.g. 2500"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="tabular-nums w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-end lg:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" /> Add Cost
            </button>
          </div>
          <div className="lg:col-span-12">
            <input
              type="text"
              placeholder="Optional note (electrician name, warranty, vendor, receipt ref...)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </form>

      {/* Overall Profit Trajectory + Category Breakdown Donut */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Overall Profit Trajectory (Investment + Cumulative Weekly P&amp;L)
              </h3>
              <p className="text-xs text-slate-500">
                Crosses the dashed <strong>₹0 line</strong> once all setup &amp; improvement
                costs are recovered
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 16, left: -6, bottom: 0 }}>
                <defs>
                  <linearGradient id="netPosGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 11 }} />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value: number) => [
                    formatINR(value, { accountingNegative: true }),
                    "Overall Position",
                  ]}
                  contentStyle={{
                    borderRadius: 12,
                    borderColor: "#e2e8f0",
                    fontSize: 12,
                  }}
                />
                <ReferenceLine
                  y={0}
                  stroke="#059669"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  label={{
                    value: "₹0 Break-Even",
                    position: "insideTopRight",
                    fill: "#047857",
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="Net"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  fill="url(#netPosGrad)"
                  dot={{ r: 4, fill: "#0284c7" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Investment by Category Donut */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Investment by Category
            </h3>
            <p className="text-xs text-slate-500">Where your shop capital went</p>
          </div>
          {categoryChartData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-400">
              Add investment items to see breakdown.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="relative h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryChartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={72}
                      paddingAngle={2.5}
                      strokeWidth={0}
                    >
                      {categoryChartData.map((entry, idx) => (
                        <Cell
                          key={entry.name}
                          fill={INV_COLORS[idx % INV_COLORS.length]}
                        />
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
                  <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                    Total
                  </span>
                  <span className="tabular-nums text-xs font-bold text-slate-900">
                    {formatINR(totalInvestment)}
                  </span>
                </div>
              </div>
              <div className="grid max-h-24 grid-cols-2 gap-x-3 gap-y-1 overflow-y-auto text-[11px]">
                {categoryChartData.map((c, idx) => (
                  <div key={c.name} className="flex items-center justify-between gap-1">
                    <span className="flex min-w-0 items-center gap-1.5 text-slate-600">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: INV_COLORS[idx % INV_COLORS.length] }}
                      />
                      <span className="truncate">{c.name}</span>
                    </span>
                    <span className="tabular-nums shrink-0 font-semibold text-slate-800">
                      {formatINR(c.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Two Ledgers: Capital Entries + Automatic Weekly P&L Carry-In */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Investment & Improvement Ledger */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
                <Hammer className="h-3.5 w-3.5 text-slate-600" />
                {filter === "initial"
                  ? "Initial Setup"
                  : filter === "improvement"
                    ? "Shop Upgrades"
                    : "Investment & Improvements"}{" "}
                ({visibleEntries.length})
              </h3>
              <p className="tabular-nums text-[11px] text-slate-500">
                Showing {formatINR(visibleTotal)}
                {filter !== "all" ? ` of ${entries.length} total entries` : ""}
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-slate-200/70 p-0.5 text-[11px] font-semibold">
              {(["all", "initial", "improvement"] as const).map((key) => {
                const count =
                  key === "all"
                    ? entries.length
                    : entries.filter((e) => e.type === key).length;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={cn(
                      "rounded-md px-2 py-1 capitalize transition-colors",
                      filter === key
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    {key === "initial" ? "Setup" : key === "improvement" ? "Upgrades" : "All"}{" "}
                    <span className="tabular-nums text-[10px] opacity-70">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {visibleEntries.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-400">
              No entries yet. Add your initial setup costs or today&apos;s shop
              improvements above!
            </p>
          ) : (
            <div className="max-h-[520px] divide-y divide-slate-100 overflow-y-auto">
              {visibleEntries.map((item) => {
                const isEditing = editingId === item.id;
                if (isEditing) {
                  return (
                    <div key={item.id} className="space-y-2 bg-slate-50 p-3">
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        <input
                          type="date"
                          value={editDraft.date}
                          onChange={(e) =>
                            setEditDraft((d) => ({ ...d, date: e.target.value }))
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        />
                        <select
                          value={editDraft.type}
                          onChange={(e) =>
                            setEditDraft((d) => ({
                              ...d,
                              type: e.target.value as InvestmentType,
                            }))
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        >
                          <option value="initial">From Scratch Setup</option>
                          <option value="improvement">Shop Improvement</option>
                        </select>
                        <select
                          value={editDraft.category}
                          onChange={(e) =>
                            setEditDraft((d) => ({ ...d, category: e.target.value }))
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                        >
                          {INVESTMENT_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={editDraft.title}
                          onChange={(e) =>
                            setEditDraft((d) => ({ ...d, title: e.target.value }))
                          }
                          className="col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                        />
                        <input
                          type="number"
                          min={1}
                          value={editDraft.amount}
                          onChange={(e) =>
                            setEditDraft((d) => ({ ...d, amount: e.target.value }))
                          }
                          className="tabular-nums rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-right text-xs font-semibold"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Note"
                          value={editDraft.note}
                          onChange={(e) =>
                            setEditDraft((d) => ({ ...d, note: e.target.value }))
                          }
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => saveEdit(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-slate-900 text-sm">
                          {item.title}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                            item.type === "initial"
                              ? "bg-slate-200 text-slate-700"
                              : "bg-amber-100 text-amber-800"
                          )}
                        >
                          {item.type === "initial" ? "Setup" : "Upgrade"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {formatTinyDate(item.date)} · {item.category}
                        {item.note ? ` · ${item.note}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="tabular-nums text-sm font-bold text-slate-900">
                        {formatINR(item.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        title="Edit entry"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteEntry(item.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete entry"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Automatic Weekly Profit/Loss Feed */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-5">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Automatic Weekly P&amp;L Feed
            </h3>
            <p className="text-[11px] text-slate-500">
              Every week&apos;s profit or loss flows in automatically from Balance Sheet
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[360px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-left font-semibold text-slate-500">
                  <th className="px-4 py-2.5">Week</th>
                  <th className="px-2 py-2.5 text-right">Weekly P&amp;L</th>
                  <th className="px-3 py-2.5 text-right">Overall</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...weeklyTimeline].reverse().map((row) => (
                  <tr key={row.week.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/?week=${encodeURIComponent(row.week.id)}`}
                        className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:text-emerald-700"
                      >
                        {row.week.label}
                        <ArrowUpRight className="h-3 w-3 text-slate-400" />
                      </Link>
                      <p className="text-[10px] text-slate-400">
                        Rev {formatINR(row.summary.totalRevenue)} · Cost{" "}
                        {formatINR(row.summary.totalCost)}
                      </p>
                    </td>
                    <td
                      className={cn(
                        "tabular-nums px-2 py-2.5 text-right font-semibold",
                        row.summary.profitLoss >= 0
                          ? "text-emerald-700"
                          : "text-rose-600"
                      )}
                    >
                      {formatINR(row.summary.profitLoss, { accountingNegative: true })}
                    </td>
                    <td
                      className={cn(
                        "tabular-nums px-3 py-2.5 text-right font-bold",
                        row.netOverall >= 0 ? "text-emerald-800" : "text-slate-800"
                      )}
                    >
                      {formatINR(row.netOverall, { accountingNegative: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
