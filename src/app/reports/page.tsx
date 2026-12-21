import { AppShell } from "@/components/AppShell";
import { ReportsClient } from "@/components/ReportsClient";
import { getSettings, getStorageMode, listWeeks } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const [settings, weeks] = await Promise.all([getSettings(), listWeeks()]);
  const mode = getStorageMode();

  return (
    <AppShell mode={mode} businessName={settings.businessName}>
      <ReportsClient settings={settings} weeks={weeks} />
    </AppShell>
  );
}
