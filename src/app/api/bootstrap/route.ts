import { NextResponse } from "next/server";
import { countPendingUsers } from "@/lib/access";
import { requireApprovedSession } from "@/lib/auth-guard";
import { getSettings, getStorageMode, listWeeks } from "@/lib/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  const guard = await requireApprovedSession();
  if (!guard.ok) return guard.response;

  try {
    const [settings, weeks, pendingCount] = await Promise.all([
      getSettings(),
      listWeeks(),
      guard.user.role === "owner" ? countPendingUsers() : Promise.resolve(0),
    ]);
    return NextResponse.json({
      mode: getStorageMode(),
      settings,
      weeks,
      user: guard.user,
      pendingCount,
    });
  } catch (error) {
    console.error("GET /api/bootstrap error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load ledger data." },
      { status: 500 }
    );
  }
}
