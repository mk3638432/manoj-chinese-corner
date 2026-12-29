import type { AppSettings, WeekRecord } from "./types";

export interface MonthlyFixedLine {
  key: string;
  name: string;
  basis: "monthly" | "daily" | "weekly";
  amount: number;
  formula: string;
}

export interface MonthlyDayRow {
  date: string;
  dayNum: number;
  label: string;
  revenue: number;
  online: number;
  cash: number;
  variable: number;
}

export interface MonthlySummary {
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g. December 2026
  daysInMonth: number;
  coveredDays: number; // Calendar days present inside any week doc for this month
  activeRevenueDays: number;
  totalRevenue: number;
  totalOnline: number;
  totalCash: number;
  totalVariable: number;
  totalFixedFullMonth: number;
  totalFixedProrated: number;
  totalCost: number;
  profitLoss: number;
  avgDailyRevenue: number;
  foodCostPct: number;
  netMarginPct: number;
  fixedLinesFull: MonthlyFixedLine[];
  fixedLinesProrated: MonthlyFixedLine[];
  variableByCategory: Array<{ key: string; name: string; amount: number }>;
  dailyRows: MonthlyDayRow[];
  itemTotals: Array<{
    code: string;
    name: string;
    fullQty: number;
    halfQty: number;
    revenue: number;
  }>;
}

export function getAvailableMonths(weeks: WeekRecord[]): string[] {
  const set = new Set<string>();
  for (const w of weeks) {
    for (const d of w.dailyEntries) {
      set.add(d.date.slice(0, 7));
    }
    for (const e of w.variableExpenses) {
      set.add(e.date.slice(0, 7));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a)); // newest first
}

export function getDaysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return dt.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Computes exact calendar-month Profit & Loss without double-counting monthly bills
 * or losing the 2–3 extra days in 30/31-day months:
 *  - Revenue & Variable Expenses: strictly filtered by exact entry `date` (YYYY-MM-DD)
 *  - Monthly Fixed (e.g. RENT): counted EXACTLY 1× per month (never divided by 4 × 4.43)
 *  - Daily & Weekly Fixed (e.g. salaries, travel): prorated cleanly by exact days inside this month
 */
export function computeMonthlySummary(
  monthKey: string,
  weeks: WeekRecord[],
  settings: AppSettings,
  prorateMonthlyByCoveredDays = false
): MonthlySummary {
  const daysInMonth = getDaysInMonth(monthKey);
  const monthLabel = formatMonthLabel(monthKey);

  // Initialize every calendar day 1..daysInMonth
  const dayMap = new Map<string, MonthlyDayRow>();
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${monthKey}-${String(d).padStart(2, "0")}`;
    dayMap.set(iso, {
      date: iso,
      dayNum: d,
      label: String(d),
      revenue: 0,
      online: 0,
      cash: 0,
      variable: 0,
    });
  }

  const coveredDates = new Set<string>();
  const varCatMap = new Map<string, { key: string; name: string; amount: number }>();
  for (const cat of settings.variableCategories) {
    varCatMap.set(cat.key, { key: cat.key, name: cat.name, amount: 0 });
  }

  const itemMap = new Map<
    string,
    { code: string; name: string; fullQty: number; halfQty: number; revenue: number }
  >();

  // Accumulate daily/weekly fixed prorated by exact days falling in this month
  const dailyWeeklyFixedAcc = new Map<
    string,
    { key: string; name: string; basis: "daily" | "weekly"; amount: number; days: number }
  >();

  let totalRevenue = 0;
  let totalOnline = 0;
  let totalCash = 0;
  let totalVariable = 0;

  for (const week of weeks) {
    // 1. Dated revenue & item sales strictly inside monthKey
    let weekDaysInMonth = 0;
    const priceByCode = new Map(week.menuSnapshot.map((m) => [m.code, m]));

    for (const day of week.dailyEntries) {
      if (!day.date.startsWith(monthKey)) continue;
      weekDaysInMonth += 1;
      coveredDates.add(day.date);

      const row = dayMap.get(day.date);
      if (row) {
        row.revenue += Number(day.totalRevenue) || 0;
        row.online += Number(day.onlineRevenue) || 0;
        row.cash += Number(day.cashRevenue) || 0;
      }
      totalRevenue += Number(day.totalRevenue) || 0;
      totalOnline += Number(day.onlineRevenue) || 0;
      totalCash += Number(day.cashRevenue) || 0;

      for (const [code, qtyRaw] of Object.entries(day.fullSales ?? {})) {
        const qty = Number(qtyRaw) || 0;
        if (qty <= 0) continue;
        const menu = priceByCode.get(code);
        const rev = qty * (menu?.fullPrice ?? 0);
        const cur = itemMap.get(code) ?? {
          code,
          name: menu?.name ?? code,
          fullQty: 0,
          halfQty: 0,
          revenue: 0,
        };
        cur.fullQty += qty;
        cur.revenue += rev;
        itemMap.set(code, cur);
      }
      for (const [code, qtyRaw] of Object.entries(day.halfSales ?? {})) {
        const qty = Number(qtyRaw) || 0;
        if (qty <= 0) continue;
        const menu = priceByCode.get(code);
        const rev = qty * (menu?.halfPrice ?? 0);
        const cur = itemMap.get(code) ?? {
          code,
          name: menu?.name ?? code,
          fullQty: 0,
          halfQty: 0,
          revenue: 0,
        };
        cur.halfQty += qty;
        cur.revenue += rev;
        itemMap.set(code, cur);
      }
    }

    // 2. Variable expenses strictly inside monthKey
    for (const exp of week.variableExpenses) {
      if (!exp.date.startsWith(monthKey)) continue;
      const amt = Number(exp.amount) || 0;
      totalVariable += amt;
      const row = dayMap.get(exp.date);
      if (row) row.variable += amt;

      const existing = varCatMap.get(exp.categoryKey);
      if (existing) {
        existing.amount += amt;
      } else {
        varCatMap.set(exp.categoryKey, {
          key: exp.categoryKey,
          name: exp.categoryName,
          amount: amt,
        });
      }
    }

    // 3. Daily / Weekly fixed costs prorated strictly by (weekDaysInMonth / 7)
    if (weekDaysInMonth > 0) {
      const share = weekDaysInMonth / 7;
      for (const f of week.fixedCosts) {
        if (f.basis === "monthly") continue; // Handled once below!
        const prorated = (Number(f.amount) || 0) * share;
        const cur = dailyWeeklyFixedAcc.get(f.key);
        if (cur) {
          cur.amount += prorated;
          cur.days += weekDaysInMonth;
        } else {
          dailyWeeklyFixedAcc.set(f.key, {
            key: f.key,
            name: f.name,
            basis: f.basis,
            amount: prorated,
            days: weekDaysInMonth,
          });
        }
      }
    }
  }

  const coveredDays = coveredDates.size;
  const coverRatio = daysInMonth > 0 ? Math.min(1, coveredDays / daysInMonth) : 0;

  // Monthly fixed templates counted EXACTLY 1× per month (no 4.43x overcounting!)
  const monthlyTemplates = settings.fixedCostTemplates.filter(
    (t) => t.period === "monthly" && t.includeInWeekly
  );

  const fixedLinesFull: MonthlyFixedLine[] = [];
  const fixedLinesProrated: MonthlyFixedLine[] = [];

  for (const t of monthlyTemplates) {
    const exactMonthly = Math.round(t.count * t.rate);
    const proratedMonthly = Math.round(exactMonthly * coverRatio);
    fixedLinesFull.push({
      key: t.key,
      name: t.weeklyLabel || t.name,
      basis: "monthly",
      amount: exactMonthly,
      formula: "Exact 1× monthly bill",
    });
    fixedLinesProrated.push({
      key: t.key,
      name: t.weeklyLabel || t.name,
      basis: "monthly",
      amount: proratedMonthly,
      formula: `${coveredDays}/${daysInMonth} tracked days of ₹${exactMonthly.toLocaleString("en-IN")}`,
    });
  }

  for (const item of dailyWeeklyFixedAcc.values()) {
    const rounded = Math.round(item.amount);
    const line: MonthlyFixedLine = {
      key: item.key,
      name: item.name,
      basis: item.basis,
      amount: rounded,
      formula:
        item.basis === "daily"
          ? `Prorated across ${item.days} day${item.days === 1 ? "" : "s"} in month`
          : `Prorated (${item.days}/7 wks in month)`,
    };
    fixedLinesFull.push(line);
    fixedLinesProrated.push(line);
  }

  const totalFixedFullMonth = fixedLinesFull.reduce((s, l) => s + l.amount, 0);
  const totalFixedProrated = fixedLinesProrated.reduce((s, l) => s + l.amount, 0);
  const totalFixedUsed = prorateMonthlyByCoveredDays
    ? totalFixedProrated
    : totalFixedFullMonth;

  const totalCost = totalFixedUsed + totalVariable;
  const profitLoss = totalRevenue - totalCost;
  const dailyRows = Array.from(dayMap.values());
  const activeRevenueDays = dailyRows.filter((r) => r.revenue > 0).length;
  const avgDailyRevenue = activeRevenueDays > 0 ? totalRevenue / activeRevenueDays : 0;
  const foodCostPct = totalRevenue > 0 ? (totalVariable / totalRevenue) * 100 : 0;
  const netMarginPct = totalRevenue > 0 ? (profitLoss / totalRevenue) * 100 : 0;

  return {
    monthKey,
    monthLabel,
    daysInMonth,
    coveredDays,
    activeRevenueDays,
    totalRevenue,
    totalOnline,
    totalCash,
    totalVariable,
    totalFixedFullMonth,
    totalFixedProrated,
    totalCost,
    profitLoss,
    avgDailyRevenue,
    foodCostPct,
    netMarginPct,
    fixedLinesFull,
    fixedLinesProrated,
    variableByCategory: Array.from(varCatMap.values()),
    dailyRows,
    itemTotals: Array.from(itemMap.values()).sort((a, b) => b.revenue - a.revenue),
  };
}
