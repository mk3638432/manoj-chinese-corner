"use client";

import { useRef, useState } from "react";
import {
  Camera,
  Check,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { compressReceiptImage } from "@/lib/image-compress";
import { AttendanceCard } from "./AttendanceCard";
import type {
  AttendanceStatus,
  ComputedWeekSummary,
  FixedCostTemplate,
  VariableCategory,
  WeekRecord,
} from "@/lib/types";
import { formatINR, formatTinyDate, getTodayIST } from "@/lib/utils";

interface ExpensesSectionProps {
  week: WeekRecord;
  summary: ComputedWeekSummary;
  variableCategories: VariableCategory[];
  fixedCostTemplates: FixedCostTemplate[];
  onSetAttendance: (payload: {
    staffKey: string;
    date: string;
    status: AttendanceStatus;
  }) => Promise<void>;
  onAddExpense: (payload: {
    date: string;
    categoryKey: string;
    categoryName: string;
    amount: number;
    note?: string;
    receiptUrl?: string;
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
  onAddFixedPayment: (payload: {
    date: string;
    fixedCostKey: string;
    fixedCostName: string;
    amount: number;
    note?: string;
  }) => Promise<void>;
  onDeleteFixedPayment: (paymentId: string) => Promise<void>;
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
  fixedCostTemplates,
  onSetAttendance,
  onAddExpense,
  onDeleteExpense,
  onSetCategoryTotal,
  onUpdateFixedCost,
  onAddFixedPayment,
  onDeleteFixedPayment,
}: ExpensesSectionProps) {
  const disabled = week.status === "closed";
  const defaultDate = getDefaultDateInWeek(week);

  // Add Variable Expense top form state
  const [date, setDate] = useState(defaultDate);
  const [categoryKey, setCategoryKey] = useState(
    variableCategories[1]?.key ?? variableCategories[0]?.key ?? "chicken"
  );
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState<{
    title: string;
    url: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [adding, setAdding] = useState(false);

  // Inline "+ Add" quick adder per variable category row
  const [addingCatKey, setAddingCatKey] = useState<string | null>(null);
  const [quickAddAmount, setQuickAddAmount] = useState("");
  const [quickAdding, setQuickAdding] = useState(false);

  // Inline "Edit total" override per variable category row
  const [editingCatKey, setEditingCatKey] = useState<string | null>(null);
  const [editCatValue, setEditCatValue] = useState("");
  const [savingCat, setSavingCat] = useState<string | null>(null);

  // Fixed cost drafts & payment recording
  const [fixedDrafts, setFixedDrafts] = useState<Record<string, string>>({});
  const [savingFixed, setSavingFixed] = useState<string | null>(null);

  const [payingFixedKey, setPayingFixedKey] = useState<string | null>(null);
  const [payDate, setPayDate] = useState(defaultDate);
  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");
  const [savingPay, setSavingPay] = useState(false);

  const selectedCatSummary = summary.variableByCategory.find(
    (c) => c.key === categoryKey
  );
  const currentCatAmount = selectedCatSummary?.amount ?? 0;
  const typedAmount = Math.max(0, Math.round(Number(amount) || 0));

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptError(null);
    setCompressing(true);
    try {
      const compressed = await compressReceiptImage(file);
      setReceiptUrl(compressed);
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : "Failed to load photo.");
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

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
        receiptUrl: receiptUrl ?? undefined,
      });
      setAmount("");
      setNote("");
      setReceiptUrl(null);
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

  async function handleAddFixedPay(fixedCostKey: string, fixedCostName: string) {
    const val = Math.max(0, Math.round(Number(payAmount) || 0));
    if (val <= 0) return;
    setSavingPay(true);
    try {
      await onAddFixedPayment({
        date: payDate,
        fixedCostKey,
        fixedCostName,
        amount: val,
        note: payNote.trim() || undefined,
      });
      setPayingFixedKey(null);
      setPayAmount("");
      setPayNote("");
      setPayDate(defaultDate);
    } finally {
      setSavingPay(false);
    }
  }

  const fixedPayments = week.fixedCostPayments ?? [];

  return (
    <div className="space-y-6">
      {/* Add Variable Expense Quick Form */}
      <form
        id="add-variable-expense"
        onSubmit={handleAdd}
        className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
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
              disabled={disabled || adding || compressing}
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
          <div className="flex flex-wrap items-center gap-2 lg:col-span-12">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              disabled={disabled || compressing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
            >
              {compressing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5 text-sky-600" />
              )}
              {receiptUrl ? "Change Bill Photo" : "Attach Bill Photo (optional)"}
            </button>
            {receiptUrl && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
                <button
                  type="button"
                  onClick={() =>
                    setViewingReceipt({ title: "Bill preview", url: receiptUrl })
                  }
                  className="inline-flex items-center gap-1 hover:underline"
                >
                  <ImageIcon className="h-3.5 w-3.5" /> Bill attached (preview)
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptUrl(null)}
                  className="text-emerald-700 hover:text-rose-600"
                  title="Remove photo"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {receiptError && (
              <span className="text-xs text-rose-600">{receiptError}</span>
            )}
          </div>
        </div>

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

      {/* Staff Attendance & Auto-Salary Calculator */}
      <AttendanceCard
        week={week}
        fixedCostTemplates={fixedCostTemplates}
        onSetAttendance={onSetAttendance}
      />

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

        {/* Fixed Cost Per Week + Payment / Advance Notes */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Fixed Cost (Per Week)
              </h4>
              <p className="text-[11px] text-slate-500">
                Click <strong>+ Pay</strong> to record advances/notes (e.g. ₹2,000 given to Master today)
              </p>
            </div>
            <div className="text-right">
              <span className="tabular-nums block text-sm font-bold text-slate-900">
                {formatINR(summary.totalFixedCost)}
              </span>
              {summary.totalFixedPaid > 0 && (
                <span className="tabular-nums block text-[10px] font-semibold text-emerald-700">
                  Paid {formatINR(summary.totalFixedPaid)}
                </span>
              )}
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {week.fixedCosts.map((item) => {
              const draftVal = fixedDrafts[item.key];
              const isDirty = draftVal !== undefined && Number(draftVal) !== item.amount;
              const paid = summary.fixedPaidByKey[item.key] ?? 0;
              const balance = item.amount - paid;
              const isPaying = payingFixedKey === item.key;

              return (
                <div key={item.key} className="px-4 py-2.5 hover:bg-slate-50/70">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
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
                      {paid > 0 && (
                        <p className="tabular-nums mt-0.5 text-[11px] font-medium text-emerald-700">
                          Paid {formatINR(paid)} ·{" "}
                          {balance > 0 ? (
                            <span className="text-slate-600">
                              Remaining {formatINR(balance)}
                            </span>
                          ) : balance === 0 ? (
                            <span className="text-emerald-700">Settled ✓</span>
                          ) : (
                            <span className="text-amber-700">
                              +{formatINR(Math.abs(balance))} above budget
                            </span>
                          )}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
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
                        className="tabular-nums w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right text-sm font-medium text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none disabled:opacity-60"
                      />
                      {isDirty ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => saveFixed(item.key, Number(draftVal))}
                            disabled={savingFixed === item.key}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                            title="Save weekly fixed cost"
                          >
                            {savingFixed === item.key ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setFixedDrafts((prev) => {
                                const copy = { ...prev };
                                delete copy[item.key];
                                return copy;
                              })
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            title="Cancel change"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : !disabled ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setPayingFixedKey(isPaying ? null : item.key);
                              setPayDate(defaultDate);
                              setPayAmount("");
                              setPayNote("");
                            }}
                            className="inline-flex items-center gap-0.5 rounded-lg bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
                            title={`Record payment/advance note for ${item.name}`}
                          >
                            <Plus className="h-3 w-3" /> Pay
                          </button>
                          {item.isOverride && (
                            <button
                              type="button"
                              onClick={() => saveFixed(item.key, item.defaultAmount)}
                              className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              title={`Reset to template default (${formatINR(item.defaultAmount)})`}
                            >
                              <RotateCcw className="h-3 w-3" />
                            </button>
                          )}
                        </>
                      ) : null}
                    </div>
                  </div>

                  {/* Inline record payment form (tracks paid + note without double-counting weekly fixed budget) */}
                  {isPaying && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-sky-200 bg-sky-50/70 p-2.5">
                      <input
                        type="date"
                        min={week.weekStartDate}
                        max={week.weekEndDate}
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                      />
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-semibold text-sky-700">₹</span>
                        <input
                          type="number"
                          min={1}
                          autoFocus
                          placeholder="2000"
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddFixedPay(item.key, item.name);
                            } else if (e.key === "Escape") {
                              setPayingFixedKey(null);
                            }
                          }}
                          className="tabular-nums w-24 rounded-lg border border-sky-300 bg-white px-2 py-1 text-right text-xs font-semibold text-slate-900 focus:outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Note (e.g. Advance given to Master)"
                        value={payNote}
                        onChange={(e) => setPayNote(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddFixedPay(item.key, item.name);
                          }
                        }}
                        className="min-w-[160px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={savingPay || (Number(payAmount) || 0) <= 0}
                        onClick={() => handleAddFixedPay(item.key, item.name)}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                      >
                        {savingPay ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          "Save"
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayingFixedKey(null)}
                        className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-500 hover:bg-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between border-t-2 border-slate-200 bg-slate-50 px-4 py-3 font-bold text-slate-900">
            <span className="text-sm">TOTAL</span>
            <span className="tabular-nums text-sm">
              {formatINR(summary.totalFixedCost)}
            </span>
          </div>
        </div>
      </div>

      {/* Logs: Fixed Cost Payments & Notes + Variable Expense Log */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Fixed Cost Payments & Notes Log */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Fixed Cost Payments &amp; Notes ({fixedPayments.length})
              </h4>
              <p className="text-[11px] text-slate-500">
                Tracks cash/advances paid against weekly fixed costs (no double-count)
              </p>
            </div>
            <span className="tabular-nums text-xs font-bold text-sky-700">
              {formatINR(summary.totalFixedPaid)}
            </span>
          </div>
          {fixedPayments.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-400">
              No fixed cost payments or notes logged yet. Click <strong>+ Pay</strong> on
              any fixed cost row above (e.g., MASTER SALARY → ₹2,000).
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs font-semibold text-slate-500">
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Item</th>
                    <th className="px-4 py-2.5">Note</th>
                    <th className="px-4 py-2.5 text-right">Paid</th>
                    <th className="px-4 py-2.5 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...fixedPayments]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                          {formatTinyDate(p.date)}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {p.fixedCostName}
                        </td>
                        <td className="px-4 py-2.5 text-slate-500">{p.note || "—"}</td>
                        <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-sky-700">
                          {formatINR(p.amount)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => onDeleteFixedPayment(p.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                            title="Delete payment entry"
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

        {/* Variable Expense Log */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Variable Expense Log ({week.variableExpenses.length})
              </h4>
              <p className="text-[11px] text-slate-500">
                All daily purchases summed into variable categories
              </p>
            </div>
            <span className="tabular-nums text-xs font-bold text-amber-700">
              {formatINR(summary.totalVariableCost)}
            </span>
          </div>
          {week.variableExpenses.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-400">
              No variable expenses logged this week yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs font-semibold text-slate-500">
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">Note</th>
                    <th className="px-4 py-2.5 text-center">Bill</th>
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
                        <td className="px-4 py-2.5 text-center">
                          {exp.receiptUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                setViewingReceipt({
                                  title: `${exp.categoryName} · ${formatTinyDate(exp.date)} · ${formatINR(exp.amount)}`,
                                  url: exp.receiptUrl!,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100"
                              title="View bill photo"
                            >
                              <ImageIcon className="h-3.5 w-3.5" /> View
                            </button>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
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

      {/* Receipt Lightbox Modal */}
      {viewingReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs"
          onClick={() => setViewingReceipt(null)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <p className="truncate text-sm font-semibold text-slate-900">
                {viewingReceipt.title}
              </p>
              <button
                type="button"
                onClick={() => setViewingReceipt(null)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close bill viewer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto bg-slate-100 p-3">
              <img
                src={viewingReceipt.url}
                alt={viewingReceipt.title}
                className="mx-auto max-h-[68vh] rounded-xl object-contain shadow-xs"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
