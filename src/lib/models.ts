import mongoose, { Schema, type Model } from "mongoose";
import type { AppSettings, WeekRecord } from "./types";

const MenuItemSchema = new Schema(
  {
    code: { type: String, required: true },
    name: { type: String, required: true },
    halfPrice: { type: Number, required: true, min: 0 },
    fullPrice: { type: Number, required: true, min: 0 },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: false }
);

const FixedCostTemplateSchema = new Schema(
  {
    key: { type: String, required: true },
    name: { type: String, required: true },
    period: { type: String, enum: ["monthly", "daily", "weekly"], required: true },
    count: { type: Number, required: true, min: 0 },
    rate: { type: Number, required: true, min: 0 },
    includeInWeekly: { type: Boolean, default: true },
    weeklyLabel: { type: String },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: false }
);

const VariableCategorySchema = new Schema(
  {
    key: { type: String, required: true },
    name: { type: String, required: true },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: false }
);

const SupplyItemSchema = new Schema(
  {
    id: { type: String, required: true },
    group: { type: String, enum: ["maligai", "essence"], required: true },
    name: { type: String, required: true },
    tamilName: { type: String },
    quantity: { type: String, required: true },
    unit: { type: String },
    price: { type: Number, min: 0 },
    note: { type: String },
    checked: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: false }
);

const InvestmentEntrySchema = new Schema(
  {
    id: { type: String, required: true },
    date: { type: String, required: true },
    type: { type: String, enum: ["initial", "improvement"], required: true },
    category: { type: String, required: true },
    title: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    note: { type: String },
  },
  { _id: false }
);

const AppSettingsSchema = new Schema(
  {
    _id: { type: String, required: true },
    businessName: { type: String, required: true },
    currency: { type: String, default: "INR" },
    gasNote: { type: String, default: "" },
    menuItems: { type: [MenuItemSchema], default: [] },
    fixedCostTemplates: { type: [FixedCostTemplateSchema], default: [] },
    variableCategories: { type: [VariableCategorySchema], default: [] },
    supplyItems: { type: [SupplyItemSchema], default: undefined },
    investments: { type: [InvestmentEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

const WeeklyFixedCostSchema = new Schema(
  {
    key: { type: String, required: true },
    name: { type: String, required: true },
    basis: { type: String, enum: ["monthly", "daily", "weekly"], required: true },
    defaultAmount: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 },
    isOverride: { type: Boolean, default: false },
    dailyRateOverride: { type: Number, min: 0 },
    note: { type: String },
  },
  { _id: false }
);

const FixedCostPaymentSchema = new Schema(
  {
    id: { type: String, required: true },
    date: { type: String, required: true },
    fixedCostKey: { type: String, required: true },
    fixedCostName: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    note: { type: String },
  },
  { _id: false }
);

const VariableExpenseSchema = new Schema(
  {
    id: { type: String, required: true },
    date: { type: String, required: true },
    categoryKey: { type: String, required: true },
    categoryName: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    note: { type: String },
    receiptUrl: { type: String },
  },
  { _id: false }
);

const DailyEntrySchema = new Schema(
  {
    date: { type: String, required: true },
    totalRevenue: { type: Number, default: 0, min: 0 },
    onlineRevenue: { type: Number, default: 0, min: 0 },
    cashRevenue: { type: Number, default: 0, min: 0 },
    fullSales: { type: Schema.Types.Mixed, default: {} },
    halfSales: { type: Schema.Types.Mixed, default: {} },
    note: { type: String },
  },
  { _id: false }
);

const HistoryEntrySchema = new Schema(
  {
    label: { type: String, required: true },
    timestamp: { type: String, required: true },
    state: { type: Schema.Types.Mixed, required: true },
  },
  { _id: false }
);

const WeekSchema = new Schema(
  {
    _id: { type: String, required: true },
    weekStartDate: { type: String, required: true, unique: true, index: true },
    weekEndDate: { type: String, required: true },
    label: { type: String, required: true },
    status: { type: String, enum: ["open", "closed"], default: "open" },
    notes: { type: String, default: "" },
    menuSnapshot: { type: [MenuItemSchema], default: [] },
    fixedCosts: { type: [WeeklyFixedCostSchema], default: [] },
    fixedCostPayments: { type: [FixedCostPaymentSchema], default: [] },
    attendance: { type: Schema.Types.Mixed, default: {} },
    variableExpenses: { type: [VariableExpenseSchema], default: [] },
    dailyEntries: { type: [DailyEntrySchema], default: [] },
    undoStack: { type: [HistoryEntrySchema], default: [] },
    redoStack: { type: [HistoryEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

export type SettingsDoc = Omit<AppSettings, "id" | "updatedAt"> & {
  _id: string;
  updatedAt?: Date;
};

export interface WeekSnapshotState {
  status: "open" | "closed";
  notes: string;
  menuSnapshot: WeekRecord["menuSnapshot"];
  fixedCosts: WeekRecord["fixedCosts"];
  fixedCostPayments?: WeekRecord["fixedCostPayments"];
  attendance?: WeekRecord["attendance"];
  variableExpenses: WeekRecord["variableExpenses"];
  dailyEntries: WeekRecord["dailyEntries"];
}

export interface StoredHistoryEntry {
  label: string;
  timestamp: string;
  state: WeekSnapshotState;
}

export type WeekDoc = Omit<WeekRecord, "id" | "history" | "createdAt" | "updatedAt"> & {
  _id: string;
  undoStack?: StoredHistoryEntry[];
  redoStack?: StoredHistoryEntry[];
  createdAt?: Date;
  updatedAt?: Date;
};

// Ensure dev HMR refreshes the model if new schema paths were added
const existingSettingsModel = mongoose.models.AppSettings as Model<SettingsDoc> | undefined;
if (
  existingSettingsModel &&
  (!existingSettingsModel.schema.path("supplyItems") ||
    !existingSettingsModel.schema.path("investments"))
) {
  delete mongoose.models.AppSettings;
}
const existingWeekModel = mongoose.models.Week as Model<WeekDoc> | undefined;
if (
  existingWeekModel &&
  (!existingWeekModel.schema.path("undoStack") ||
    !existingWeekModel.schema.path("fixedCostPayments") ||
    !existingWeekModel.schema.path("attendance"))
) {
  delete mongoose.models.Week;
}

export const SettingsModel: Model<SettingsDoc> =
  (mongoose.models.AppSettings as Model<SettingsDoc>) ||
  mongoose.model<SettingsDoc>("AppSettings", AppSettingsSchema);

export const WeekModel: Model<WeekDoc> =
  (mongoose.models.Week as Model<WeekDoc>) || mongoose.model<WeekDoc>("Week", WeekSchema);
