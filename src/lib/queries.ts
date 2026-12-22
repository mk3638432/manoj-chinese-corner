"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AccessUser } from "./access-models";
import type { AppSettings, StorageMode, WeekRecord } from "./types";

export interface LedgerData {
  mode: StorageMode;
  settings: AppSettings;
  weeks: WeekRecord[];
  user?: AccessUser;
  pendingCount?: number;
}

export const LEDGER_QUERY_KEY = ["ledger"] as const;

export async function fetchLedgerData(): Promise<LedgerData> {
  const res = await fetch("/api/bootstrap", { cache: "no-store" });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to load ledger data.");
  }
  return data as LedgerData;
}

export function useLedgerData(initialData?: LedgerData) {
  return useQuery({
    queryKey: LEDGER_QUERY_KEY,
    queryFn: fetchLedgerData,
    initialData,
  });
}

export function useLedgerCacheUpdater() {
  const queryClient = useQueryClient();

  return {
    upsertWeek(week: WeekRecord) {
      queryClient.setQueryData<LedgerData>(LEDGER_QUERY_KEY, (old) => {
        if (!old) return old;
        const exists = old.weeks.some((w) => w.id === week.id);
        const nextWeeks = exists
          ? old.weeks.map((w) => (w.id === week.id ? week : w))
          : [...old.weeks, week];
        nextWeeks.sort((a, b) => b.weekStartDate.localeCompare(a.weekStartDate));
        return { ...old, weeks: nextWeeks };
      });
    },
    updateSettings(settings: AppSettings) {
      queryClient.setQueryData<LedgerData>(LEDGER_QUERY_KEY, (old) => {
        if (!old) return old;
        return { ...old, settings };
      });
    },
    invalidate() {
      return queryClient.invalidateQueries({ queryKey: LEDGER_QUERY_KEY });
    },
  };
}
