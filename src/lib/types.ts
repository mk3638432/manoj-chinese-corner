export interface MenuItem {
  code: string;
  name: string;
  halfPrice: number;
  fullPrice: number;
  active: boolean;
  sortOrder: number;
}

export type FixedCostPeriod = "monthly" | "daily" | "weekly";

export interface FixedCostTemplate {
  key: string;
  name: string;
  period: FixedCostPeriod;
  count: number;
  rate: number;
  includeInWeekly: boolean;
  weeklyLabel?: string;
  sortOrder: number;
}

export interface VariableCategory {
  key: string;
  name: string;
  sortOrder: number;
}

export type SupplyGroup = "maligai" | "essence";

export interface SupplyItem {
  id: string;
  group: SupplyGroup;
  name: string;
  tamilName?: string;
  quantity: string;
  unit?: string;
  price?: number;
  note?: string;
  checked: boolean;
  sortOrder: number;
}

export type InvestmentType = "initial" | "improvement";

export interface InvestmentEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: InvestmentType;
  category: string;
  title: string;
  amount: number;
  note?: string;
}

export interface AppSettings {
  id: string;
  businessName: string;
  currency: string;
  gasNote: string;
  menuItems: MenuItem[];
  fixedCostTemplates: FixedCostTemplate[];
  variableCategories: VariableCategory[];
  supplyItems?: SupplyItem[];
  investments?: InvestmentEntry[];
  updatedAt: string;
}

export interface WeeklyFixedCostItem {
  key: string;
  name: string;
  basis: FixedCostPeriod;
  defaultAmount: number;
  amount: number;
  isOverride: boolean;
  dailyRateOverride?: number;
  note?: string;
}

export interface FixedCostPaymentEntry {
  id: string;
  date: string;
  fixedCostKey: string;
  fixedCostName: string;
  amount: number;
  note?: string;
}

export interface VariableExpenseEntry {
  id: string;
  date: string;
  categoryKey: string;
  categoryName: string;
  amount: number;
  note?: string;
  receiptUrl?: string; // Compressed JPEG data URL
}

export interface DailyEntry {
  date: string;
  totalRevenue: number;
  onlineRevenue: number;
  cashRevenue: number;
  fullSales: Record<string, number>;
  halfSales: Record<string, number>;
  note?: string;
}

export interface WeekHistoryMeta {
  undoCount: number;
  redoCount: number;
  lastUndoLabel?: string;
  lastRedoLabel?: string;
}

export type AttendanceStatus = "present" | "shop_leave" | "self_leave";

export interface WeekRecord {
  id: string;
  weekStartDate: string; // YYYY-MM-DD (Sunday)
  weekEndDate: string;   // YYYY-MM-DD (Saturday)
  label: string;         // e.g. DEC (20 - 26)
  status: "open" | "closed";
  notes?: string;
  menuSnapshot: MenuItem[];
  fixedCosts: WeeklyFixedCostItem[];
  fixedCostPayments?: FixedCostPaymentEntry[];
  attendance?: Record<string, Record<string, AttendanceStatus>>;
  variableExpenses: VariableExpenseEntry[];
  dailyEntries: DailyEntry[];
  history?: WeekHistoryMeta;
  createdAt: string;
  updatedAt: string;
}

export interface ComputedWeekSummary {
  totalFixedCost: number;
  totalFixedPaid: number;
  fixedPaidByKey: Record<string, number>;
  totalVariableCost: number;
  totalCost: number;
  totalRevenue: number;
  totalOnlineRevenue: number;
  totalCashRevenue: number;
  profitLoss: number;
  profitMarginPct: number;
  foodCostPct: number;
  totalFullItems: number;
  totalHalfItems: number;
  totalFullItemRevenue: number;
  totalHalfItemRevenue: number;
  totalItemizedRevenue: number;
  reconciliationGap: number; // totalRevenue - totalItemizedRevenue
  daysWithRevenue: number;
  avgDailyRevenue: number;
  variableByCategory: Array<{
    key: string;
    name: string;
    amount: number;
    entriesCount: number;
  }>;
  itemTotals: Array<{
    code: string;
    name: string;
    halfPrice: number;
    fullPrice: number;
    fullQty: number;
    halfQty: number;
    fullRevenue: number;
    halfRevenue: number;
    totalRevenue: number;
  }>;
}

export type StorageMode = "mongodb" | "local";

export interface DashboardPayload {
  mode: StorageMode;
  settings: AppSettings;
  weeks: Array<{
    id: string;
    weekStartDate: string;
    weekEndDate: string;
    label: string;
    status: "open" | "closed";
  }>;
  activeWeek: WeekRecord;
  summary: ComputedWeekSummary;
}
