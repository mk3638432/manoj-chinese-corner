"use client";

import { LedgerPageWrapper } from "@/components/LedgerPageWrapper";
import { ReportsClient } from "@/components/ReportsClient";

export default function ReportsPage() {
  return (
    <LedgerPageWrapper>
      {(data) => <ReportsClient settings={data.settings} weeks={data.weeks} />}
    </LedgerPageWrapper>
  );
}
