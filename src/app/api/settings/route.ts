import { NextResponse } from "next/server";
import { requireApprovedSession } from "@/lib/auth-guard";
import { getSettings, getStorageMode, updateSettings } from "@/lib/repository";
import { updateSettingsSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const guard = await requireApprovedSession();
  if (!guard.ok) return guard.response;

  try {
    const settings = await getSettings();
    return NextResponse.json({ mode: getStorageMode(), settings });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load settings." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const guard = await requireApprovedSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid settings.", details: parsed.error.flatten() }, { status: 400 });
    }
    const settings = await updateSettings(parsed.data);
    return NextResponse.json({ settings });
  } catch (error) {
    console.error("PATCH /api/settings error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update settings." },
      { status: 500 }
    );
  }
}
