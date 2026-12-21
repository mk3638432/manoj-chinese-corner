"use client";

import { useState } from "react";
import { Check, Loader2, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import type { ComputedWeekSummary, VariableCategory, WeekRecord } from "@/lib/types";
import { cn, formatINR, formatTinyDate, getTodayIST } from "@/lib/utils";

interface ExpensesSectionProps {
  week: WeekRecord;
  summary: ComputedWeekSummary;
  variableCategories: VariableCategory[];
  onAddExpense: (payload: {
    date: string;
    categoryKey: string;
    categoryName: string;
    amount: number;
    note?: string;
  }) => Promise<void>;
  onDeleteExpense: (expenseId: string) => Promise<void>;
  onSetCategoryTotal: (payload: {
    categoryKey: string;
    categoryName: string;
    amount: number;
  }) => Promise<void>;
  onUpdateFixedCost: (payload: {
    key: string;
    amount: number;
    note?: string;
  }) => Promise<void>;
}

function getDefaultDateInWeek(week: WeekRecord): string {
  const today = getTodayIST();
  if (today >= week.weekStartDate && today <= week.weekEndDate) return today;
  return week.weekStartDate;
}

export function ExpensesSection({
  week,
  summary,
  variableCategories,
  onAddExpense,
  onDeleteExpense,
  onSetCategoryTotal,
  onUpdateFixedCost,
}: ExpensesSectionProps) {
  const disabled = week.status === "closed";
  const defaultDate = getDefaultDateInWeek(week);

  // Add Expense top form state
  const [date, setDate] = useState(defaultDate);
  const [categoryKey, setCategoryKey] = useState(
    variableCategories[1]?.key ?? variableCategories[0]?.key ?? "chicken"
  );
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [adding, setAdding] = useState(false);

  // Inline "+ Add" quick adder per category row (800 + 1200 -> 2000!)
  const [addingCatKey, setAddingCatKey] = useState<string | null>(null);
  const [quickAddAmount, setQuickAddAmount] = useState("");
  const [quickAdding, setQuickAdding] = useState(false);

  // Inline "Edit total" override per category row
  const [editingCatKey, setEditingCatKey] = useState<string | null>(null);
  const [editCatValue, setEditCatValue] = useState("");
  const [savingCat, setSavingCat] = useState<string | null>(null);

  // Fixed cost drafts
  const [fixedDrafts, setFixedDrafts] = useState<Record<string, string>>({});
  const [savingFixed, setSavingFixed] = useState<string | null>(null);

  const selectedCatSummary = summary.variableByCategory.find(
    (c) => c.key === categoryKey
  );
  const currentCatAmount = selectedCatSummary?.amount ?? 0;
  const typedAmount = Math.max(0, Math.round(Number(amount) || 0));

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (typedAmount <= 0) return;
    const cat = variableCategories.find((c) => c.key === categoryKey);
    setAdding(true);
    try {
      await onAddExpense({
        date,
        categoryKey,
        categoryName: cat?.name ?? categoryKey.toUpperCase(),
        amount: typedAmount,
        note: note.trim() || undefined,
      });
      setAmount("");
      setNote("");
    } finally {
      setAdding(false);
    }
  }

  async function handleQuickAdd(catKey: string, catName: string) {
    const val = Math.max(0, Math.round(Number(quickAddAmount) || 0));
    if (val <= 0) return;
    setQuickAdding(true);
    try {
      await onAddExpense({
        date: defaultDate,
        categoryKey: catKey,
        categoryName: catName,
        amount: val,
        note: "Quick add",
      });
      setAddingCatKey(null);
      setQuickAddAmount("");
    } finally {
      setQuickAdding(false);
    }
  }

  async function saveCategoryTotal(key: string, name: string) {
    const val = Math.max(0, Math.round(Number(editCatValue) || 0));
    setSavingCat(key);
    try {
      await onSetCategoryTotal({ categoryKey: key, categoryName: name, amount: val });
      setEditingCatKey(null);
      setEditCatValue("");
    } finally {
      setSavingCat(null);
    }
  }

  async function saveFixed(key: string, val: number) {
    setSavingFixed(key);
    try {
      await onUpdateFixedCost({ key, amount: Math.max(0, Math.round(val)) });
      setFixedDrafts((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    } finally {
      setSavingFixed(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Add Variable Expense Quick Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Add Variable Expense Entry (Auto-Adds to Category Total)
            </h3>
            <p className="text-xs text-slate-500">
              Example: If <strong>CHICKEN</strong> is already ₹800, just enter{" "}
              <strong>1200</strong> here — it automatically becomes{" "}
              <strong>₹2,000</strong> and saves to MongoDB.
            </p>
          </div>
          <span className="tabular-nums shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
            Week Variable: {formatINR(summary.totalVariableCost)}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">Date</label>
            <input
              type="date"
              disabled={disabled}
              min={week.weekStartDate}
              max={week.weekEndDate}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
            />
          </div>
          <div className="lg:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
            <select
              disabled={disabled}
              value={categoryKey}
              onChange={(e) => setCategoryKey(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
            >
              {variableCategories.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Amount to Add (₹)
            </label>
            <input
              type="number"
              min={1}
              required
              disabled={disabled}
              placeholder="e.g. 1200"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="tabular-nums w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
            />
          </div>
          <div className="lg:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Note (optional)
            </label>
            <input
              type="text"
              disabled={disabled}
              placeholder="Vendor, qty, bill ref..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
            />
          </div>
          <div className="flex items-end lg:col-span-2">
            <button
              type="submit"
              disabled={disabled || adding}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {adding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Add to Total
            </button>
          </div>
        </div>

        {/* Live math preview */}
        {typedAmount > 0 && selectedCatSummary && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
            <span>{selectedCatSummary.name}:</span>
            <span className="tabular-nums">{formatINR(currentCatAmount)}</span>
            <span>+</span>
            <span className="tabular-nums">{formatINR(typedAmount)}</span>
            <span>=</span>
            <strong className="tabular-nums text-emerald-900">
              {formatINR(currentCatAmount + typedAmount)}
            </strong>
          </div>
        )}
      </form>

      {/* Side-by-side Variable Category Totals + Fixed Costs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Variable Cost Weekly Totals */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Variable Cost (Week Totals)
              </h4>
              <p className="text-[11px] text-slate-500">
                Click <strong>+ Add</strong> on any row to add without mental math
              </p>
            </div>
            <span className="tabular-nums text-sm font-bold text-slate-900">
              {formatINR(summary.totalVariableCost)}
            </span>
          </div>
          <table className="w-full border-collapse text-sm">
            <tbody className="divide-y divide-slate-100">
              {summary.variableByCategory.map((cat) => {
                const isAddingHere = addingCatKey === cat.key;
                const isEditingHere = editingCatKey === cat.key;
                const previewVal = Math.max(0, Math.round(Number(quickAddAmount) || 0));

                return (
                  <tr key={cat.key} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <span className="font-medium text-slate-800">{cat.name}</span>
                      {cat.entriesCount > 0 && (
                        <span className="ml-2 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                          {cat.entriesCount} {cat.entriesCount === 1 ? "entry" : "entries"}
                        </span>
                      )}
                      {isAddingHere && previewVal > 0 && (
                        <p className="tabular-nums mt-0.5 text-[11px] font-medium text-emerald-700">
                          {formatINR(cat.amount)} + {formatINR(previewVal)} ={" "}
                          <strong>{formatINR(cat.amount + previewVal)}</strong>
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {isAddingHere ? (
                        <div className="inline-flex items-center gap-1">
                          <span className="text-xs font-semibold text-emerald-700">+₹</span>
                          <input
                            type="number"
                            min={1}
                            autoFocus
                            placeholder="1200"
                            value={quickAddAmount}
                            onChange={(e) => setQuickAddAmount(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleQuickAdd(cat.key, cat.name);
                              } else if (e.key === "Escape") {
                                setAddingCatKey(null);
                                setQuickAddAmount("");
                              }
                            }}
                            className="tabular-nums w-20 rounded-lg border border-emerald-400 bg-white px-2 py-1 text-right text-sm font-medium text-slate-900 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={quickAdding || previewVal <= 0}
                            onClick={() => handleQuickAdd(cat.key, cat.name)}
                            className="flex h-7 items-center rounded-lg bg-emerald-600 px-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {quickAdding ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              "Add"
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAddingCatKey(null);
                              setQuickAddAmount("");
                            }}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : isEditingHere ? (
                        <div className="inline-flex items-center gap-1">
                          <span className="text-xs text-slate-400">₹</span>
                          <input
                            type="number"
                            min={0}
                            autoFocus
                            value={editCatValue}
                            onChange={(e) => setEditCatValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") saveCategoryTotal(cat.key, cat.name);
                              else if (e.key === "Escape") setEditingCatKey(null);
                            }}
                            className="tabular-nums w-20 rounded-lg border border-sky-400 bg-white px-2 py-1 text-right text-sm font-medium text-slate-900 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={savingCat === cat.key}
                            onClick={() => saveCategoryTotal(cat.key, cat.name)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-600 text-white hover:bg-sky-700"
                            title="Replace total"
                          >
                            {savingCat === cat.key ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCatKey(null)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <span className="tabular-nums font-semibold text-slate-900">
                            {formatINR(cat.amount)}
                          </span>
                          {!disabled && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCatKey(null);
                                  setAddingCatKey(cat.key);
                                  setQuickAddAmount("");
                                }}
                                className="inline-flex items-center gap-0.5 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                                title={`Add an expense on top of ${formatINR(cat.amount)}`}
                              >
                                <Plus className="h-3 w-3" /> Add
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAddingCatKey(null);
                                  setEditingCatKey(cat.key);
                                  setEditCatValue(String(cat.amount));
                                }}
                                className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                title="Replace weekly total directly"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                <td className="px-4 py-3">TOTAL</td>
                <td className="tabular-nums px-4 py-3 text-right">
                  {formatINR(summary.totalVariableCost)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Fixed Cost Per Week */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Fixed Cost (Per Week)
              </h4>
              <p className="text-[11px] text-slate-500">
                Auto-loaded from templates; override per week if needed
              </p>
            </div>
            <span className="tabular-nums text-sm font-bold text-slate-900">
              {formatINR(summary.totalFixedCost)}
            </span>
          </div>
          <table className="w-full border-collapse text-sm">
            <tbody className="divide-y divide-slate-100">
              {week.fixedCosts.map((item) => {
                const draftVal = fixedDrafts[item.key];
                const isDirty = draftVal !== undefined && Number(draftVal) !== item.amount;
                return (
                  <tr key={item.key} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-slate-800">{item.name}</span>
                        {item.isOverride && (
                          <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            Override
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {item.basis.toUpperCase()} · default {formatINR(item.defaultAmount)}
                        {item.note ? ` · ${item.note}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-2 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <span className="text-xs text-slate-400">₹</span>
                        <input
                          type="number"
                          min={0}
                          disabled={disabled}
                          value={draftVal ?? String(item.amount)}
                          onChange={(e) =>
                            setFixedDrafts((prev) => ({
                              ...prev,
                              [item.key]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && isDirty)
                              saveFixed(item.key, Number(draftVal));
                          }}
                          className="tabular-nums w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right text-sm font-medium text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
                        />
                        {isDirty ? (
                          <button
                            type="button"
                            onClick={() => saveFixed(item.key, Number(draftVal))}
                            disabled={savingFixed === item.key}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                            title="Save fixed cost"
                          >
                            {savingFixed === item.key ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </button>
                        ) : item.isOverride && !disabled ? (
                          <button
                            type="button"
                            onClick={() => saveFixed(item.key, item.defaultAmount)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            title={`Reset to template default (${formatINR(item.defaultAmount)})`}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                <td className="px-4 py-3">TOTAL</td>
                <td className="tabular-nums px-4 py-3 text-right">
                  {formatINR(summary.totalFixedCost)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Detailed Variable Expense Log */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Variable Expense Log ({week.variableExpenses.length})
          </h4>
        </div>
        {week.variableExpenses.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-slate-400">
            No variable expenses logged this week yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-semibold text-slate-500">
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Note</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...week.variableExpenses]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                        {formatTinyDate(exp.date)}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {exp.categoryName}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">{exp.note || "—"}</td>
                      <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-slate-900">
                        {formatINR(exp.amount)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => onDeleteExpense(exp.id)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                          title="Delete entry"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
