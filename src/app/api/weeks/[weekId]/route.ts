import { NextResponse } from "next/server";
import { requireApprovedSession } from "@/lib/auth-guard";
import { computeWeekSummary } from "@/lib/calculations";
import {
  addFixedCostPayment,
  addVariableExpense,
  deleteFixedCostPayment,
  deleteVariableExpense,
  deleteWeek,
  getSettings,
  getWeekById,
  redoWeekChange,
  saveDailyItemSales,
  saveDailyRevenue,
  setStaffAttendance,
  setVariableCategoryTotal,
  syncWeekMenuFromSettings,
  toggleWeekStatus,
  undoWeekChange,
  updateFixedCostItem,
} from "@/lib/repository";
import {
  addFixedCostPaymentSchema,
  addVariableExpenseSchema,
  dailyRevenueSchema,
  itemSalesUpdateSchema,
  setAttendanceSchema,
  setVariableCategoryTotalSchema,
  updateFixedCostSchema,
} from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ weekId: string }> }
) {
  const guard = await requireApprovedSession();
  if (!guard.ok) return guard.response;

  try {
    const { weekId } = await context.params;
    const [settings, week] = await Promise.all([getSettings(), getWeekById(weekId)]);
    if (!week) {
      return NextResponse.json({ error: "Week not found." }, { status: 404 });
    }
    return NextResponse.json({
      week,
      summary: computeWeekSummary(week, settings.variableCategories),
    });
  } catch (error) {
    console.error("GET /api/weeks/[weekId] error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load week." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ weekId: string }> }
) {
  const guard = await requireApprovedSession();
  if (!guard.ok) return guard.response;

  try {
    const { weekId } = await context.params;
    const body = await req.json();
    const settings = await getSettings();
    let result;

    switch (body?.action) {
      case "revenue": {
        const parsed = dailyRevenueSchema.safeParse(body.payload);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid revenue input.", details: parsed.error.flatten() }, { status: 400 });
        }
        result = await saveDailyRevenue(weekId, parsed.data);
        break;
      }
      case "itemSales": {
        const parsed = itemSalesUpdateSchema.safeParse(body.payload);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid item sales input.", details: parsed.error.flatten() }, { status: 400 });
        }
        result = await saveDailyItemSales(weekId, parsed.data);
        break;
      }
      case "addExpense": {
        const parsed = addVariableExpenseSchema.safeParse(body.payload);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid expense input.", details: parsed.error.flatten() }, { status: 400 });
        }
        result = await addVariableExpense(weekId, parsed.data);
        break;
      }
      case "deleteExpense": {
        const expenseId = String(body.payload?.expenseId ?? "");
        if (!expenseId) {
          return NextResponse.json({ error: "expenseId is required." }, { status: 400 });
        }
        result = await deleteVariableExpense(weekId, expenseId);
        break;
      }
      case "setCategoryTotal": {
        const parsed = setVariableCategoryTotalSchema.safeParse(body.payload);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid category total input.", details: parsed.error.flatten() }, { status: 400 });
        }
        result = await setVariableCategoryTotal(weekId, parsed.data);
        break;
      }
      case "updateFixedCost": {
        const parsed = updateFixedCostSchema.safeParse(body.payload);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid fixed cost input.", details: parsed.error.flatten() }, { status: 400 });
        }
        result = await updateFixedCostItem(weekId, parsed.data);
        break;
      }
      case "addFixedPayment": {
        const parsed = addFixedCostPaymentSchema.safeParse(body.payload);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid payment input.", details: parsed.error.flatten() }, { status: 400 });
        }
        result = await addFixedCostPayment(weekId, parsed.data);
        break;
      }
      case "deleteFixedPayment": {
        const paymentId = String(body.payload?.paymentId ?? "");
        if (!paymentId) {
          return NextResponse.json({ error: "paymentId is required." }, { status: 400 });
        }
        result = await deleteFixedCostPayment(weekId, paymentId);
        break;
      }
      case "setAttendance": {
        const parsed = setAttendanceSchema.safeParse(body.payload);
        if (!parsed.success) {
          return NextResponse.json({ error: "Invalid attendance input.", details: parsed.error.flatten() }, { status: 400 });
        }
        result = await setStaffAttendance(weekId, parsed.data);
        break;
      }
      case "toggleStatus": {
        result = await toggleWeekStatus(weekId);
        break;
      }
      case "syncMenu": {
        result = await syncWeekMenuFromSettings(weekId);
        break;
      }
      case "undo": {
        result = await undoWeekChange(weekId);
        break;
      }
      case "redo": {
        result = await redoWeekChange(weekId);
        break;
      }
      default:
        return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }

    return NextResponse.json({
      week: result.week,
      nextWeek: "nextWeek" in result ? result.nextWeek : undefined,
      actionLabel: result.actionLabel,
      summary: computeWeekSummary(result.week, settings.variableCategories),
    });
  } catch (error) {
    console.error("PATCH /api/weeks/[weekId] error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update week." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ weekId: string }> }
) {
  const guard = await requireApprovedSession();
  if (!guard.ok) return guard.response;

  try {
    const { weekId } = await context.params;
    await deleteWeek(weekId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/weeks/[weekId] error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to delete week." },
      { status: 500 }
    );
  }
}
