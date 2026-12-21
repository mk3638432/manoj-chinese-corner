import { AppShell } from "@/components/AppShell";
import { BalanceSheetClient } from "@/components/BalanceSheetClient";
import { getSettings, getStorageMode, listWeeks } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const params = await searchParams;
  const [settings, weeks] = await Promise.all([getSettings(), listWeeks()]);
  const mode = getStorageMode();

  return (
    <AppShell mode={mode} businessName={settings.businessName}>
      <BalanceSheetClient
        initialSettings={settings}
        initialWeeks={weeks}
        initialWeekId={params.week}
      />
    </AppShell>
  );
}
