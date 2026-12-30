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

const NEXT_STATUS: Record<AttendanceStatus, AttendanceStatus> = {
  present: "shop_leave",
  shop_leave: "self_leave",
  self_leave: "present",
};

const STATUS_META: Record<
  AttendanceStatus,
  { short: string; label: string; className: string }
> = {
  present: {
    short: "P",
    label: "Present (100% pay)",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
  },
  shop_leave: {
    short: "O · 50%",
    label: "Leave from our side (50% salary deducted)",
    className:
      "border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200",
  },
  self_leave: {
    short: "S · 0%",
    label: "Employee self leave (100% salary deducted)",
    className:
      "border-rose-300 bg-rose-100 text-rose-800 hover:bg-rose-200",
  },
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

  async function cycleStatus(staffKey: string, date: string, current: AttendanceStatus) {
    if (disabled) return;
    const cellKey = `${staffKey}_${date}`;
    setBusyCell(cellKey);
    try {
      await onSetAttendance({
        staffKey,
        date,
        status: NEXT_STATUS[current],
      });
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
            Tap any day to cycle status — salary reduces automatically inside Fixed Costs
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700">
            P = Present (100%)
          </span>
          <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-amber-900">
            O = Our Side Leave (50% cut)
          </span>
          <span className="rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-rose-800">
            S = Self Leave (100% cut)
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-xs">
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
                      {isToday ? " •" : ""}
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
              const rate = Number(staff.rate) || 0;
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
                    const meta = STATUS_META[st];
                    const cellKey = `${staff.key}_${d.date}`;
                    const isBusy = busyCell === cellKey;
                    return (
                      <td key={d.date} className="p-1.5 text-center">
                        <button
                          type="button"
                          disabled={disabled || isBusy}
                          onClick={() => cycleStatus(staff.key, d.date, st)}
                          title={`${formatTinyDate(d.date)} — ${meta.label}. Click to change.`}
                          className={cn(
                            "mx-auto flex h-9 w-16 items-center justify-center rounded-xl border text-[11px] font-bold transition-colors disabled:opacity-50",
                            meta.className
                          )}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            meta.short
                          )}
                        </button>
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
