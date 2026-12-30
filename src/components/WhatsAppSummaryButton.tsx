"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle, X } from "lucide-react";
import type { FixedCostTemplate, WeekRecord } from "@/lib/types";
import { formatINR, formatShortDate, getTodayIST } from "@/lib/utils";

interface WhatsAppSummaryButtonProps {
  businessName: string;
  week: WeekRecord;
  fixedCostTemplates: FixedCostTemplate[];
}

export function WhatsAppSummaryButton({
  businessName,
  week,
  fixedCostTemplates,
}: WhatsAppSummaryButtonProps) {
  const todayISO = getTodayIST();
  const initialDate =
    week.dailyEntries.find((d) => d.date === todayISO)?.date ??
    week.dailyEntries[0]?.date ??
    week.weekStartDate;

  const [open, setOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [copied, setCopied] = useState(false);

  const day = week.dailyEntries.find((d) => d.date === selectedDate);
  const dayExpenses = week.variableExpenses.filter((e) => e.date === selectedDate);
  const dayExpTotal = dayExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const dayFixedPaid = (week.fixedCostPayments ?? []).filter(
    (p) => p.date === selectedDate
  );

  // Build itemized sales count summary for selected day
  const soldLines: string[] = [];
  if (day) {
    for (const m of week.menuSnapshot) {
      const f = Number(day.fullSales?.[m.code] ?? 0) || 0;
      const h = Number(day.halfSales?.[m.code] ?? 0) || 0;
      if (f > 0 || h > 0) {
        soldLines.push(
          `  • ${m.code}: ${f > 0 ? `${f}F` : ""}${f > 0 && h > 0 ? " " : ""}${h > 0 ? `${h}H` : ""}`
        );
      }
    }
  }

  // Staff attendance lines for selected day
  const dailyStaff = fixedCostTemplates.filter(
    (t) => t.period === "daily" && t.includeInWeekly
  );
  const staffLines = dailyStaff.map((s) => {
    const st = week.attendance?.[s.key]?.[selectedDate] ?? "present";
    const label =
      st === "present"
        ? "Present (100%)"
        : st === "shop_leave"
          ? "Our Side Leave (50%)"
          : "Self Leave (0%)";
    return `  • ${s.weeklyLabel || s.name}: ${label}`;
  });

  const rev = day?.totalRevenue ?? 0;
  const online = day?.onlineRevenue ?? 0;
  const cash = day?.cashRevenue ?? 0;
  const netCashFlow = rev - dayExpTotal;

  const summaryText = [
    `*${businessName} — Daily Closing*`,
    `📅 ${formatShortDate(selectedDate)}`,
    ``,
    `💰 *Revenue:* ${formatINR(rev)}`,
    `  • UPI / Online: ${formatINR(online)}`,
    `  • Cash: ${formatINR(cash)}`,
    ``,
    `🧾 *Variable Expenses:* ${formatINR(dayExpTotal)}`,
    ...(dayExpenses.length > 0
      ? dayExpenses.map(
          (e) =>
            `  • ${e.categoryName}: ${formatINR(e.amount)}${e.note ? ` (${e.note})` : ""}`
        )
      : [`  • None logged`]),
    ...(dayFixedPaid.length > 0
      ? [
          ``,
          `💸 *Fixed Payments Given:*`,
          ...dayFixedPaid.map(
            (p) =>
              `  • ${p.fixedCostName}: ${formatINR(p.amount)}${p.note ? ` (${p.note})` : ""}`
          ),
        ]
      : []),
    ``,
    `📊 *Day Net (Sales − Var Exp):* ${formatINR(netCashFlow, { accountingNegative: true })}`,
    ...(soldLines.length > 0 ? [``, `🍜 *Items Logged:*`, ...soldLines] : []),
    ...(staffLines.length > 0 ? [``, `👥 *Staff:*`, ...staffLines] : []),
  ].join("\n");

  async function handleCopy() {
    await navigator.clipboard.writeText(summaryText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const waHref = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSelectedDate(
            week.dailyEntries.find((d) => d.date === getTodayIST())?.date ??
              week.dailyEntries[0]?.date ??
              week.weekStartDate
          );
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
        title="Share daily closing summary to WhatsApp"
      >
        <MessageCircle className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Day Summary</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-emerald-600 px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4" />
                <h3 className="text-sm font-bold">Daily Closing Summary</h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-600">
                  Pick Day:
                </label>
                <select
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                >
                  {week.dailyEntries.map((d) => (
                    <option key={d.date} value={d.date}>
                      {formatShortDate(d.date)}
                      {d.date === todayISO ? " (Today)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-800">
                {summaryText}
              </pre>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Text
                    </>
                  )}
                </button>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Send on WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
