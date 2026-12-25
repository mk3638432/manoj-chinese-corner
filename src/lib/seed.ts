import type { AppSettings, SupplyItem, WeekRecord } from "./types";
import { buildWeekLabel, generateWeekDates } from "./utils";

export function createInitialSupplyItems(): SupplyItem[] {
  return [
    // MALIGAI (from handwritten grocery slip 1)
    { id: "sup_rice", group: "maligai", name: "Rice", tamilName: "அரிசி", quantity: "2", unit: "bags (சிப்பம்)", checked: false, sortOrder: 1 },
    { id: "sup_oil", group: "maligai", name: "Oil", tamilName: "எண்ணெய்", quantity: "2", unit: "Can", checked: false, sortOrder: 2 },
    { id: "sup_maida", group: "maligai", name: "Maida", tamilName: "மைதா", quantity: "5", unit: "kg", checked: false, sortOrder: 3 },
    { id: "sup_cornflour", group: "maligai", name: "Cornflour", quantity: "5", unit: "kg", note: "Star brand", checked: false, sortOrder: 4 },
    { id: "sup_salt", group: "maligai", name: "Salt", tamilName: "உப்பு", quantity: "10", unit: "pkts", checked: false, sortOrder: 5 },

    // ESSENCE / SAUCES (from handwritten slip 2)
    { id: "sup_green_chilli", group: "essence", name: "Green chilli sauce", quantity: "15", checked: false, sortOrder: 1 },
    { id: "sup_soy_sauce", group: "essence", name: "Soy sauce", quantity: "10", checked: false, sortOrder: 2 },
    { id: "sup_white_pepper", group: "essence", name: "White pepper", quantity: "2", checked: false, sortOrder: 3 },
    { id: "sup_parcel_container", group: "essence", name: "Parcel container", quantity: "4", checked: false, sortOrder: 4 },
    { id: "sup_carry_bag", group: "essence", name: "Carry bag", quantity: "7", checked: false, sortOrder: 5 },
    { id: "sup_chutney_packet", group: "essence", name: "Chutney packet", quantity: "5", checked: false, sortOrder: 6 },
    { id: "sup_dustbin_cover", group: "essence", name: "Dustbin cover", quantity: "1 + 1 sm", note: "76cm", checked: false, sortOrder: 7 },
    { id: "sup_noodles", group: "essence", name: "Noodles", quantity: "60", unit: "pkts", checked: false, sortOrder: 8 },
    { id: "sup_color_powder", group: "essence", name: "Color powder", quantity: "2", checked: false, sortOrder: 9 },
  ];
}

export function createInitialSettings(): AppSettings {
  return {
    id: "default",
    businessName: "Manoj Chinese Corner",
    currency: "INR",
    gasNote:
      "Tip: Track gas either in Monthly Fixed (prorated weekly) OR as a Variable Expense when refilled—not both—to avoid double-counting.",
    menuItems: [
      { code: "CR", name: "Chicken Rice", halfPrice: 80, fullPrice: 120, active: true, sortOrder: 1 },
      { code: "CN", name: "Chicken Noodles", halfPrice: 80, fullPrice: 120, active: true, sortOrder: 2 },
      { code: "LP", name: "Masala Lollipop", halfPrice: 80, fullPrice: 160, active: true, sortOrder: 3 },
      { code: "CH", name: "Masala Chilli", halfPrice: 80, fullPrice: 160, active: true, sortOrder: 4 },
      { code: "ER", name: "Egg Rice", halfPrice: 70, fullPrice: 100, active: true, sortOrder: 5 },
      { code: "EN", name: "Egg Noodles", halfPrice: 70, fullPrice: 100, active: true, sortOrder: 6 },
      { code: "VR", name: "Veg Rice", halfPrice: 60, fullPrice: 90, active: true, sortOrder: 7 },
      { code: "VN", name: "Veg Noodles", halfPrice: 60, fullPrice: 90, active: true, sortOrder: 8 },
    ],
    fixedCostTemplates: [
      // Monthly fixed (divided by 4 for weekly proration)
      { key: "gas_monthly", name: "GAS", period: "monthly", count: 0, rate: 2860, includeInWeekly: false, sortOrder: 1 },
      { key: "small_gas_monthly", name: "SMALL GAS", period: "monthly", count: 1, rate: 1050, includeInWeekly: false, sortOrder: 2 },
      { key: "electricity", name: "ELECTRICITY", period: "monthly", count: 1, rate: 0, includeInWeekly: true, weeklyLabel: "ELECTRICITY", sortOrder: 3 },
      { key: "rent", name: "RENT", period: "monthly", count: 1, rate: 7000, includeInWeekly: true, weeklyLabel: "RENT", sortOrder: 4 },
      // Daily fixed (multiplied by 7 for weekly total)
      { key: "master_salary", name: "PARDEEP MASTER", period: "daily", count: 7, rate: 1000, includeInWeekly: true, weeklyLabel: "MASTER SALARY", sortOrder: 5 },
      { key: "helper", name: "HELPER", period: "daily", count: 7, rate: 0, includeInWeekly: true, weeklyLabel: "HELPER", sortOrder: 6 },
      { key: "thimingalam", name: "THIMINGALAM", period: "daily", count: 7, rate: 400, includeInWeekly: true, weeklyLabel: "THIMINGALAM", sortOrder: 7 },
      // Weekly fixed
      { key: "travel", name: "TRAVEL", period: "weekly", count: 1, rate: 700, includeInWeekly: true, weeklyLabel: "TRAVEL", sortOrder: 8 },
    ],
    variableCategories: [
      { key: "banana_leaf", name: "BANANA LEAF", sortOrder: 1 },
      { key: "chicken", name: "CHICKEN", sortOrder: 2 },
      { key: "egg", name: "EGG", sortOrder: 3 },
      { key: "vegetables", name: "VEGETABLES", sortOrder: 4 },
      { key: "essence", name: "ESSENCE", sortOrder: 5 },
      { key: "maligai", name: "MALIGAI", sortOrder: 6 },
      { key: "gas", name: "GAS", sortOrder: 7 },
      { key: "dustbin_cover", name: "DUSTBIN COVER", sortOrder: 8 },
      { key: "other", name: "OTHER", sortOrder: 9 },
    ],
    supplyItems: createInitialSupplyItems(),
    updatedAt: new Date().toISOString(),
  };
}

export function createInitialSeedWeek(settings: AppSettings): WeekRecord {
  const start = "2026-12-20";
  const end = "2026-12-26";
  const dates = generateWeekDates(start);
  const now = new Date().toISOString();

  const emptySales = () =>
    Object.fromEntries(settings.menuItems.map((item) => [item.code, 0]));

  return {
    id: "week_2026-12-20",
    weekStartDate: start,
    weekEndDate: end,
    label: buildWeekLabel(start, end), // DEC (20 - 26)
    status: "open",
    notes: "Imported from original Numbers balance sheet screenshot (DEC 20 - 26).",
    menuSnapshot: settings.menuItems.map((m) => ({ ...m })),
    fixedCosts: [
      { key: "master_salary", name: "MASTER SALARY", basis: "daily", defaultAmount: 7000, amount: 7000, isOverride: false, note: "₹1,000 × 7 days" },
      { key: "rent", name: "RENT", basis: "monthly", defaultAmount: 1750, amount: 1750, isOverride: false, note: "₹7,000 ÷ 4 weeks" },
      { key: "travel", name: "TRAVEL", basis: "weekly", defaultAmount: 700, amount: 700, isOverride: false, note: "Weekly travel" },
      { key: "electricity", name: "ELECTRICITY", basis: "monthly", defaultAmount: 0, amount: 0, isOverride: false },
      { key: "helper", name: "HELPER", basis: "daily", defaultAmount: 0, amount: 400, isOverride: true, note: "Override from daily template (₹0)" },
      { key: "thimingalam", name: "THIMINGALAM", basis: "daily", defaultAmount: 2800, amount: 2800, isOverride: false, note: "₹400 × 7 days" },
    ],
    variableExpenses: [
      { id: "seed_bl", date: start, categoryKey: "banana_leaf", categoryName: "BANANA LEAF", amount: 350, note: "Sheet entry" },
      { id: "seed_ch", date: start, categoryKey: "chicken", categoryName: "CHICKEN", amount: 800, note: "Sheet entry" },
      { id: "seed_eg", date: start, categoryKey: "egg", categoryName: "EGG", amount: 1400, note: "Sheet entry" },
      { id: "seed_es", date: start, categoryKey: "essence", categoryName: "ESSENCE", amount: 4388, note: "Sheet entry" },
      { id: "seed_mg", date: start, categoryKey: "maligai", categoryName: "MALIGAI", amount: 9840, note: "Sheet entry" },
      { id: "seed_dc", date: start, categoryKey: "dustbin_cover", categoryName: "DUSTBIN COVER", amount: 800, note: "Sheet entry" },
    ],
    dailyEntries: dates.map((date, idx) => {
      if (idx === 0) {
        return {
          date,
          totalRevenue: 7080,
          onlineRevenue: 3080,
          cashRevenue: 4000,
          fullSales: emptySales(),
          halfSales: { ...emptySales(), CR: 2 },
        };
      }
      return {
        date,
        totalRevenue: 0,
        onlineRevenue: 0,
        cashRevenue: 0,
        fullSales: emptySales(),
        halfSales: emptySales(),
      };
    }),
    createdAt: now,
    updatedAt: now,
  };
}

export function buildBlankWeekFromSettings(
  settings: AppSettings,
  weekStartDate: string,
  weekEndDate: string
): WeekRecord {
  const now = new Date().toISOString();
  const dates = generateWeekDates(weekStartDate);
  const activeMenu = settings.menuItems
    .filter((m) => m.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const emptySales = () =>
    Object.fromEntries(activeMenu.map((item) => [item.code, 0]));

  const fixedCosts = settings.fixedCostTemplates
    .filter((t) => t.includeInWeekly)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((t) => {
      const defaultAmount =
        t.period === "monthly"
          ? Math.round((t.count * t.rate) / 4)
          : Math.round(t.count * t.rate);
      const note =
        t.period === "monthly"
          ? `₹${(t.count * t.rate).toLocaleString("en-IN")} ÷ 4 weeks`
          : t.period === "daily"
            ? `₹${t.rate.toLocaleString("en-IN")} × ${t.count} days`
            : "Weekly fixed";
      return {
        key: t.key,
        name: t.weeklyLabel || t.name,
        basis: t.period,
        defaultAmount,
        amount: defaultAmount,
        isOverride: false,
        note,
      };
    });

  return {
    id: `week_${weekStartDate}`,
    weekStartDate,
    weekEndDate,
    label: buildWeekLabel(weekStartDate, weekEndDate),
    status: "open",
    notes: "",
    menuSnapshot: activeMenu.map((m) => ({ ...m })),
    fixedCosts,
    variableExpenses: [],
    dailyEntries: dates.map((date) => ({
      date,
      totalRevenue: 0,
      onlineRevenue: 0,
      cashRevenue: 0,
      fullSales: emptySales(),
      halfSales: emptySales(),
    })),
    createdAt: now,
    updatedAt: now,
  };
}
