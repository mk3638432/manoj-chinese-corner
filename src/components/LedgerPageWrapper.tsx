"use client";

import { AppShell } from "./AppShell";
import { AuthGate } from "./AuthGate";
import { useLedgerData, type LedgerData } from "@/lib/queries";

interface LedgerPageWrapperProps {
  children: (data: LedgerData) => React.ReactNode;
}

function AuthenticatedLedgerContent({ children }: LedgerPageWrapperProps) {
  const { data, isLoading, isError, error, refetch } = useLedgerData();

  if (isError && !data) {
    return (
      <AppShell mode="mongodb" businessName="Manoj Chinese Corner">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="text-sm font-semibold text-rose-800">
            Could not load ledger data
          </p>
          <p className="mt-1 text-xs text-rose-600">
            {error instanceof Error ? error.message : "Unknown error"}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      </AppShell>
    );
  }

  if (isLoading || !data) {
    return (
      <AppShell mode="mongodb" businessName="Manoj Chinese Corner">
        <div className="space-y-5">
          <div className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      mode={data.mode}
      businessName={data.settings.businessName}
      userEmail={data.user?.email}
      pendingCount={data.pendingCount}
    >
      {children(data)}
    </AppShell>
  );
}

export function LedgerPageWrapper({ children }: LedgerPageWrapperProps) {
  return (
    <AuthGate>
      <AuthenticatedLedgerContent>{children}</AuthenticatedLedgerContent>
    </AuthGate>
  );
}
