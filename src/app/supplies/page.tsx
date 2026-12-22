"use client";

import { LedgerPageWrapper } from "@/components/LedgerPageWrapper";
import { SuppliesClient } from "@/components/SuppliesClient";

export default function SuppliesPage() {
  return (
    <LedgerPageWrapper>
      {(data) => <SuppliesClient initialSettings={data.settings} />}
    </LedgerPageWrapper>
  );
}
