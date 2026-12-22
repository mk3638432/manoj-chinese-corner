"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  ShoppingBasket,
  Trash2,
  X,
} from "lucide-react";
import { useLedgerCacheUpdater } from "@/lib/queries";
import type { AppSettings, SupplyGroup, SupplyItem } from "@/lib/types";
import { cn, formatINR, makeId } from "@/lib/utils";

interface SuppliesClientProps {
  initialSettings: AppSettings;
}

export function SuppliesClient({ initialSettings }: SuppliesClientProps) {
  const cache = useLedgerCacheUpdater();
  const [items, setItems] = useState<SupplyItem[]>(
    [...(initialSettings.supplyItems ?? [])].sort((a, b) => a.sortOrder - b.sortOrder)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  // Add item form
  const [group, setGroup] = useState<SupplyGroup>("maligai");
  const [name, setName] = useState("");
  const [tamilName, setTamilName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    tamilName: string;
    quantity: string;
    unit: string;
    price: string;
    note: string;
  }>({ name: "", tamilName: "", quantity: "", unit: "", price: "", note: "" });

  async function persist(nextItems: SupplyItem[]) {
    setSaving(true);
    setError(null);
    const prevItems = items;
    setItems(nextItems);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ supplyItems: nextItems }),
      });
      const data = await res.json();
      if (!res.ok) {
        setItems(prevItems);
        setError(data.error ?? "Failed to save supply list.");
        return;
      }
      if (data.settings) {
        cache.updateSettings(data.settings);
      }
    } catch {
      setItems(prevItems);
      setError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanQty = quantity.trim();
    if (!cleanName || !cleanQty) return;

    const groupItems = items.filter((i) => i.group === group);
    const numericPrice = price.trim() ? Math.max(0, Math.round(Number(price) || 0)) : undefined;

    const newItem: SupplyItem = {
      id: makeId("sup"),
      group,
      name: cleanName,
      tamilName: tamilName.trim() || undefined,
      quantity: cleanQty,
      unit: unit.trim() || undefined,
      price: numericPrice,
      note: note.trim() || undefined,
      checked: false,
      sortOrder: groupItems.length + 1,
    };

    await persist([...items, newItem]);
    setName("");
    setTamilName("");
    setQuantity("");
    setUnit("");
    setPrice("");
    setNote("");
  }

  function startEdit(item: SupplyItem) {
    setEditingId(item.id);
    setEditDraft({
      name: item.name,
      tamilName: item.tamilName ?? "",
      quantity: item.quantity,
      unit: item.unit ?? "",
      price: item.price !== undefined ? String(item.price) : "",
      note: item.note ?? "",
    });
  }

  async function saveEdit(item: SupplyItem) {
    const cleanName = editDraft.name.trim();
    const cleanQty = editDraft.quantity.trim();
    if (!cleanName || !cleanQty) return;

    const numericPrice = editDraft.price.trim()
      ? Math.max(0, Math.round(Number(editDraft.price) || 0))
      : undefined;

    const next = items.map((i) =>
      i.id === item.id
        ? {
            ...i,
            name: cleanName,
            tamilName: editDraft.tamilName.trim() || undefined,
            quantity: cleanQty,
            unit: editDraft.unit.trim() || undefined,
            price: numericPrice,
            note: editDraft.note.trim() || undefined,
          }
        : i
    );
    setEditingId(null);
    await persist(next);
  }

  async function toggleCheck(id: string) {
    const next = items.map((i) =>
      i.id === id ? { ...i, checked: !i.checked } : i
    );
    await persist(next);
  }

  async function deleteItem(id: string) {
    const next = items.filter((i) => i.id !== id);
    await persist(next);
  }

  async function resetAllChecks() {
    const next = items.map((i) => ({ ...i, checked: false }));
    await persist(next);
  }

  function formatGroupText(title: string, list: SupplyItem[]): string {
    const lines = list.map((i) => {
      const tamil = i.tamilName ? ` (${i.tamilName})` : "";
      const qtyPart = `${i.quantity}${i.unit ? ` ${i.unit}` : ""}`;
      const notePart = i.note ? ` [${i.note}]` : "";
      return `• ${i.name}${tamil} - ${qtyPart}${notePart}`;
    });
    return `*${title}*\n${lines.join("\n")}`;
  }

  async function copyList(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLabel(label);
      setTimeout(() => setCopiedLabel(null), 2000);
    } catch {
      setError("Could not access clipboard.");
    }
  }

  const maligaiItems = items
    .filter((i) => i.group === "maligai")
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const essenceItems = items
    .filter((i) => i.group === "essence")
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const maligaiCost = maligaiItems.reduce((s, i) => s + (i.price ?? 0), 0);
  const essenceCost = essenceItems.reduce((s, i) => s + (i.price ?? 0), 0);
  const totalCost = maligaiCost + essenceCost;
  const anyChecked = items.some((i) => i.checked);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
            <ShoppingBasket className="h-5 w-5 text-emerald-600" />
            Maligai &amp; Essence Weekly List
          </h1>
          <p className="text-sm text-slate-500">
            Check off items as you buy, edit quantities/prices, or copy your vendor order
            list in one tap.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {saving && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...
            </span>
          )}
          {anyChecked && (
            <button
              type="button"
              onClick={resetAllChecks}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Checks
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              copyList(
                "all",
                `${initialSettings.businessName} — Weekly Order\n\n${formatGroupText("MALIGAI (Groceries)", maligaiItems)}\n\n${formatGroupText("ESSENCE & SAUCES", essenceItems)}`
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {copiedLabel === "all" ? (
              <>
                <Check className="h-3.5 w-3.5" /> Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy Full List
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
            Maligai
          </p>
          <p className="tabular-nums mt-1 text-xl font-bold text-slate-900">
            {maligaiItems.length} items
          </p>
          <p className="tabular-nums mt-0.5 text-xs text-amber-800">
            {maligaiCost > 0
              ? `Est. ${formatINR(maligaiCost)}`
              : `${maligaiItems.filter((i) => i.checked).length}/${maligaiItems.length} bought`}
          </p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-800">
            Essence / Sauces
          </p>
          <p className="tabular-nums mt-1 text-xl font-bold text-slate-900">
            {essenceItems.length} items
          </p>
          <p className="tabular-nums mt-0.5 text-xs text-sky-800">
            {essenceCost > 0
              ? `Est. ${formatINR(essenceCost)}`
              : `${essenceItems.filter((i) => i.checked).length}/${essenceItems.length} bought`}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total List
          </p>
          <p className="tabular-nums mt-1 text-xl font-bold text-slate-900">
            {totalCost > 0 ? formatINR(totalCost) : `${items.length} items`}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {items.filter((i) => i.checked).length}/{items.length} checked off
          </p>
        </div>
      </div>

      {/* Add Item Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Add New Item</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">Section</label>
            <select
              value={group}
              onChange={(e) => setGroup(e.target.value as SupplyGroup)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            >
              <option value="maligai">MALIGAI</option>
              <option value="essence">ESSENCE / SAUCES</option>
            </select>
          </div>
          <div className="lg:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Item Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Tomato sauce"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Tamil Name (opt.)
            </label>
            <input
              type="text"
              placeholder="e.g. அரிசி"
              value={tamilName}
              onChange={(e) => setTamilName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="lg:col-span-1">
            <label className="mb-1 block text-xs font-medium text-slate-600">Qty *</label>
            <input
              type="text"
              required
              placeholder="5"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">Unit</label>
            <input
              type="text"
              placeholder="kg / pkts / Can"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Cost ₹ (opt.)
            </label>
            <input
              type="number"
              min={0}
              placeholder="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="tabular-nums w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="lg:col-span-10">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Brand / Note (optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Star brand, 76cm, vendor name..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-end lg:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" /> Add Item
            </button>
          </div>
        </div>
      </form>

      {/* Two Lists Side by Side */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {(
          [
            {
              key: "maligai" as const,
              title: "MALIGAI (Groceries)",
              accent: "bg-amber-600",
              badge: "bg-amber-50 text-amber-800",
              list: maligaiItems,
              subtotal: maligaiCost,
            },
            {
              key: "essence" as const,
              title: "ESSENCE & SAUCES",
              accent: "bg-sky-600",
              badge: "bg-sky-50 text-sky-800",
              list: essenceItems,
              subtotal: essenceCost,
            },
          ]
        ).map((section) => (
          <div
            key={section.key}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
          >
            <div
              className={cn(
                "flex items-center justify-between px-4 py-3 text-white",
                section.accent
              )}
            >
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider">
                  {section.title}
                </h3>
                <p className="text-[11px] text-white/85">
                  {section.list.filter((i) => i.checked).length} of {section.list.length}{" "}
                  bought
                  {section.subtotal > 0 ? ` · Est. ${formatINR(section.subtotal)}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  copyList(section.key, formatGroupText(section.title, section.list))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/30"
              >
                {copiedLabel === section.key ? (
                  <>
                    <Check className="h-3 w-3" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copy
                  </>
                )}
              </button>
            </div>

            {section.list.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-slate-400">
                No items yet. Add one above.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {section.list.map((item) => {
                  const isEditing = editingId === item.id;
                  if (isEditing) {
                    return (
                      <div key={item.id} className="space-y-2 bg-slate-50 p-3">
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Item name"
                            value={editDraft.name}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, name: e.target.value }))
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none"
                          />
                          <input
                            type="text"
                            placeholder="Tamil name"
                            value={editDraft.tamilName}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, tamilName: e.target.value }))
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            placeholder="Qty"
                            value={editDraft.quantity}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, quantity: e.target.value }))
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                          />
                          <input
                            type="text"
                            placeholder="Unit"
                            value={editDraft.unit}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, unit: e.target.value }))
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                          />
                          <input
                            type="number"
                            min={0}
                            placeholder="Cost ₹"
                            value={editDraft.price}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, price: e.target.value }))
                            }
                            className="tabular-nums rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Note / brand"
                            value={editDraft.note}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, note: e.target.value }))
                            }
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => saveEdit(item)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3.5 w-3.5" /> Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                            title="Cancel"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/70",
                        item.checked && "bg-slate-50/60"
                      )}
                    >
                      <label className="flex min-w-0 flex-1 items-start gap-3">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => toggleCheck(item.id)}
                          className="mt-0.5 h-4 w-4 shrink-0 rounded accent-emerald-600"
                        />
                        <div className="min-w-0">
                          <p
                            className={cn(
                              "text-sm font-medium text-slate-900",
                              item.checked && "text-slate-400 line-through"
                            )}
                          >
                            {item.name}
                            {item.tamilName && (
                              <span className="ml-1.5 text-xs font-normal text-slate-500">
                                ({item.tamilName})
                              </span>
                            )}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                "rounded-md px-2 py-0.5 text-[11px] font-semibold",
                                section.badge
                              )}
                            >
                              {item.quantity}
                              {item.unit ? ` ${item.unit}` : ""}
                            </span>
                            {item.note && (
                              <span className="text-[11px] text-slate-500">
                                {item.note}
                              </span>
                            )}
                            {item.price !== undefined && item.price > 0 && (
                              <span className="tabular-nums text-[11px] font-semibold text-emerald-700">
                                {formatINR(item.price)}
                              </span>
                            )}
                          </div>
                        </div>
                      </label>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="Edit item"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteItem(item.id)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
