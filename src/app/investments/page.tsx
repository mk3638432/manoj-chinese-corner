"use client";

import { InvestmentsClient } from "@/components/InvestmentsClient";
import { LedgerPageWrapper } from "@/components/LedgerPageWrapper";

export default function InvestmentsPage() {
  return (
    <LedgerPageWrapper>
      {(data) => (
        <InvestmentsClient initialSettings={data.settings} weeks={data.weeks} />
      )}
    </LedgerPageWrapper>
  );
}
