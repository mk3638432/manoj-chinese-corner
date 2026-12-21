import { AppShell } from "@/components/AppShell";
import { SettingsClient } from "@/components/SettingsClient";
import { getSettings, getStorageMode } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getSettings();
  const mode = getStorageMode();

  return (
    <AppShell mode={mode} businessName={settings.businessName}>
      <SettingsClient mode={mode} initialSettings={settings} />
    </AppShell>
  );
}
