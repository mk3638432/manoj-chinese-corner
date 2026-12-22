import type { ComputedWeekSummary, VariableCategory, WeekRecord } from "./types";

export function computeWeekSummary(
  week: WeekRecord,
  variableCategories: VariableCategory[]
): ComputedWeekSummary {
  const totalFixedCost = week.fixedCosts.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const fixedPaidByKey: Record<string, number> = {};
  let totalFixedPaid = 0;
  for (const p of week.fixedCostPayments ?? []) {
    const amt = Number(p.amount) || 0;
    fixedPaidByKey[p.fixedCostKey] = (fixedPaidByKey[p.fixedCostKey] ?? 0) + amt;
    totalFixedPaid += amt;
  }
  const totalVariableCost = week.variableExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const totalCost = totalFixedCost + totalVariableCost;

  let totalRevenue = 0;
  let totalOnlineRevenue = 0;
  let totalCashRevenue = 0;
  let daysWithRevenue = 0;

  for (const day of week.dailyEntries) {
    const rev = Number(day.totalRevenue) || 0;
    const online = Number(day.onlineRevenue) || 0;
    const cash = Number(day.cashRevenue) || 0;
    totalRevenue += rev;
    totalOnlineRevenue += online;
    totalCashRevenue += cash;
    if (rev > 0) daysWithRevenue += 1;
  }

  const profitLoss = totalRevenue - totalCost;
  const profitMarginPct = totalRevenue > 0 ? (profitLoss / totalRevenue) * 100 : 0;
  const foodCostPct = totalRevenue > 0 ? (totalVariableCost / totalRevenue) * 100 : 0;
  const avgDailyRevenue = daysWithRevenue > 0 ? totalRevenue / daysWithRevenue : 0;

  // Group variable costs by category (keep configured order + any custom keys)
  const catMap = new Map<string, { key: string; name: string; amount: number; entriesCount: number }>();
  for (const cat of variableCategories) {
    catMap.set(cat.key, { key: cat.key, name: cat.name, amount: 0, entriesCount: 0 });
  }
  for (const exp of week.variableExpenses) {
    const existing = catMap.get(exp.categoryKey);
    if (existing) {
      existing.amount += Number(exp.amount) || 0;
      existing.entriesCount += 1;
    } else {
      catMap.set(exp.categoryKey, {
        key: exp.categoryKey,
        name: exp.categoryName,
        amount: Number(exp.amount) || 0,
        entriesCount: 1,
      });
    }
  }

  // Item totals from menu snapshot
  const sortedMenu = [...week.menuSnapshot].sort((a, b) => a.sortOrder - b.sortOrder);
  let totalFullItems = 0;
  let totalHalfItems = 0;
  let totalFullItemRevenue = 0;
  let totalHalfItemRevenue = 0;

  const itemTotals = sortedMenu.map((item) => {
    let fullQty = 0;
    let halfQty = 0;
    for (const day of week.dailyEntries) {
      fullQty += Number(day.fullSales?.[item.code] ?? 0) || 0;
      halfQty += Number(day.halfSales?.[item.code] ?? 0) || 0;
    }
    const fullRevenue = fullQty * item.fullPrice;
    const halfRevenue = halfQty * item.halfPrice;
    totalFullItems += fullQty;
    totalHalfItems += halfQty;
    totalFullItemRevenue += fullRevenue;
    totalHalfItemRevenue += halfRevenue;

    return {
      code: item.code,
      name: item.name,
      halfPrice: item.halfPrice,
      fullPrice: item.fullPrice,
      fullQty,
      halfQty,
      fullRevenue,
      halfRevenue,
      totalRevenue: fullRevenue + halfRevenue,
    };
  });

  const totalItemizedRevenue = totalFullItemRevenue + totalHalfItemRevenue;
  const reconciliationGap = totalRevenue - totalItemizedRevenue;

  return {
    totalFixedCost,
    totalFixedPaid,
    fixedPaidByKey,
    totalVariableCost,
    totalCost,
    totalRevenue,
    totalOnlineRevenue,
    totalCashRevenue,
    profitLoss,
    profitMarginPct,
    foodCostPct,
    totalFullItems,
    totalHalfItems,
    totalFullItemRevenue,
    totalHalfItemRevenue,
    totalItemizedRevenue,
    reconciliationGap,
    daysWithRevenue,
    avgDailyRevenue,
    variableByCategory: Array.from(catMap.values()),
    itemTotals,
  };
}
