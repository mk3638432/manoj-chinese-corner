import { NextResponse } from "next/server";
import { requireApprovedSession } from "@/lib/auth-guard";
import { computeWeekSummary } from "@/lib/calculations";
import { createWeek, getSettings, getStorageMode, listWeeks } from "@/lib/repository";
import { createWeekSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const guard = await requireApprovedSession();
  if (!guard.ok) return guard.response;

  try {
    const [settings, weeks] = await Promise.all([getSettings(), listWeeks()]);
    return NextResponse.json({
      mode: getStorageMode(),
      settings,
      weeks: weeks.map((week) => ({
        week,
        summary: computeWeekSummary(week, settings.variableCategories),
      })),
    });
  } catch (error) {
    console.error("GET /api/weeks error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load weeks." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const guard = await requireApprovedSession();
  if (!guard.ok) return guard.response;

  try {
    const body = await req.json();
    const parsed = createWeekSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid week date.", details: parsed.error.flatten() }, { status: 400 });
    }
    const week = await createWeek(parsed.data.weekStartDate);
    return NextResponse.json({ week }, { status: 201 });
  } catch (error) {
    console.error("POST /api/weeks error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create week." },
      { status: 500 }
    );
  }
}
