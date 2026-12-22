import { AppShell } from "@/components/AppShell";
import { BalanceSheetClient } from "@/components/BalanceSheetClient";
import { getSettings, getStorageMode, listWeeks } from "@/lib/repository";
import { getSundayOfWeek, getTodayIST } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const params = await searchParams;
  const [settings, weeks] = await Promise.all([getSettings(), listWeeks()]);
  const mode = getStorageMode();

  // Default to the current IST Sunday–Saturday week (not a future pre-created week)
  const currentWeekStart = getSundayOfWeek(getTodayIST());
  const currentWeek =
    weeks.find((w) => w.weekStartDate === currentWeekStart) ??
    weeks.find((w) => w.weekStartDate <= currentWeekStart) ??
    weeks[0];

  return (
    <AppShell mode={mode} businessName={settings.businessName}>
      <BalanceSheetClient
        initialSettings={settings}
        initialWeeks={weeks}
        initialWeekId={params.week ?? currentWeek?.id}
      />
    </AppShell>
  );
}
