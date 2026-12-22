"use client";

import { useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import type { ComputedWeekSummary, DailyEntry, WeekRecord } from "@/lib/types";
import { cn, formatINR, formatShortDate, getTodayIST } from "@/lib/utils";

interface RevenueSectionProps {
  week: WeekRecord;
  summary: ComputedWeekSummary;
  onSaveDay: (payload: {
    date: string;
    totalRevenue: number;
    onlineRevenue: number;
    cashRevenue: number;
  }) => Promise<void>;
}

type InputMode = "total-online" | "cash-online";

export function RevenueSection({ week, summary, onSaveDay }: RevenueSectionProps) {
  const [inputMode, setInputMode] = useState<InputMode>("total-online");
  const [drafts, setDrafts] = useState<Record<string, { a: string; b: string }>>({});
  const [savingDate, setSavingDate] = useState<string | null>(null);
  const [savedDate, setSavedDate] = useState<string | null>(null);

  const disabled = week.status === "closed";
  const todayISO = getTodayIST();

  function getItemizedForDay(day: DailyEntry): number {
    return week.menuSnapshot.reduce((sum, item) => {
      const f = Number(day.fullSales?.[item.code] ?? 0) || 0;
      const h = Number(day.halfSales?.[item.code] ?? 0) || 0;
      return sum + f * item.fullPrice + h * item.halfPrice;
    }, 0);
  }

  function getValues(day: DailyEntry) {
    const draft = drafts[day.date];
    if (draft) {
      const numA = Math.max(0, Math.round(Number(draft.a) || 0));
      const numB = Math.max(0, Math.round(Number(draft.b) || 0));
      if (inputMode === "total-online") {
        return {
          fieldA: draft.a,
          fieldB: draft.b,
          totalRevenue: numA,
          onlineRevenue: numB,
          cashRevenue: Math.max(0, numA - numB),
          dirty: true,
        };
      }
      return {
        fieldA: draft.a,
        fieldB: draft.b,
        cashRevenue: numA,
        onlineRevenue: numB,
        totalRevenue: numA + numB,
        dirty: true,
      };
    }

    return {
      fieldA: String(inputMode === "total-online" ? day.totalRevenue : day.cashRevenue),
      fieldB: String(day.onlineRevenue),
      totalRevenue: day.totalRevenue,
      onlineRevenue: day.onlineRevenue,
      cashRevenue: day.cashRevenue,
      dirty: false,
    };
  }

  function handleFieldChange(day: DailyEntry, field: "a" | "b", val: string) {
    const current = getValues(day);
    setDrafts((prev) => ({
      ...prev,
      [day.date]: {
        a: field === "a" ? val : current.fieldA,
        b: field === "b" ? val : current.fieldB,
      },
    }));
  }

  function switchMode(next: InputMode) {
    setDrafts({});
    setInputMode(next);
  }

  async function saveRow(day: DailyEntry) {
    const v = getValues(day);
    setSavingDate(day.date);
    try {
      await onSaveDay({
        date: day.date,
        totalRevenue: v.totalRevenue,
        onlineRevenue: v.onlineRevenue,
        cashRevenue: v.cashRevenue,
      });
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[day.date];
        return copy;
      });
      setSavedDate(day.date);
      setTimeout(() => setSavedDate((cur) => (cur === day.date ? null : cur)), 1800);
    } finally {
      setSavingDate(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Daily Revenue Entry</h3>
          <p className="text-xs text-slate-500">
            {inputMode === "total-online"
              ? "Matches your spreadsheet: enter Total & Online — Cash calculates automatically."
              : "Quick night closing: enter Cash & Online — Total calculates automatically."}
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => switchMode("total-online")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              inputMode === "total-online"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            Total &amp; Online → Cash
          </button>
          <button
            type="button"
            onClick={() => switchMode("cash-online")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              inputMode === "cash-online"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            Cash &amp; Online → Total
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr className="bg-sky-600 text-left text-xs font-semibold uppercase tracking-wide text-white">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">
                  {inputMode === "total-online" ? "Total Revenue (₹)" : "Cash (₹)"}
                </th>
                <th className="px-4 py-3 text-right">Online / UPI (₹)</th>
                <th className="px-4 py-3 text-right">
                  {inputMode === "total-online" ? "Cash (Auto)" : "Total (Auto)"}
                </th>
                <th className="px-4 py-3 text-right">Itemized Sales</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {week.dailyEntries.map((day) => {
                const v = getValues(day);
                const itemized = getItemizedForDay(day);
                const gap = v.totalRevenue - itemized;
                const isSaving = savingDate === day.date;
                const isSaved = savedDate === day.date;
                const isToday = day.date === todayISO;

                return (
                  <tr
                    key={day.date}
                    className={cn(
                      "hover:bg-slate-50/70",
                      isToday && "bg-sky-50/50"
                    )}
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      <span className="inline-flex items-center gap-2">
                        {formatShortDate(day.date)}
                        {isToday && (
                          <span className="rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                            Today
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-right">
                      <input
                        type="number"
                        min={0}
                        disabled={disabled}
                        value={v.fieldA}
                        onChange={(e) => handleFieldChange(day, "a", e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && v.dirty) saveRow(day);
                        }}
                        className="tabular-nums w-28 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-right text-sm font-medium text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none disabled:opacity-60"
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <input
                        type="number"
                        min={0}
                        disabled={disabled}
                        value={v.fieldB}
                        onChange={(e) => handleFieldChange(day, "b", e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && v.dirty) saveRow(day);
                        }}
                        className="tabular-nums w-28 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-right text-sm font-medium text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none disabled:opacity-60"
                      />
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-semibold text-slate-800">
                      {formatINR(
                        inputMode === "total-online" ? v.cashRevenue : v.totalRevenue
                      )}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right">
                      <span className="text-slate-700">{formatINR(itemized)}</span>
                      {v.totalRevenue > 0 && gap !== 0 && (
                        <span className="ml-2 inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                          {gap > 0 ? `+${formatINR(gap)}` : formatINR(gap)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <div className="inline-flex items-center gap-1">
                        {v.dirty && !isSaving && (
                          <button
                            type="button"
                            onClick={() =>
                              setDrafts((prev) => {
                                const copy = { ...prev };
                                delete copy[day.date];
                                return copy;
                              })
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            title="Cancel changes"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={disabled || !v.dirty || isSaving}
                          onClick={() => saveRow(day)}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                            isSaved
                              ? "bg-emerald-50 text-emerald-700"
                              : v.dirty
                                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                : "bg-slate-100 text-slate-400"
                          )}
                        >
                          {isSaving ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : isSaved ? (
                            <>
                              <Check className="h-3.5 w-3.5" /> Saved
                            </>
                          ) : (
                            "Save"
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                <td className="px-4 py-3">TOTAL</td>
                <td className="tabular-nums px-4 py-3 text-right">
                  {formatINR(
                    inputMode === "total-online"
                      ? summary.totalRevenue
                      : summary.totalCashRevenue
                  )}
                </td>
                <td className="tabular-nums px-4 py-3 text-right">
                  {formatINR(summary.totalOnlineRevenue)}
                </td>
                <td className="tabular-nums px-4 py-3 text-right">
                  {formatINR(
                    inputMode === "total-online"
                      ? summary.totalCashRevenue
                      : summary.totalRevenue
                  )}
                </td>
                <td className="tabular-nums px-4 py-3 text-right">
                  {formatINR(summary.totalItemizedRevenue)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
