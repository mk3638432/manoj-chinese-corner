"use client";

import { useState } from "react";
import { Loader2, UserCheck } from "lucide-react";
import type {
  AttendanceStatus,
  FixedCostTemplate,
  WeekRecord,
} from "@/lib/types";
import { cn, formatINR, formatTinyDate, getTodayIST } from "@/lib/utils";

interface AttendanceCardProps {
  week: WeekRecord;
  fixedCostTemplates: FixedCostTemplate[];
  onSetAttendance: (payload: {
    staffKey: string;
    date: string;
    status: AttendanceStatus;
  }) => Promise<void>;
}

const STATUS_STYLES: Record<AttendanceStatus, string> = {
  present: "border-emerald-200 bg-emerald-50 text-emerald-800",
  shop_leave: "border-amber-300 bg-amber-100 text-amber-900",
  self_leave: "border-rose-300 bg-rose-100 text-rose-800",
};

export function AttendanceCard({
  week,
  fixedCostTemplates,
  onSetAttendance,
}: AttendanceCardProps) {
  const [busyCell, setBusyCell] = useState<string | null>(null);
  const disabled = week.status === "closed";
  const todayISO = getTodayIST();

  const dailyStaff = fixedCostTemplates
    .filter((t) => t.period === "daily" && t.includeInWeekly)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (dailyStaff.length === 0) return null;

  async function handleChange(
    staffKey: string,
    date: string,
    status: AttendanceStatus
  ) {
    if (disabled) return;
    const cellKey = `${staffKey}_${date}`;
    setBusyCell(cellKey);
    try {
      await onSetAttendance({ staffKey, date, status });
    } finally {
      setBusyCell(null);
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-col gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800">
            <UserCheck className="h-4 w-4 text-emerald-600" />
            Staff Attendance &amp; Auto-Salary
          </h3>
          <p className="text-[11px] text-slate-500">
            Choose each day&apos;s status from the dropdown — salary reduces automatically
            inside Fixed Costs
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700">
            Present = 100%
          </span>
          <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-amber-900">
            Our Side = 50% cut
          </span>
          <span className="rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-rose-800">
            Self Leave = 100% cut
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-100 bg-white text-slate-500">
              <th className="sticky left-0 z-10 bg-white px-4 py-2.5 text-left font-semibold">
                Staff / Rate
              </th>
              {week.dailyEntries.map((d) => {
                const isToday = d.date === todayISO;
                return (
                  <th
                    key={d.date}
                    className={cn(
                      "px-1.5 py-2.5 text-center font-semibold",
                      isToday && "text-sky-700"
                    )}
                  >
                    {formatTinyDate(d.date).split(",")[0]}
                    <span className="block text-[10px] font-normal opacity-80">
                      {d.date.slice(8, 10)}
                      {isToday ? " • Today" : ""}
                    </span>
                  </th>
                );
              })}
              <th className="px-4 py-2.5 text-right font-semibold">Auto Salary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {dailyStaff.map((staff) => {
              const staffMap = week.attendance?.[staff.key] ?? {};
              const fcItem = week.fixedCosts.find((fc) => fc.key === staff.key);
              const templateRate = Number(staff.rate) || 0;
              const daysCount = Math.max(1, week.dailyEntries.length);

              // Match backend effective rate: per-week override rate > template rate > overridden weekly ÷ days
              const rate =
                fcItem?.dailyRateOverride && fcItem.dailyRateOverride > 0
                  ? fcItem.dailyRateOverride
                  : templateRate > 0
                    ? templateRate
                    : fcItem && fcItem.amount > 0
                      ? Math.round(fcItem.amount / daysCount)
                      : 0;

              let presentDays = 0;
              let shopLeaves = 0;
              let selfLeaves = 0;

              for (const d of week.dailyEntries) {
                const st = staffMap[d.date] ?? "present";
                if (st === "present") presentDays += 1;
                else if (st === "shop_leave") shopLeaves += 1;
                else selfLeaves += 1;
              }

              const fullSalary = rate * week.dailyEntries.length;
              const autoSalary = Math.round(
                presentDays * rate + shopLeaves * rate * 0.5
              );
              const deducted = Math.max(0, fullSalary - autoSalary);

              return (
                <tr key={staff.key} className="hover:bg-slate-50/50">
                  <td className="sticky left-0 z-10 bg-white px-4 py-3">
                    <p className="font-semibold text-slate-900">
                      {staff.weeklyLabel || staff.name}
                    </p>
                    <p className="tabular-nums text-[10px] text-slate-500">
                      {rate > 0 ? `${formatINR(rate)}/day` : "No daily rate set"}
                    </p>
                  </td>
                  {week.dailyEntries.map((d) => {
                    const st: AttendanceStatus = staffMap[d.date] ?? "present";
                    const cellKey = `${staff.key}_${d.date}`;
                    const isBusy = busyCell === cellKey;
                    return (
                      <td key={d.date} className="p-1.5 text-center">
                        <div className="relative mx-auto w-[104px]">
                          <select
                            disabled={disabled || isBusy}
                            value={st}
                            onChange={(e) =>
                              handleChange(
                                staff.key,
                                d.date,
                                e.target.value as AttendanceStatus
                              )
                            }
                            aria-label={`${staff.weeklyLabel || staff.name} attendance on ${d.date}`}
                            className={cn(
                              "w-full rounded-lg border px-1.5 py-1.5 text-[11px] font-semibold focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:opacity-60",
                              STATUS_STYLES[st]
                            )}
                          >
                            <option value="present">Present (100%)</option>
                            <option value="shop_leave">Our Side (50%)</option>
                            <option value="self_leave">Self (0%)</option>
                          </select>
                          {isBusy && (
                            <Loader2 className="pointer-events-none absolute right-1.5 top-2 h-3 w-3 animate-spin text-slate-600" />
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <p className="tabular-nums text-sm font-bold text-slate-900">
                      {rate > 0 ? formatINR(autoSalary) : "—"}
                    </p>
                    {deducted > 0 ? (
                      <p className="tabular-nums text-[10px] font-semibold text-rose-600">
                        -{formatINR(deducted)} cut
                      </p>
                    ) : rate > 0 ? (
                      <p className="text-[10px] font-medium text-emerald-700">
                        Full week
                      </p>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
