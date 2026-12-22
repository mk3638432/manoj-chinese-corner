"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { BalanceSheetClient } from "@/components/BalanceSheetClient";
import { LedgerPageWrapper } from "@/components/LedgerPageWrapper";

function HomeContent() {
  const searchParams = useSearchParams();
  const weekId = searchParams.get("week") ?? undefined;

  return (
    <LedgerPageWrapper>
      {(data) => (
        <BalanceSheetClient
          initialSettings={data.settings}
          initialWeeks={data.weeks}
          initialWeekId={weekId}
        />
      )}
    </LedgerPageWrapper>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  );
}
