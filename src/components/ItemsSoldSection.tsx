"use client";

import { useState } from "react";
import { Check, Grid3X3, Loader2, Minus, Plus, Smartphone } from "lucide-react";
import type { ComputedWeekSummary, WeekRecord } from "@/lib/types";
import { cn, formatINR, formatShortDate, formatTinyDate, getTodayIST } from "@/lib/utils";

interface ItemsSoldSectionProps {
  week: WeekRecord;
  summary: ComputedWeekSummary;
  onSaveItemSales: (payload: {
    date: string;
    fullSales: Record<string, number>;
    halfSales: Record<string, number>;
  }) => Promise<void>;
}

export function ItemsSoldSection({
  week,
  summary,
  onSaveItemSales,
}: ItemsSoldSectionProps) {
  const todayISO = getTodayIST();
  const defaultDate =
    week.dailyEntries.find((d) => d.date === todayISO)?.date ??
    week.dailyEntries[0]?.date ??
    "";

  const [view, setView] = useState<"counter" | "matrix">("counter");
  const [activeDate, setActiveDate] = useState<string>(defaultDate);
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const [localSales, setLocalSales] = useState<
    Record<string, { full: Record<string, number>; half: Record<string, number> }>
  >({});

  const disabled = week.status === "closed";
  const menu = [...week.menuSnapshot].sort((a, b) => a.sortOrder - b.sortOrder);
  const selectedDay =
    week.dailyEntries.find((d) => d.date === activeDate) ?? week.dailyEntries[0];

  function getDaySales(date: string) {
    if (localSales[date]) return localSales[date];
    const day = week.dailyEntries.find((d) => d.date === date);
    return {
      full: { ...(day?.fullSales ?? {}) },
      half: { ...(day?.halfSales ?? {}) },
    };
  }

  function updateCount(date: string, portion: "full" | "half", code: string, value: number) {
    const clean = Math.max(0, Math.round(value) || 0);
    const current = getDaySales(date);
    setLocalSales((prev) => ({
      ...prev,
      [date]: {
        full: portion === "full" ? { ...current.full, [code]: clean } : current.full,
        half: portion === "half" ? { ...current.half, [code]: clean } : current.half,
      },
    }));
  }

  async function saveDay(date: string) {
    const draft = localSales[date];
    if (!draft) return;
    setSaving(true);
    try {
      await onSaveItemSales({
        date,
        fullSales: draft.full,
        halfSales: draft.half,
      });
      setLocalSales((prev) => {
        const copy = { ...prev };
        delete copy[date];
        return copy;
      });
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 1800);
    } finally {
      setSaving(false);
    }
  }

  async function saveAllDirty() {
    const dates = Object.keys(localSales);
    if (dates.length === 0) return;
    setSaving(true);
    try {
      for (const d of dates) {
        await onSaveItemSales({
          date: d,
          fullSales: localSales[d].full,
          halfSales: localSales[d].half,
        });
      }
      setLocalSales({});
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 1800);
    } finally {
      setSaving(false);
    }
  }

  const daySales = selectedDay ? getDaySales(selectedDay.date) : { full: {}, half: {} };
  const dayTotalAmount = menu.reduce(
    (sum, m) =>
      sum +
      (daySales.full[m.code] ?? 0) * m.fullPrice +
      (daySales.half[m.code] ?? 0) * m.halfPrice,
    0
  );
  const dirtyCount = Object.keys(localSales).length;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Daily Items Sold (Full &amp; Half)
          </h3>
          <p className="text-xs text-slate-500">
            Total logged: <strong className="text-slate-800">{summary.totalFullItems} Full</strong>{" "}
            ({formatINR(summary.totalFullItemRevenue)}) +{" "}
            <strong className="text-slate-800">{summary.totalHalfItems} Half</strong> (
            {formatINR(summary.totalHalfItemRevenue)}) ={" "}
            <strong className="text-emerald-700">
              {formatINR(summary.totalItemizedRevenue)}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setView("counter")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                view === "counter"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Smartphone className="h-3.5 w-3.5" /> Quick Counter
            </button>
            <button
              type="button"
              onClick={() => setView("matrix")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                view === "matrix"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Grid3X3 className="h-3.5 w-3.5" /> Weekly Grid
            </button>
          </div>

          {dirtyCount > 0 && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => setLocalSales({})}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={disabled || saving}
                onClick={view === "counter" && selectedDay ? () => saveDay(selectedDay.date) : saveAllDirty}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                Save Changes
              </button>
            </>
          )}
          {savedFlag && dirtyCount === 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
              <Check className="h-3.5 w-3.5" /> Saved
            </span>
          )}
        </div>
      </div>

      {view === "counter" && selectedDay ? (
        <div className="space-y-4">
          {/* Day selector pills */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {week.dailyEntries.map((day) => {
              const s = getDaySales(day.date);
              const count =
                Object.values(s.full).reduce((a, b) => a + (Number(b) || 0), 0) +
                Object.values(s.half).reduce((a, b) => a + (Number(b) || 0), 0);
              const active = day.date === selectedDay.date;
              const isDirty = Boolean(localSales[day.date]);
              const isToday = day.date === todayISO;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setActiveDate(day.date)}
                  className={cn(
                    "shrink-0 rounded-xl border px-3 py-2 text-left transition-colors",
                    active
                      ? "border-sky-600 bg-sky-600 text-white shadow-xs"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  )}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    {formatTinyDate(day.date)}
                    {isToday && (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase leading-none",
                          active ? "bg-white/25 text-white" : "bg-sky-100 text-sky-700"
                        )}
                      >
                        Today
                      </span>
                    )}
                    {isDirty && (
                      <span className={cn("h-1.5 w-1.5 rounded-full", active ? "bg-amber-300" : "bg-amber-500")} />
                    )}
                  </div>
                  <div className={cn("mt-0.5 text-[11px]", active ? "text-sky-100" : "text-slate-400")}>
                    {count} items
                  </div>
                </button>
              );
            })}
          </div>

          {/* Item counter cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {menu.map((item) => {
              const f = daySales.full[item.code] ?? 0;
              const h = daySales.half[item.code] ?? 0;
              const lineTotal = f * item.fullPrice + h * item.halfPrice;

              return (
                <div
                  key={item.code}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-700">
                        {item.code}
                      </span>
                      <h4 className="mt-1 text-sm font-semibold text-slate-900">
                        {item.name}
                      </h4>
                    </div>
                    <span className="tabular-nums text-xs font-semibold text-emerald-700">
                      {formatINR(lineTotal)}
                    </span>
                  </div>

                  {/* Full Row */}
                  <div className="mb-2 flex items-center justify-between rounded-xl bg-slate-50 px-2.5 py-1.5">
                    <div>
                      <p className="text-[11px] font-semibold text-slate-700">FULL</p>
                      <p className="tabular-nums text-[10px] text-slate-500">
                        {formatINR(item.fullPrice)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={disabled || f <= 0}
                        onClick={() => updateCount(selectedDay.date, "full", item.code, f - 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="tabular-nums w-6 text-center text-sm font-bold text-slate-900">
                        {f}
                      </span>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => updateCount(selectedDay.date, "full", item.code, f + 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-600 text-white hover:bg-sky-700 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Half Row */}
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-2.5 py-1.5">
                    <div>
                      <p className="text-[11px] font-semibold text-slate-700">HALF</p>
                      <p className="tabular-nums text-[10px] text-slate-500">
                        {formatINR(item.halfPrice)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={disabled || h <= 0}
                        onClick={() => updateCount(selectedDay.date, "half", item.code, h - 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="tabular-nums w-6 text-center text-sm font-bold text-slate-900">
                        {h}
                      </span>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => updateCount(selectedDay.date, "half", item.code, h + 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm">
            <span className="text-slate-600">
              {formatShortDate(selectedDay.date)} — Itemized total:
            </span>
            <div className="flex items-center gap-3">
              <span className="tabular-nums text-base font-bold text-slate-900">
                {formatINR(dayTotalAmount)}
              </span>
              {selectedDay.totalRevenue > 0 && (
                <span className="text-xs text-slate-500">
                  vs entered revenue{" "}
                  <strong className="text-slate-800">
                    {formatINR(selectedDay.totalRevenue)}
                  </strong>
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Spreadsheet Matrix View matching original Balance Sheet */
        <div className="space-y-6">
          {(["full", "half"] as const).map((portion) => {
            const isFull = portion === "full";
            return (
              <div
                key={portion}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Daily Items Sold = {isFull ? "FULL" : "HALF"}
                  </h4>
                  <span className="tabular-nums text-xs font-semibold text-sky-700">
                    {formatINR(
                      isFull ? summary.totalFullItemRevenue : summary.totalHalfItemRevenue
                    )}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-xs">
                    <thead>
                      <tr className="bg-sky-600 text-white">
                        <th className="sticky left-0 z-10 bg-sky-600 px-3 py-2.5 text-left font-semibold">
                          DATE
                        </th>
                        {menu.map((item) => (
                          <th
                            key={item.code}
                            className="px-2 py-2.5 text-center font-semibold"
                            title={`${item.name} (${formatINR(isFull ? item.fullPrice : item.halfPrice)})`}
                          >
                            {item.code}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {week.dailyEntries.map((day) => {
                        const s = getDaySales(day.date);
                        return (
                          <tr key={day.date} className="hover:bg-slate-50/70">
                            <td className="sticky left-0 z-10 whitespace-nowrap bg-white px-3 py-2 font-medium text-slate-800">
                              {formatShortDate(day.date)}
                            </td>
                            {menu.map((item) => {
                              const val = isFull
                                ? (s.full[item.code] ?? 0)
                                : (s.half[item.code] ?? 0);
                              return (
                                <td key={item.code} className="p-1 text-center">
                                  <input
                                    type="number"
                                    min={0}
                                    disabled={disabled}
                                    value={val === 0 ? "" : val}
                                    placeholder="0"
                                    onChange={(e) =>
                                      updateCount(
                                        day.date,
                                        portion,
                                        item.code,
                                        Number(e.target.value)
                                      )
                                    }
                                    className="tabular-nums w-14 rounded-md border border-transparent bg-slate-50 px-1.5 py-1 text-center text-xs font-medium text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none disabled:opacity-60"
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-800">
                      <tr>
                        <td className="sticky left-0 bg-slate-50 px-3 py-2">
                          TOTAL ITEMS
                        </td>
                        {menu.map((item) => {
                          const stat = summary.itemTotals.find((t) => t.code === item.code);
                          return (
                            <td key={item.code} className="tabular-nums px-2 py-2 text-center">
                              {isFull ? (stat?.fullQty ?? 0) : (stat?.halfQty ?? 0)}
                            </td>
                          );
                        })}
                      </tr>
                      <tr className="border-t border-slate-200 text-slate-900">
                        <td className="sticky left-0 bg-slate-50 px-3 py-2">
                          TOTAL PRICE
                        </td>
                        {menu.map((item) => {
                          const stat = summary.itemTotals.find((t) => t.code === item.code);
                          return (
                            <td key={item.code} className="tabular-nums px-2 py-2 text-center">
                              {formatINR(
                                isFull ? (stat?.fullRevenue ?? 0) : (stat?.halfRevenue ?? 0)
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
