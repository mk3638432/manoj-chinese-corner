"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Lock,
  LockOpen,
  PartyPopper,
  ReceiptIndianRupee,
  TrendingDown,
  TrendingUp,
  Undo2,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
import { computeWeekSummary } from "@/lib/calculations";
import { useLedgerCacheUpdater } from "@/lib/queries";
import type { AppSettings, WeekRecord } from "@/lib/types";
import { cn, formatINR, formatShortDate, getSundayOfWeek, getTodayIST } from "@/lib/utils";
import { PrimaryCharts, SecondaryCharts, WeekComparisonChart } from "./DashboardCharts";
import { ExpensesSection } from "./ExpensesSection";
import { ItemsSoldSection } from "./ItemsSoldSection";
import { ProfitCelebration } from "./ProfitCelebration";
import { RevenueSection } from "./RevenueSection";
import { WhatsAppSummaryButton } from "./WhatsAppSummaryButton";

interface BalanceSheetClientProps {
  initialSettings: AppSettings;
  initialWeeks: WeekRecord[];
  initialWeekId?: string;
}

type TabKey = "overview" | "revenue" | "items" | "expenses";

export function BalanceSheetClient({
  initialSettings,
  initialWeeks,
  initialWeekId,
}: BalanceSheetClientProps) {
  const currentWeekStart = getSundayOfWeek(getTodayIST());
  const defaultWeek =
    initialWeeks.find((w) => w.weekStartDate === currentWeekStart) ??
    initialWeeks.find((w) => w.weekStartDate <= currentWeekStart) ??
    initialWeeks[0];

  const [weeks, setWeeks] = useState<WeekRecord[]>(initialWeeks);
  const [activeId, setActiveId] = useState<string>(
    initialWeekId ?? defaultWeek?.id ?? ""
  );
  const [tab, setTab] = useState<TabKey>("overview");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showNewWeekModal, setShowNewWeekModal] = useState(false);
  const [newWeekDate, setNewWeekDate] = useState(getTodayIST());
  const [creatingWeek, setCreatingWeek] = useState(false);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    canUndo: boolean;
  } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const prevProfitRef = useRef<{ weekId: string; inProfit: boolean } | null>(null);

  const activeIdx = weeks.findIndex((w) => w.id === activeId);
  const activeWeek = weeks[activeIdx] ?? weeks[0];
  const prevWeek = activeIdx >= 0 ? weeks[activeIdx + 1] : undefined;
  const summary = activeWeek
    ? computeWeekSummary(activeWeek, initialSettings.variableCategories)
    : null;
  const prevSummary = prevWeek
    ? computeWeekSummary(prevWeek, initialSettings.variableCategories)
    : null;

  const undoCount = activeWeek?.history?.undoCount ?? 0;
  const redoCount = activeWeek?.history?.redoCount ?? 0;

  function showToast(message: string, canUndo: boolean) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, canUndo });
    toastTimer.current = setTimeout(() => setToast(null), 6500);
  }

  const cache = useLedgerCacheUpdater();

  function replaceWeek(updated: WeekRecord) {
    setWeeks((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
    cache.upsertWeek(updated);
  }

  function openTab(nextTab: TabKey, targetId?: string) {
    setTab(nextTab);
    window.setTimeout(() => {
      if (targetId) {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }, 40);
  }

  const patchWeek = useCallback(
    async (action: string, payload?: unknown) => {
      if (!activeWeek) return;
      setErrorMsg(null);
      const isHistory = action === "undo" || action === "redo";
      if (isHistory) setHistoryBusy(true);
      try {
        const res = await fetch(`/api/weeks/${encodeURIComponent(activeWeek.id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, payload }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error ?? "Update failed.");
          throw new Error(data.error ?? "Update failed.");
        }
        replaceWeek(data.week);
        if (data.nextWeek) {
          const nw: WeekRecord = data.nextWeek;
          cache.upsertWeek(nw);
          setWeeks((prev) => {
            const exists = prev.some((w) => w.id === nw.id);
            const list = exists ? prev : [...prev, nw];
            return list.sort((a, b) => b.weekStartDate.localeCompare(a.weekStartDate));
          });
        }
        if (data.actionLabel) {
          showToast(data.actionLabel, action !== "undo" && (data.week.history?.undoCount ?? 0) > 0);
        }
      } finally {
        if (isHistory) setHistoryBusy(false);
      }
    },
    [activeWeek]
  );

  // Keyboard shortcuts: Cmd/Ctrl+Z (Undo) & Cmd/Ctrl+Shift+Z or Ctrl+Y (Redo)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping || historyBusy) return;

      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        if (undoCount > 0) {
          e.preventDefault();
          patchWeek("undo");
        }
      } else if ((e.key.toLowerCase() === "z" && e.shiftKey) || e.key.toLowerCase() === "y") {
        if (redoCount > 0) {
          e.preventDefault();
          patchWeek("redo");
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [undoCount, redoCount, historyBusy, patchWeek]);

  async function handleCreateWeek(e: React.FormEvent) {
    e.preventDefault();
    setCreatingWeek(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/weeks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekStartDate: newWeekDate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to create week.");
        return;
      }
      const created: WeekRecord = data.week;
      cache.upsertWeek(created);
      setWeeks((prev) => {
        const exists = prev.some((w) => w.id === created.id);
        const list = exists ? prev.map((w) => (w.id === created.id ? created : w)) : [...prev, created];
        return list.sort((a, b) => b.weekStartDate.localeCompare(a.weekStartDate));
      });
      setActiveId(created.id);
      setShowNewWeekModal(false);
    } finally {
      setCreatingWeek(false);
    }
  }

  const isPositiveProfit = Boolean(
    summary && summary.profitLoss > 0 && summary.totalRevenue > 0
  );

  // Trigger 30-second celebration automatically when entering profit
  // (either flipping from loss -> profit after saving, or once per session when opening a profitable week)
  useEffect(() => {
    if (!activeWeek) return;
    const prev = prevProfitRef.current;
    const key = `mcc_celebrated_${activeWeek.id}`;

    if (prev && prev.weekId === activeWeek.id) {
      if (!prev.inProfit && isPositiveProfit) {
        setCelebrating(true);
        try {
          window.sessionStorage.setItem(key, "1");
        } catch {
          // ignore
        }
      }
    } else if (isPositiveProfit) {
      let already = false;
      try {
        already = window.sessionStorage.getItem(key) === "1";
      } catch {
        // ignore
      }
      if (!already) {
        setCelebrating(true);
        try {
          window.sessionStorage.setItem(key, "1");
        } catch {
          // ignore
        }
      }
    }

    prevProfitRef.current = { weekId: activeWeek.id, inProfit: isPositiveProfit };
  }, [activeWeek, isPositiveProfit]);

  const dismissCelebration = useCallback(() => setCelebrating(false), []);

  if (!activeWeek || !summary) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <p className="text-base font-semibold text-slate-800">No weeks found yet</p>
        <p className="mt-1 text-sm text-slate-500">
          Create your first weekly summary to start tracking.
        </p>
        <button
          type="button"
          onClick={() => setShowNewWeekModal(true)}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <CalendarPlus className="h-4 w-4" /> Create Week
        </button>
      </div>
    );
  }

  const isProfit = summary.profitLoss >= 0;
  const breakEvenNeeded = Math.max(0, summary.totalCost - summary.totalRevenue);

  return (
    <div className="space-y-5">
      {/* 30-Second Profit Celebration Overlay + Banner */}
      <ProfitCelebration
        active={celebrating && isPositiveProfit}
        weekLabel={activeWeek.label}
        profitAmount={summary.profitLoss}
        onDismiss={dismissCelebration}
      />

      {/* Top Week Navigator */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              disabled={activeIdx >= weeks.length - 1}
              onClick={() => setActiveId(weeks[activeIdx + 1].id)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-30"
              title="Previous week"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <select
              value={activeWeek.id}
              onChange={(e) => setActiveId(e.target.value)}
              className="bg-transparent px-2 py-1 text-sm font-bold text-slate-900 focus:outline-none"
            >
              {weeks.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                  {w.weekStartDate === currentWeekStart ? " · Current" : ""}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={activeIdx <= 0}
              onClick={() => setActiveId(weeks[activeIdx - 1].id)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-30"
              title="Next week"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <span className="text-xs text-slate-500">
            {formatShortDate(activeWeek.weekStartDate)} –{" "}
            {formatShortDate(activeWeek.weekEndDate)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <WhatsAppSummaryButton
            businessName={initialSettings.businessName}
            week={activeWeek}
            fixedCostTemplates={initialSettings.fixedCostTemplates}
          />
          <button
            type="button"
            onClick={() => patchWeek("toggleStatus")}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
              activeWeek.status === "open"
                ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            )}
            title={
              activeWeek.status === "open"
                ? "Open (editable). Click to lock this week and auto-create the next week."
                : "Closed (locked, read-only). Click to reopen for editing."
            }
          >
            {activeWeek.status === "open" ? (
              <>
                <LockOpen className="h-3 w-3" /> Open
              </>
            ) : (
              <>
                <Lock className="h-3 w-3" /> Closed
              </>
            )}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* 5 KPI Summary Cards (Balance Sheet Top Strip) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <KpiCard
          label="Fixed Cost"
          value={formatINR(summary.totalFixedCost)}
          sub="Per week"
          icon={<ReceiptIndianRupee className="h-4 w-4 text-emerald-700" />}
          accent="emerald"
        />
        <KpiCard
          label="Variable Cost"
          value={formatINR(summary.totalVariableCost)}
          sub={
            summary.totalRevenue > 0
              ? `Food cost ${summary.foodCostPct.toFixed(0)}%`
              : "Weekly purchases"
          }
          icon={<Utensils className="h-4 w-4 text-amber-700" />}
          accent="amber"
        />
        <KpiCard
          label="Total Cost"
          value={formatINR(summary.totalCost)}
          sub="Fixed + Variable"
          icon={<Wallet className="h-4 w-4 text-slate-700" />}
          accent="slate"
        />
        <KpiCard
          label="Total Revenue"
          value={formatINR(summary.totalRevenue)}
          sub={`Online ${formatINR(summary.totalOnlineRevenue)} · Cash ${formatINR(summary.totalCashRevenue)}`}
          icon={<TrendingUp className="h-4 w-4 text-sky-700" />}
          accent="sky"
        />
        <div
          className={cn(
            "col-span-2 rounded-2xl border p-4 shadow-xs transition-all sm:col-span-1",
            isPositiveProfit && celebrating
              ? "border-amber-400 bg-gradient-to-br from-emerald-50 via-white to-amber-50 ring-2 ring-amber-300/80 shadow-md shadow-amber-200/60"
              : isProfit
                ? "border-emerald-200 bg-emerald-50/70"
                : "border-rose-200 bg-rose-50/80"
          )}
        >
          <div className="flex items-center justify-between">
            <span
              className={cn(
                "text-xs font-semibold uppercase tracking-wide",
                isProfit ? "text-emerald-700" : "text-rose-700"
              )}
            >
              Profit / Loss
            </span>
            {isPositiveProfit ? (
              <button
                type="button"
                onClick={() => setCelebrating(true)}
                className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 hover:bg-amber-100 hover:text-amber-700"
                title="Replay 30s profit celebration!"
              >
                <PartyPopper className="h-3.5 w-3.5" />
              </button>
            ) : isProfit ? (
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            ) : (
              <TrendingDown className="h-4 w-4 text-rose-600" />
            )}
          </div>
          <p
            className={cn(
              "tabular-nums mt-2 text-2xl font-bold tracking-tight",
              isProfit ? "text-emerald-800" : "text-rose-700"
            )}
          >
            {formatINR(summary.profitLoss, { accountingNegative: true })}
          </p>
          <p
            className={cn(
              "mt-1 text-[11px] font-medium",
              isProfit ? "text-emerald-700/80" : "text-rose-600"
            )}
          >
            {isProfit
              ? summary.totalRevenue > 0
                ? `${summary.profitMarginPct.toFixed(1)}% net margin`
                : "Ready to log entries"
              : `Need ${formatINR(breakEvenNeeded)} more to break even`}
          </p>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
        {(
          [
            { key: "overview", label: "Overview" },
            { key: "revenue", label: "Daily Sales" },
            { key: "items", label: "Menu Counts" },
            { key: "expenses", label: "Expenses" },
          ] as Array<{ key: TabKey; label: string }>
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              "shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-colors sm:text-sm",
              tab === item.key
                ? "bg-emerald-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Active Tab Content */}
      {tab === "overview" && (
        <div className="space-y-5">
          {/* 1. Primary high-usage charts: Daily Revenue & Top Expense Categories */}
          <PrimaryCharts week={activeWeek} summary={summary} />

          {/* 2. High-usage Summary Tables (moved above Payment Split & Menu Item charts) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Variable Cost Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-4">
              <div className="flex items-center justify-between bg-slate-100 px-4 py-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Variable Cost
                </h3>
                <button
                  type="button"
                  onClick={() => openTab("expenses", "add-variable-expense")}
                  className="text-[11px] font-semibold text-emerald-700 hover:underline"
                >
                  Edit
                </button>
              </div>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-slate-100">
                  {summary.variableByCategory.map((cat) => (
                    <tr key={cat.key}>
                      <td className="px-4 py-2 text-slate-700">{cat.name}</td>
                      <td className="tabular-nums px-4 py-2 text-right font-medium text-slate-900">
                        {formatINR(cat.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                    <td className="px-4 py-2.5">TOTAL</td>
                    <td className="tabular-nums px-4 py-2.5 text-right">
                      {formatINR(summary.totalVariableCost)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Fixed Cost Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-4">
              <div className="flex items-center justify-between bg-slate-100 px-4 py-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Fixed Cost (Week)
                </h3>
                <button
                  type="button"
                  onClick={() => openTab("expenses")}
                  className="text-[11px] font-semibold text-emerald-700 hover:underline"
                >
                  Edit
                </button>
              </div>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-slate-100">
                  {activeWeek.fixedCosts.map((f) => {
                    const paid = summary.fixedPaidByKey[f.key] ?? 0;
                    const balance = f.amount - paid;
                    return (
                      <tr key={f.key}>
                        <td className="px-4 py-2 text-slate-700">
                          <div>
                            {f.name}
                            {f.isOverride && (
                              <span className="ml-1.5 rounded bg-amber-100 px-1 py-0.5 text-[10px] font-semibold text-amber-800">
                                override
                              </span>
                            )}
                          </div>
                          {paid > 0 && (
                            <p className="tabular-nums text-[11px] text-emerald-700">
                              Paid {formatINR(paid)}
                              {balance > 0
                                ? ` · Left ${formatINR(balance)}`
                                : balance === 0
                                  ? " · Settled"
                                  : ` · +${formatINR(Math.abs(balance))} extra`}
                            </p>
                          )}
                        </td>
                        <td className="tabular-nums px-4 py-2 text-right font-medium text-slate-900">
                          {formatINR(f.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                    <td className="px-4 py-2.5">TOTAL</td>
                    <td className="tabular-nums px-4 py-2.5 text-right">
                      {formatINR(summary.totalFixedCost)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Revenue Summary Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-4">
              <div className="flex items-center justify-between bg-sky-600 px-4 py-2.5 text-white">
                <h3 className="text-xs font-bold uppercase tracking-wider">Revenue</h3>
                <button
                  type="button"
                  onClick={() => openTab("revenue")}
                  className="text-[11px] font-semibold text-sky-100 hover:text-white hover:underline"
                >
                  Edit
                </button>
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-3 py-2 text-left font-semibold">Date</th>
                    <th className="px-2 py-2 text-right font-semibold">Total</th>
                    <th className="px-2 py-2 text-right font-semibold">Online</th>
                    <th className="px-3 py-2 text-right font-semibold">Cash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeWeek.dailyEntries.map((d) => (
                    <tr key={d.date}>
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-700">
                        {formatShortDate(d.date).replace(/, \d{4}$/, "")}
                      </td>
                      <td className="tabular-nums px-2 py-2 text-right font-semibold text-slate-900">
                        {d.totalRevenue > 0 ? formatINR(d.totalRevenue) : "—"}
                      </td>
                      <td className="tabular-nums px-2 py-2 text-right text-sky-700">
                        {d.onlineRevenue > 0 ? formatINR(d.onlineRevenue) : "—"}
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right text-emerald-700">
                        {d.cashRevenue > 0 ? formatINR(d.cashRevenue) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                    <td className="px-3 py-2.5">TOTAL</td>
                    <td className="tabular-nums px-2 py-2.5 text-right">
                      {formatINR(summary.totalRevenue)}
                    </td>
                    <td className="tabular-nums px-2 py-2.5 text-right">
                      {formatINR(summary.totalOnlineRevenue)}
                    </td>
                    <td className="tabular-nums px-3 py-2.5 text-right">
                      {formatINR(summary.totalCashRevenue)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* 3. Previous Week Average & Comparison (with Comparison Bar Chart) */}
          {prevWeek && prevSummary ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Previous Week Average &amp; Comparison
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Comparing <strong>{activeWeek.label}</strong> against{" "}
                    <strong>{prevWeek.label}</strong> ({prevSummary.daysWithRevenue}{" "}
                    active {prevSummary.daysWithRevenue === 1 ? "day" : "days"})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveId(prevWeek.id)}
                  className="text-xs font-semibold text-sky-700 hover:underline"
                >
                  Open {prevWeek.label} →
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">
                    Prev Avg Revenue / Day
                  </p>
                  <p className="tabular-nums mt-1 text-base font-bold text-slate-900">
                    {formatINR(prevSummary.avgDailyRevenue)}
                  </p>
                  <p className="tabular-nums text-[11px] text-slate-500">
                    This wk: {formatINR(summary.avgDailyRevenue)}/day
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">
                    Prev Weekly Revenue
                  </p>
                  <p className="tabular-nums mt-1 text-base font-bold text-slate-900">
                    {formatINR(prevSummary.totalRevenue)}
                  </p>
                  <p
                    className={cn(
                      "tabular-nums text-[11px] font-semibold",
                      summary.totalRevenue - prevSummary.totalRevenue >= 0
                        ? "text-emerald-700"
                        : "text-rose-600"
                    )}
                  >
                    {formatINR(summary.totalRevenue - prevSummary.totalRevenue, {
                      showSign: true,
                    })}{" "}
                    vs prev
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">
                    Prev Variable / Day
                  </p>
                  <p className="tabular-nums mt-1 text-base font-bold text-slate-900">
                    {formatINR(prevSummary.totalVariableCost / 7)}
                  </p>
                  <p className="tabular-nums text-[11px] text-slate-500">
                    Week: {formatINR(prevSummary.totalVariableCost)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-medium text-slate-500">
                    Prev Profit / Loss
                  </p>
                  <p
                    className={cn(
                      "tabular-nums mt-1 text-base font-bold",
                      prevSummary.profitLoss >= 0 ? "text-emerald-700" : "text-rose-600"
                    )}
                  >
                    {formatINR(prevSummary.profitLoss, { accountingNegative: true })}
                  </p>
                  <p
                    className={cn(
                      "tabular-nums text-[11px] font-semibold",
                      summary.profitLoss - prevSummary.profitLoss >= 0
                        ? "text-emerald-700"
                        : "text-rose-600"
                    )}
                  >
                    {formatINR(summary.profitLoss - prevSummary.profitLoss, {
                      showSign: true,
                    })}{" "}
                    vs prev
                  </p>
                </div>
              </div>

              <WeekComparisonChart
                currentLabel={activeWeek.label}
                prevLabel={prevWeek.label}
                currentSummary={summary}
                prevSummary={prevSummary}
              />
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-xs">
              <span>
                <strong>Current daily average ({activeWeek.label}):</strong>{" "}
                <strong className="tabular-nums text-slate-900">
                  {formatINR(summary.avgDailyRevenue)}/day
                </strong>{" "}
                revenue across {summary.daysWithRevenue} active{" "}
                {summary.daysWithRevenue === 1 ? "day" : "days"} · variable spend avg{" "}
                <strong className="tabular-nums text-slate-900">
                  {formatINR(summary.totalVariableCost / 7)}/day
                </strong>
                .
              </span>
              <span className="text-[11px] text-slate-400">
                Previous-week comparison appears automatically once 2+ weeks exist
              </span>
            </div>
          )}

          {/* 4. Secondary charts: Payment Split & Menu Item Revenue */}
          <SecondaryCharts summary={summary} />

          {/* 5. Menu Sales Snapshot Strip */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Weekly Item Sales Snapshot
                </h3>
                <p className="text-[11px] text-slate-500">
                  Using menu prices locked into {activeWeek.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openTab("items")}
                className="text-xs font-semibold text-sky-700 hover:underline"
              >
                Open Counter / Grid →
              </button>
            </div>
            <div className="grid grid-cols-2 divide-y divide-slate-100 sm:grid-cols-4 sm:divide-x sm:divide-y-0 lg:grid-cols-8">
              {summary.itemTotals.map((it) => (
                <div key={it.code} className="p-3 text-center">
                  <span className="inline-flex rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-bold text-sky-700">
                    {it.code}
                  </span>
                  <p className="mt-1 truncate text-[11px] text-slate-500">{it.name}</p>
                  <p className="tabular-nums mt-1 text-xs font-semibold text-slate-800">
                    {it.fullQty}F · {it.halfQty}H
                  </p>
                  <p className="tabular-nums text-xs font-bold text-emerald-700">
                    {formatINR(it.totalRevenue)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab !== "overview" && (
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setTab("overview")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Overview
          </button>
        </div>
      )}

      {tab === "revenue" && (
        <RevenueSection
          key={activeWeek.id}
          week={activeWeek}
          summary={summary}
          onSaveDay={(payload) => patchWeek("revenue", payload)}
        />
      )}

      {tab === "items" && (
        <ItemsSoldSection
          key={activeWeek.id}
          week={activeWeek}
          summary={summary}
          onSaveItemSales={(payload) => patchWeek("itemSales", payload)}
        />
      )}

      {tab === "expenses" && (
        <ExpensesSection
          key={activeWeek.id}
          week={activeWeek}
          summary={summary}
          variableCategories={initialSettings.variableCategories}
          fixedCostTemplates={initialSettings.fixedCostTemplates}
          onSetAttendance={(payload) => patchWeek("setAttendance", payload)}
          onAddExpense={(payload) => patchWeek("addExpense", payload)}
          onDeleteExpense={(expenseId) => patchWeek("deleteExpense", { expenseId })}
          onSetCategoryTotal={(payload) => patchWeek("setCategoryTotal", payload)}
          onUpdateFixedCost={(payload) => patchWeek("updateFixedCost", payload)}
          onAddFixedPayment={(payload) => patchWeek("addFixedPayment", payload)}
          onDeleteFixedPayment={(paymentId) => patchWeek("deleteFixedPayment", { paymentId })}
        />
      )}

      {/* New Week Modal */}
      {showNewWeekModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreateWeek}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">Create New Week</h3>
            <p className="mt-1 text-xs text-slate-500">
              Pick any date inside the week. We&apos;ll automatically align it to{" "}
              <strong>Sunday – Saturday</strong> and copy your active fixed cost templates
              and menu prices.
            </p>
            <label className="mt-4 block text-xs font-semibold text-slate-700">
              Pick a date in that week
            </label>
            <input
              type="date"
              required
              value={newWeekDate}
              onChange={(e) => setNewWeekDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewWeekModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingWeek}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {creatingWeek ? "Creating..." : "Create Week"}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Action Toast with 1-click Undo */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-xl md:bottom-6">
          <span>{toast.message}</span>
          {toast.canUndo && (
            <button
              type="button"
              disabled={historyBusy}
              onClick={() => patchWeek("undo")}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-400"
            >
              <Undo2 className="h-3 w-3" /> Undo
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon,
  accent,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  accent: "emerald" | "amber" | "slate" | "sky";
}) {
  const pillBg = {
    emerald: "bg-emerald-50",
    amber: "bg-amber-50",
    slate: "bg-slate-100",
    sky: "bg-sky-50",
  }[accent];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {label}
        </span>
        <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", pillBg)}>
          {icon}
        </span>
      </div>
      <p className="tabular-nums mt-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
        {value}
      </p>
      <p className="mt-1 truncate text-[11px] text-slate-500" title={sub}>
        {sub}
      </p>
    </div>
  );
}
