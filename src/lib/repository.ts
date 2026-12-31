import fs from "fs/promises";
import path from "path";
import { connectMongo, isMongoConfigured } from "./mongodb";
import {
  SettingsModel,
  WeekModel,
  type SettingsDoc,
  type StoredHistoryEntry,
  type WeekDoc,
  type WeekSnapshotState,
} from "./models";
import {
  buildBlankWeekFromSettings,
  createInitialSeedWeek,
  createInitialSettings,
  createInitialSupplyItems,
} from "./seed";
import type {
  AppSettings,
  AttendanceStatus,
  FixedCostPaymentEntry,
  StorageMode,
  VariableExpenseEntry,
  WeekHistoryMeta,
  WeekRecord,
} from "./types";
import { addDaysISO, formatINR, formatTinyDate, getSundayOfWeek, getTodayIST, makeId } from "./utils";

const MAX_HISTORY = 20;

declare global {
  // eslint-disable-next-line no-var
  var _mongoSeededOnce: boolean | undefined;
  // eslint-disable-next-line no-var
  var _lastEnsuredWeekDate: string | undefined;
}

type LocalWeekRecord = WeekRecord & {
  undoStack?: StoredHistoryEntry[];
  redoStack?: StoredHistoryEntry[];
};

interface LocalStore {
  settings: AppSettings;
  weeks: LocalWeekRecord[];
}

const LOCAL_STORE_PATH = path.join(process.cwd(), ".data", "local-store.json");

function captureSnapshot(week: WeekRecord): WeekSnapshotState {
  return {
    status: week.status,
    notes: week.notes ?? "",
    menuSnapshot: structuredClone(week.menuSnapshot),
    fixedCosts: structuredClone(week.fixedCosts),
    fixedCostPayments: structuredClone(week.fixedCostPayments ?? []),
    attendance: structuredClone(week.attendance ?? {}),
    variableExpenses: structuredClone(week.variableExpenses),
    dailyEntries: structuredClone(week.dailyEntries),
  };
}

function buildHistoryMeta(
  undoStack: StoredHistoryEntry[] = [],
  redoStack: StoredHistoryEntry[] = []
): WeekHistoryMeta {
  return {
    undoCount: undoStack.length,
    redoCount: redoStack.length,
    lastUndoLabel: undoStack.at(-1)?.label,
    lastRedoLabel: redoStack.at(-1)?.label,
  };
}

function toSettings(doc: SettingsDoc): AppSettings {
  return {
    id: doc._id,
    businessName: doc.businessName,
    currency: doc.currency,
    gasNote: doc.gasNote,
    menuItems: doc.menuItems,
    fixedCostTemplates: doc.fixedCostTemplates,
    variableCategories: doc.variableCategories,
    supplyItems: doc.supplyItems ?? createInitialSupplyItems(),
    investments: doc.investments ?? [],
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
  };
}

function toWeek(doc: WeekDoc): WeekRecord {
  const undoStack = doc.undoStack ?? [];
  const redoStack = doc.redoStack ?? [];
  return {
    id: doc._id,
    weekStartDate: doc.weekStartDate,
    weekEndDate: doc.weekEndDate,
    label: doc.label,
    status: doc.status,
    notes: doc.notes ?? "",
    menuSnapshot: doc.menuSnapshot,
    fixedCosts: doc.fixedCosts,
    fixedCostPayments: doc.fixedCostPayments ?? [],
    attendance: (doc.attendance ?? {}) as Record<string, Record<string, AttendanceStatus>>,
    variableExpenses: doc.variableExpenses,
    dailyEntries: doc.dailyEntries.map((d) => ({
      date: d.date,
      totalRevenue: d.totalRevenue ?? 0,
      onlineRevenue: d.onlineRevenue ?? 0,
      cashRevenue: d.cashRevenue ?? 0,
      fullSales: (d.fullSales ?? {}) as Record<string, number>,
      halfSales: (d.halfSales ?? {}) as Record<string, number>,
      note: d.note,
    })),
    history: buildHistoryMeta(undoStack, redoStack),
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
  };
}

function stripLocalWeek(w: LocalWeekRecord): WeekRecord {
  const { undoStack = [], redoStack = [], ...rest } = w;
  return {
    ...rest,
    history: buildHistoryMeta(undoStack, redoStack),
  };
}

async function readLocalStore(): Promise<LocalStore> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf-8");
    return JSON.parse(raw) as LocalStore;
  } catch {
    const settings = createInitialSettings();
    const initialWeek = createInitialSeedWeek(settings);
    const store: LocalStore = {
      settings,
      weeks: [{ ...initialWeek, undoStack: [], redoStack: [] }],
    };
    await writeLocalStore(store);
    return store;
  }
}

async function writeLocalStore(store: LocalStore): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_STORE_PATH), { recursive: true });
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(store, null, 2), "utf-8");
}

async function ensureMongoSeeded(): Promise<void> {
  await connectMongo();
  if (global._mongoSeededOnce) return;

  let settingsDoc = await SettingsModel.findById("default").lean();
  if (!settingsDoc) {
    const initial = createInitialSettings();
    await SettingsModel.create({
      _id: "default",
      businessName: initial.businessName,
      currency: initial.currency,
      gasNote: initial.gasNote,
      menuItems: initial.menuItems,
      fixedCostTemplates: initial.fixedCostTemplates,
      variableCategories: initial.variableCategories,
      supplyItems: initial.supplyItems,
    });
    settingsDoc = await SettingsModel.findById("default").lean();
  }

  const weekCount = await WeekModel.countDocuments();
  if (weekCount === 0 && settingsDoc) {
    const seedWeek = createInitialSeedWeek(toSettings(settingsDoc as SettingsDoc));
    await WeekModel.create({
      _id: seedWeek.id,
      weekStartDate: seedWeek.weekStartDate,
      weekEndDate: seedWeek.weekEndDate,
      label: seedWeek.label,
      status: seedWeek.status,
      notes: seedWeek.notes,
      menuSnapshot: seedWeek.menuSnapshot,
      fixedCosts: seedWeek.fixedCosts,
      fixedCostPayments: [],
      variableExpenses: seedWeek.variableExpenses,
      dailyEntries: seedWeek.dailyEntries,
      undoStack: [],
      redoStack: [],
    });
  }

  global._mongoSeededOnce = true;
}

export function getStorageMode(): StorageMode {
  return isMongoConfigured() ? "mongodb" : "local";
}

export async function getSettings(): Promise<AppSettings> {
  if (isMongoConfigured()) {
    await ensureMongoSeeded();
    const doc = await SettingsModel.findById("default").lean();
    if (!doc) throw new Error("Failed to load settings from MongoDB.");
    // Backfill supplyItems once for existing MongoDB documents created before this feature
    if ((doc as SettingsDoc).supplyItems === undefined) {
      const defaults = createInitialSupplyItems();
      const updated = await SettingsModel.findByIdAndUpdate(
        "default",
        { $set: { supplyItems: defaults } },
        { new: true }
      ).lean();
      if (updated) return toSettings(updated as SettingsDoc);
    }
    return toSettings(doc as SettingsDoc);
  }
  const store = await readLocalStore();
  if (!store.settings.supplyItems) {
    store.settings.supplyItems = createInitialSupplyItems();
    await writeLocalStore(store);
  }
  return store.settings;
}

export async function updateSettings(
  patch: Partial<
    Pick<
      AppSettings,
      | "businessName"
      | "menuItems"
      | "fixedCostTemplates"
      | "variableCategories"
      | "supplyItems"
      | "investments"
    >
  >
): Promise<AppSettings> {
  if (isMongoConfigured()) {
    await ensureMongoSeeded();
    const updated = await SettingsModel.findByIdAndUpdate(
      "default",
      { $set: patch },
      { new: true }
    ).lean();
    if (!updated) throw new Error("Failed to update settings.");
    return toSettings(updated as SettingsDoc);
  }

  const store = await readLocalStore();
  store.settings = {
    ...store.settings,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await writeLocalStore(store);
  return store.settings;
}

export async function ensureWeekForDate(anyDateInWeek: string): Promise<{ week: WeekRecord; created: boolean }> {
  const weekStartDate = getSundayOfWeek(anyDateInWeek);
  const weekEndDate = addDaysISO(weekStartDate, 6);
  const settings = await getSettings();

  if (isMongoConfigured()) {
    await ensureMongoSeeded();
    const existing = await WeekModel.findOne({ weekStartDate }).lean();
    if (existing) {
      return { week: toWeek(existing as WeekDoc), created: false };
    }
    const fresh = buildBlankWeekFromSettings(settings, weekStartDate, weekEndDate);
    try {
      await WeekModel.create({
        _id: fresh.id,
        weekStartDate: fresh.weekStartDate,
        weekEndDate: fresh.weekEndDate,
        label: fresh.label,
        status: fresh.status,
        notes: fresh.notes,
        menuSnapshot: fresh.menuSnapshot,
        fixedCosts: fresh.fixedCosts,
        fixedCostPayments: [],
        variableExpenses: fresh.variableExpenses,
        dailyEntries: fresh.dailyEntries,
        undoStack: [],
        redoStack: [],
      });
      return { week: { ...fresh, history: buildHistoryMeta([], []) }, created: true };
    } catch (err: unknown) {
      // Handle race condition if two requests try to auto-create the same week simultaneously
      const code = (err as { code?: number })?.code;
      if (code === 11000) {
        const refetched = await WeekModel.findOne({ weekStartDate }).lean();
        if (refetched) return { week: toWeek(refetched as WeekDoc), created: false };
      }
      throw err;
    }
  }

  const store = await readLocalStore();
  const existing = store.weeks.find((w) => w.weekStartDate === weekStartDate);
  if (existing) return { week: stripLocalWeek(existing), created: false };

  const fresh: LocalWeekRecord = {
    ...buildBlankWeekFromSettings(settings, weekStartDate, weekEndDate),
    undoStack: [],
    redoStack: [],
  };
  store.weeks.push(fresh);
  await writeLocalStore(store);
  return { week: stripLocalWeek(fresh), created: true };
}

export async function listWeeks(): Promise<WeekRecord[]> {
  // Only check auto-creating today's IST week once per day per warm server instance
  const todayIST = getTodayIST();
  if (global._lastEnsuredWeekDate !== todayIST) {
    await ensureWeekForDate(todayIST);
    global._lastEnsuredWeekDate = todayIST;
  }

  if (isMongoConfigured()) {
    await ensureMongoSeeded();
    // Skip heavy undo/redo snapshot payloads for fast page transitions
    const docs = await WeekModel.find({}, { undoStack: 0, redoStack: 0 })
      .sort({ weekStartDate: -1 })
      .lean();
    return docs.map((d) => toWeek(d as WeekDoc));
  }
  const store = await readLocalStore();
  return [...store.weeks]
    .sort((a, b) => b.weekStartDate.localeCompare(a.weekStartDate))
    .map(stripLocalWeek);
}

export async function getWeekById(weekId: string): Promise<WeekRecord | null> {
  if (isMongoConfigured()) {
    await ensureMongoSeeded();
    const doc = await WeekModel.findById(weekId).lean();
    return doc ? toWeek(doc as WeekDoc) : null;
  }
  const store = await readLocalStore();
  const found = store.weeks.find((w) => w.id === weekId);
  return found ? stripLocalWeek(found) : null;
}

export async function createWeek(anyDateInWeek: string): Promise<WeekRecord> {
  const { week } = await ensureWeekForDate(anyDateInWeek);
  return week;
}

export async function deleteWeek(weekId: string): Promise<void> {
  if (isMongoConfigured()) {
    await ensureMongoSeeded();
    await WeekModel.findByIdAndDelete(weekId);
    return;
  }
  const store = await readLocalStore();
  store.weeks = store.weeks.filter((w) => w.id !== weekId);
  await writeLocalStore(store);
}

async function mutateWeek(
  weekId: string,
  label: string,
  updater: (week: WeekRecord) => WeekRecord
): Promise<{ week: WeekRecord; actionLabel: string }> {
  if (isMongoConfigured()) {
    await ensureMongoSeeded();
    const doc = await WeekModel.findById(weekId).lean();
    if (!doc) throw new Error("Week not found.");
    const current = toWeek(doc as WeekDoc);
    const snapshotEntry: StoredHistoryEntry = {
      label,
      timestamp: new Date().toISOString(),
      state: captureSnapshot(current),
    };
    const nextUndoStack = [...((doc as WeekDoc).undoStack ?? []), snapshotEntry].slice(
      -MAX_HISTORY
    );
    const updated = updater(current);
    const saved = await WeekModel.findByIdAndUpdate(
      weekId,
      {
        $set: {
          status: updated.status,
          notes: updated.notes,
          fixedCosts: updated.fixedCosts,
          fixedCostPayments: updated.fixedCostPayments ?? [],
          attendance: updated.attendance ?? {},
          variableExpenses: updated.variableExpenses,
          dailyEntries: updated.dailyEntries,
          menuSnapshot: updated.menuSnapshot,
          undoStack: nextUndoStack,
          redoStack: [],
        },
      },
      { new: true }
    ).lean();
    if (!saved) throw new Error("Failed to save week.");
    return { week: toWeek(saved as WeekDoc), actionLabel: label };
  }

  const store = await readLocalStore();
  const idx = store.weeks.findIndex((w) => w.id === weekId);
  if (idx === -1) throw new Error("Week not found.");
  const current = store.weeks[idx];
  const snapshotEntry: StoredHistoryEntry = {
    label,
    timestamp: new Date().toISOString(),
    state: captureSnapshot(current),
  };
  const nextUndoStack = [...(current.undoStack ?? []), snapshotEntry].slice(-MAX_HISTORY);
  const updated = updater(stripLocalWeek(current));
  const saved: LocalWeekRecord = {
    ...updated,
    undoStack: nextUndoStack,
    redoStack: [],
    updatedAt: new Date().toISOString(),
  };
  store.weeks[idx] = saved;
  await writeLocalStore(store);
  return { week: stripLocalWeek(saved), actionLabel: label };
}

export async function undoWeekChange(
  weekId: string
): Promise<{ week: WeekRecord; actionLabel: string }> {
  if (isMongoConfigured()) {
    await ensureMongoSeeded();
    const doc = await WeekModel.findById(weekId).lean();
    if (!doc) throw new Error("Week not found.");
    const wdoc = doc as WeekDoc;
    const undoStack = [...(wdoc.undoStack ?? [])];
    const redoStack = [...(wdoc.redoStack ?? [])];
    const prev = undoStack.pop();
    if (!prev) {
      return { week: toWeek(wdoc), actionLabel: "Nothing to undo" };
    }
    redoStack.push({
      label: prev.label,
      timestamp: new Date().toISOString(),
      state: captureSnapshot(toWeek(wdoc)),
    });
    const saved = await WeekModel.findByIdAndUpdate(
      weekId,
      {
        $set: {
          status: prev.state.status,
          notes: prev.state.notes,
          menuSnapshot: prev.state.menuSnapshot,
          fixedCosts: prev.state.fixedCosts,
          fixedCostPayments: prev.state.fixedCostPayments ?? [],
          attendance: prev.state.attendance ?? {},
          variableExpenses: prev.state.variableExpenses,
          dailyEntries: prev.state.dailyEntries,
          undoStack,
          redoStack: redoStack.slice(-MAX_HISTORY),
        },
      },
      { new: true }
    ).lean();
    if (!saved) throw new Error("Failed to undo change.");
    return { week: toWeek(saved as WeekDoc), actionLabel: `Undid: ${prev.label}` };
  }

  const store = await readLocalStore();
  const idx = store.weeks.findIndex((w) => w.id === weekId);
  if (idx === -1) throw new Error("Week not found.");
  const current = store.weeks[idx];
  const undoStack = [...(current.undoStack ?? [])];
  const redoStack = [...(current.redoStack ?? [])];
  const prev = undoStack.pop();
  if (!prev) {
    return { week: stripLocalWeek(current), actionLabel: "Nothing to undo" };
  }
  redoStack.push({
    label: prev.label,
    timestamp: new Date().toISOString(),
    state: captureSnapshot(current),
  });
  const saved: LocalWeekRecord = {
    ...current,
    ...prev.state,
    undoStack,
    redoStack: redoStack.slice(-MAX_HISTORY),
    updatedAt: new Date().toISOString(),
  };
  store.weeks[idx] = saved;
  await writeLocalStore(store);
  return { week: stripLocalWeek(saved), actionLabel: `Undid: ${prev.label}` };
}

export async function redoWeekChange(
  weekId: string
): Promise<{ week: WeekRecord; actionLabel: string }> {
  if (isMongoConfigured()) {
    await ensureMongoSeeded();
    const doc = await WeekModel.findById(weekId).lean();
    if (!doc) throw new Error("Week not found.");
    const wdoc = doc as WeekDoc;
    const undoStack = [...(wdoc.undoStack ?? [])];
    const redoStack = [...(wdoc.redoStack ?? [])];
    const next = redoStack.pop();
    if (!next) {
      return { week: toWeek(wdoc), actionLabel: "Nothing to redo" };
    }
    undoStack.push({
      label: next.label,
      timestamp: new Date().toISOString(),
      state: captureSnapshot(toWeek(wdoc)),
    });
    const saved = await WeekModel.findByIdAndUpdate(
      weekId,
      {
        $set: {
          status: next.state.status,
          notes: next.state.notes,
          menuSnapshot: next.state.menuSnapshot,
          fixedCosts: next.state.fixedCosts,
          fixedCostPayments: next.state.fixedCostPayments ?? [],
          attendance: next.state.attendance ?? {},
          variableExpenses: next.state.variableExpenses,
          dailyEntries: next.state.dailyEntries,
          undoStack: undoStack.slice(-MAX_HISTORY),
          redoStack,
        },
      },
      { new: true }
    ).lean();
    if (!saved) throw new Error("Failed to redo change.");
    return { week: toWeek(saved as WeekDoc), actionLabel: `Redid: ${next.label}` };
  }

  const store = await readLocalStore();
  const idx = store.weeks.findIndex((w) => w.id === weekId);
  if (idx === -1) throw new Error("Week not found.");
  const current = store.weeks[idx];
  const undoStack = [...(current.undoStack ?? [])];
  const redoStack = [...(current.redoStack ?? [])];
  const next = redoStack.pop();
  if (!next) {
    return { week: stripLocalWeek(current), actionLabel: "Nothing to redo" };
  }
  undoStack.push({
    label: next.label,
    timestamp: new Date().toISOString(),
    state: captureSnapshot(current),
  });
  const saved: LocalWeekRecord = {
    ...current,
    ...next.state,
    undoStack: undoStack.slice(-MAX_HISTORY),
    redoStack,
    updatedAt: new Date().toISOString(),
  };
  store.weeks[idx] = saved;
  await writeLocalStore(store);
  return { week: stripLocalWeek(saved), actionLabel: `Redid: ${next.label}` };
}

export async function saveDailyRevenue(
  weekId: string,
  input: { date: string; totalRevenue: number; onlineRevenue: number; cashRevenue: number; note?: string }
) {
  return mutateWeek(
    weekId,
    `${formatTinyDate(input.date)} revenue → ${formatINR(input.totalRevenue)}`,
    (week) => ({
      ...week,
      dailyEntries: week.dailyEntries.map((d) =>
        d.date === input.date
          ? {
              ...d,
              totalRevenue: input.totalRevenue,
              onlineRevenue: input.onlineRevenue,
              cashRevenue: input.cashRevenue,
              note: input.note ?? d.note,
            }
          : d
      ),
    })
  );
}

export async function saveDailyItemSales(
  weekId: string,
  input: { date: string; fullSales: Record<string, number>; halfSales: Record<string, number> }
) {
  return mutateWeek(
    weekId,
    `Updated ${formatTinyDate(input.date)} item counts`,
    (week) => ({
      ...week,
      dailyEntries: week.dailyEntries.map((d) =>
        d.date === input.date
          ? {
              ...d,
              fullSales: { ...d.fullSales, ...input.fullSales },
              halfSales: { ...d.halfSales, ...input.halfSales },
            }
          : d
      ),
    })
  );
}

export async function addVariableExpense(
  weekId: string,
  input: Omit<VariableExpenseEntry, "id">
) {
  const entry: VariableExpenseEntry = { ...input, id: makeId("exp") };
  return mutateWeek(
    weekId,
    `Added ${formatINR(input.amount)} to ${input.categoryName}`,
    (week) => ({
      ...week,
      variableExpenses: [...week.variableExpenses, entry],
    })
  );
}

export async function deleteVariableExpense(weekId: string, expenseId: string) {
  const existingWeek = await getWeekById(weekId);
  const removed = existingWeek?.variableExpenses.find((e) => e.id === expenseId);
  const label = removed
    ? `Removed ${formatINR(removed.amount)} from ${removed.categoryName}`
    : "Removed variable expense";
  return mutateWeek(weekId, label, (week) => ({
    ...week,
    variableExpenses: week.variableExpenses.filter((e) => e.id !== expenseId),
  }));
}

export async function setVariableCategoryTotal(
  weekId: string,
  input: { categoryKey: string; categoryName: string; amount: number }
) {
  return mutateWeek(
    weekId,
    `Set ${input.categoryName} total → ${formatINR(input.amount)}`,
    (week) => {
      const others = week.variableExpenses.filter((e) => e.categoryKey !== input.categoryKey);
      if (input.amount <= 0) {
        return { ...week, variableExpenses: others };
      }
      return {
        ...week,
        variableExpenses: [
          ...others,
          {
            id: makeId("exp"),
            date: week.weekStartDate,
            categoryKey: input.categoryKey,
            categoryName: input.categoryName,
            amount: input.amount,
            note: "Weekly total",
          },
        ],
      };
    }
  );
}

export async function updateFixedCostItem(
  weekId: string,
  input: { key: string; amount: number; note?: string }
) {
  const existingWeek = await getWeekById(weekId);
  const target = existingWeek?.fixedCosts.find((f) => f.key === input.key);
  return mutateWeek(
    weekId,
    `Set ${target?.name ?? input.key} → ${formatINR(input.amount)}`,
    (week) => {
      const daysCount = Math.max(1, week.dailyEntries.length);
      return {
        ...week,
        fixedCosts: week.fixedCosts.map((item) => {
          if (item.key !== input.key) return item;
          const nextDailyRate =
            item.basis === "daily"
              ? input.amount > 0
                ? Math.round(input.amount / daysCount)
                : 0
              : item.dailyRateOverride;
          return {
            ...item,
            amount: input.amount,
            isOverride: input.amount !== item.defaultAmount,
            dailyRateOverride: nextDailyRate,
            note: input.note !== undefined ? input.note : item.note,
          };
        }),
      };
    }
  );
}

export async function addFixedCostPayment(
  weekId: string,
  input: Omit<FixedCostPaymentEntry, "id">
) {
  const entry: FixedCostPaymentEntry = { ...input, id: makeId("fpay") };
  return mutateWeek(
    weekId,
    `Paid ${formatINR(input.amount)} for ${input.fixedCostName}`,
    (week) => ({
      ...week,
      fixedCostPayments: [...(week.fixedCostPayments ?? []), entry],
    })
  );
}

export async function deleteFixedCostPayment(weekId: string, paymentId: string) {
  const existingWeek = await getWeekById(weekId);
  const removed = (existingWeek?.fixedCostPayments ?? []).find((p) => p.id === paymentId);
  const label = removed
    ? `Removed ${formatINR(removed.amount)} payment for ${removed.fixedCostName}`
    : "Removed fixed cost payment";
  return mutateWeek(weekId, label, (week) => ({
    ...week,
    fixedCostPayments: (week.fixedCostPayments ?? []).filter((p) => p.id !== paymentId),
  }));
}

/**
 * Updates daily attendance for a daily-rate staff member and automatically recalculates
 * their weekly salary in `week.fixedCosts`:
 *  - present     = 100% pay
 *  - shop_leave  = 50% pay (leave given from our side — 50% deducted)
 *  - self_leave  = 0% pay  (employee took leave — 100% deducted)
 */
export async function setStaffAttendance(
  weekId: string,
  input: { staffKey: string; date: string; status: AttendanceStatus }
) {
  const settings = await getSettings();
  const tpl = settings.fixedCostTemplates.find((t) => t.key === input.staffKey);
  const templateRate = tpl ? Number(tpl.rate) || 0 : 0;

  const statusLabel =
    input.status === "present"
      ? "Present (100%)"
      : input.status === "shop_leave"
        ? "Our-side leave (50%)"
        : "Self leave (0%)";

  return mutateWeek(
    weekId,
    `${tpl?.weeklyLabel || tpl?.name || input.staffKey} · ${formatTinyDate(input.date)}: ${statusLabel}`,
    (week) => {
      const daysCount = Math.max(1, week.dailyEntries.length);
      const fcItem = week.fixedCosts.find((fc) => fc.key === input.staffKey);

      // Priority: per-week saved dailyRateOverride > global template rate > derived from overridden weekly amount ÷ days
      const effectiveDailyRate =
        fcItem?.dailyRateOverride && fcItem.dailyRateOverride > 0
          ? fcItem.dailyRateOverride
          : templateRate > 0
            ? templateRate
            : fcItem && fcItem.amount > 0
              ? Math.round(fcItem.amount / daysCount)
              : 0;

      const nextAttendance: Record<string, Record<string, AttendanceStatus>> = {
        ...(week.attendance ?? {}),
        [input.staffKey]: {
          ...((week.attendance ?? {})[input.staffKey] ?? {}),
          [input.date]: input.status,
        },
      };

      const staffMap = nextAttendance[input.staffKey];
      let presentDays = 0;
      let shopLeaveDays = 0;
      let selfLeaveDays = 0;

      for (const d of week.dailyEntries) {
        const st = staffMap[d.date] ?? "present";
        if (st === "present") presentDays += 1;
        else if (st === "shop_leave") shopLeaveDays += 1;
        else selfLeaveDays += 1;
      }

      const calculatedSalary = Math.round(
        presentDays * effectiveDailyRate + shopLeaveDays * effectiveDailyRate * 0.5
      );

      const parts: string[] = [`${presentDays}P`];
      if (shopLeaveDays > 0) parts.push(`${shopLeaveDays} Our-side(50%)`);
      if (selfLeaveDays > 0) parts.push(`${selfLeaveDays} Self(0%)`);
      const note =
        effectiveDailyRate > 0
          ? `${parts.join(" · ")} @ ₹${effectiveDailyRate.toLocaleString("en-IN")}/day`
          : parts.join(" · ");

      return {
        ...week,
        attendance: nextAttendance,
        fixedCosts: week.fixedCosts.map((fc) =>
          fc.key === input.staffKey && effectiveDailyRate > 0
            ? {
                ...fc,
                amount: calculatedSalary,
                isOverride: calculatedSalary !== fc.defaultAmount,
                dailyRateOverride: effectiveDailyRate,
                note,
              }
            : fc
        ),
      };
    }
  );
}

export async function toggleWeekStatus(weekId: string): Promise<{
  week: WeekRecord;
  actionLabel: string;
  nextWeek?: WeekRecord;
}> {
  const existingWeek = await getWeekById(weekId);
  const isClosing = existingWeek?.status === "open";
  const nextLabel = isClosing ? "Closed" : "Open";
  const result = await mutateWeek(weekId, `Marked week ${nextLabel}`, (week) => ({
    ...week,
    status: week.status === "open" ? "closed" : "open",
  }));

  // When closing a week (e.g. DEC 20 - 26), automatically prepare the following week (e.g. DEC 27 - JAN 2)
  if (isClosing && existingWeek) {
    const nextSunday = addDaysISO(existingWeek.weekStartDate, 7);
    const { week: nextWeek, created } = await ensureWeekForDate(nextSunday);
    if (created) {
      return {
        week: result.week,
        nextWeek,
        actionLabel: `Closed ${result.week.label} & created ${nextWeek.label}`,
      };
    }
  }

  return result;
}

export async function syncWeekMenuFromSettings(weekId: string) {
  const settings = await getSettings();
  const activeMenu = settings.menuItems
    .filter((m) => m.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  return mutateWeek(weekId, "Synced menu prices from Settings", (week) => ({
    ...week,
    menuSnapshot: activeMenu.map((m) => ({ ...m })),
  }));
}

export async function exportFullBackup(): Promise<{
  exportedAt: string;
  storageMode: StorageMode;
  settings: AppSettings;
  weeks: WeekRecord[];
}> {
  const [settings, weeks] = await Promise.all([getSettings(), listWeeks()]);
  return {
    exportedAt: new Date().toISOString(),
    storageMode: getStorageMode(),
    settings,
    weeks,
  };
}
