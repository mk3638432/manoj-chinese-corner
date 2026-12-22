"use client";

import { LedgerPageWrapper } from "@/components/LedgerPageWrapper";
import { SettingsClient } from "@/components/SettingsClient";

export default function SettingsPage() {
  return (
    <LedgerPageWrapper>
      {(data) => (
        <SettingsClient mode={data.mode} initialSettings={data.settings} />
      )}
    </LedgerPageWrapper>
  );
}
