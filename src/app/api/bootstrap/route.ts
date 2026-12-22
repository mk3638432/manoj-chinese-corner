import { NextResponse } from "next/server";
import { getSettings, getStorageMode, listWeeks } from "@/lib/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [settings, weeks] = await Promise.all([getSettings(), listWeeks()]);
    return NextResponse.json({
      mode: getStorageMode(),
      settings,
      weeks,
    });
  } catch (error) {
    console.error("GET /api/bootstrap error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load ledger data." },
      { status: 500 }
    );
  }
}
