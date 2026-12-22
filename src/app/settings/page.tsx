"use client";

import { AccessManagerCard } from "@/components/AccessManagerCard";
import { LedgerPageWrapper } from "@/components/LedgerPageWrapper";
import { SettingsClient } from "@/components/SettingsClient";

export default function SettingsPage() {
  return (
    <LedgerPageWrapper>
      {(data) => (
        <div className="space-y-6">
          {data.user?.role === "owner" && <AccessManagerCard />}
          <SettingsClient mode={data.mode} initialSettings={data.settings} />
        </div>
      )}
    </LedgerPageWrapper>
  );
}
