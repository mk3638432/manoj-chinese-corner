"use client";

import { useState } from "react";
import {
  Check,
  Database,
  Download,
  FileJson,
  Info,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useLedgerCacheUpdater } from "@/lib/queries";
import type {
  AppSettings,
  FixedCostTemplate,
  MenuItem,
  StorageMode,
  VariableCategory,
} from "@/lib/types";
import { cn, formatINR } from "@/lib/utils";

interface SettingsClientProps {
  mode: StorageMode;
  initialSettings: AppSettings;
}

export function SettingsClient({ mode, initialSettings }: SettingsClientProps) {
  const cache = useLedgerCacheUpdater();
  const [menuItems, setMenuItems] = useState<MenuItem[]>(
    [...initialSettings.menuItems].sort((a, b) => a.sortOrder - b.sortOrder)
  );
  const [fixedTemplates, setFixedTemplates] = useState<FixedCostTemplate[]>(
    [...initialSettings.fixedCostTemplates].sort((a, b) => a.sortOrder - b.sortOrder)
  );
  const [categories, setCategories] = useState<VariableCategory[]>(
    [...initialSettings.variableCategories].sort((a, b) => a.sortOrder - b.sortOrder)
  );
  const [newCatName, setNewCatName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function saveAll() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menuItems: menuItems.map((m, idx) => ({ ...m, sortOrder: idx + 1 })),
          fixedCostTemplates: fixedTemplates.map((t, idx) => ({
            ...t,
            sortOrder: idx + 1,
          })),
          variableCategories: categories.map((c, idx) => ({ ...c, sortOrder: idx + 1 })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to save settings.");
        return;
      }
      if (data.settings) {
        cache.updateSettings(data.settings);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  }

  function addMenuItem() {
    setMenuItems((prev) => [
      ...prev,
      {
        code: `IT${prev.length + 1}`,
        name: "New Menu Item",
        halfPrice: 80,
        fullPrice: 140,
        active: true,
        sortOrder: prev.length + 1,
      },
    ]);
  }

  function addCategory() {
    const clean = newCatName.trim().toUpperCase();
    if (!clean) return;
    const key = clean.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    if (categories.some((c) => c.key === key)) return;
    setCategories((prev) => [
      ...prev,
      { key, name: clean, sortOrder: prev.length + 1 },
    ]);
    setNewCatName("");
  }

  const monthlyTemplates = fixedTemplates.filter((t) => t.period === "monthly");
  const dailyTemplates = fixedTemplates.filter((t) => t.period === "daily");
  const weeklyTemplates = fixedTemplates.filter((t) => t.period === "weekly");

  const monthlyTotal = monthlyTemplates.reduce((sum, t) => sum + t.count * t.rate, 0);
  const dailyTotal = dailyTemplates.reduce((sum, t) => sum + t.rate, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Menu, Fixed Cost Templates &amp; Database
          </h1>
          <p className="text-sm text-slate-500">
            Updates here apply to all newly created weeks without rewriting past weeks.
          </p>
        </div>
        <button
          type="button"
          onClick={saveAll}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : saved ? (
            <Check className="h-4 w-4" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saved ? "Saved!" : "Save All Changes"}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* MENU EDITOR */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between bg-sky-600 px-4 py-3 text-white">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider">Menu &amp; Prices</h2>
            <p className="text-[11px] text-sky-100">
              Snapshot per week so old reports stay accurate when prices change
            </p>
          </div>
          <button
            type="button"
            onClick={addMenuItem}
            className="inline-flex items-center gap-1 rounded-lg bg-white/20 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/30"
          >
            <Plus className="h-3.5 w-3.5" /> Add Item
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600">
                <th className="px-4 py-2.5">Code</th>
                <th className="px-4 py-2.5">Name</th>
                <th className="px-4 py-2.5 text-right">Half Price (₹)</th>
                <th className="px-4 py-2.5 text-right">Full Price (₹)</th>
                <th className="px-4 py-2.5 text-center">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {menuItems.map((item, idx) => (
                <tr key={`${item.code}-${idx}`}>
                  <td className="px-4 py-2">
                    <input
                      type="text"
                      maxLength={8}
                      value={item.code}
                      onChange={(e) =>
                        setMenuItems((prev) =>
                          prev.map((m, i) =>
                            i === idx ? { ...m, code: e.target.value.toUpperCase() } : m
                          )
                        )
                      }
                      className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-bold uppercase text-sky-700"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) =>
                        setMenuItems((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m))
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-sm text-slate-900"
                    />
                  </td>
                  <td className="px-4 py-2 text-right">
                    <input
                      type="number"
                      min={0}
                      value={item.halfPrice}
                      onChange={(e) =>
                        setMenuItems((prev) =>
                          prev.map((m, i) =>
                            i === idx ? { ...m, halfPrice: Number(e.target.value) || 0 } : m
                          )
                        )
                      }
                      className="tabular-nums w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right text-sm"
                    />
                  </td>
                  <td className="px-4 py-2 text-right">
                    <input
                      type="number"
                      min={0}
                      value={item.fullPrice}
                      onChange={(e) =>
                        setMenuItems((prev) =>
                          prev.map((m, i) =>
                            i === idx ? { ...m, fullPrice: Number(e.target.value) || 0 } : m
                          )
                        )
                      }
                      className="tabular-nums w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right text-sm"
                    />
                  </td>
                  <td className="px-4 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={item.active}
                      onChange={(e) =>
                        setMenuItems((prev) =>
                          prev.map((m, i) =>
                            i === idx ? { ...m, active: e.target.checked } : m
                          )
                        )
                      }
                      className="h-4 w-4 rounded accent-emerald-600"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Gas double-count callout */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <p>{initialSettings.gasNote}</p>
      </div>

      {/* FIXED COST TEMPLATES */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Monthly Fixed */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Monthly Fixed (÷ 4 weeks)
              </h3>
              <p className="text-[11px] text-slate-500">
                Check &quot;Auto-add&quot; to include prorated amount in new weeks
              </p>
            </div>
            <span className="tabular-nums text-sm font-bold text-slate-900">
              {formatINR(monthlyTotal)}
            </span>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-left text-slate-500">
                <th className="px-3 py-2">Item</th>
                <th className="px-2 py-2 text-right">Count</th>
                <th className="px-2 py-2 text-right">Rate (₹)</th>
                <th className="px-2 py-2 text-right">Total</th>
                <th className="px-3 py-2 text-center">Auto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlyTemplates.map((t) => (
                <tr key={t.key}>
                  <td className="px-3 py-2 font-medium text-slate-800">{t.name}</td>
                  <td className="px-2 py-2 text-right">
                    <input
                      type="number"
                      min={0}
                      value={t.count}
                      onChange={(e) =>
                        setFixedTemplates((prev) =>
                          prev.map((x) =>
                            x.key === t.key ? { ...x, count: Number(e.target.value) || 0 } : x
                          )
                        )
                      }
                      className="tabular-nums w-14 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-right"
                    />
                  </td>
                  <td className="px-2 py-2 text-right">
                    <input
                      type="number"
                      min={0}
                      value={t.rate}
                      onChange={(e) =>
                        setFixedTemplates((prev) =>
                          prev.map((x) =>
                            x.key === t.key ? { ...x, rate: Number(e.target.value) || 0 } : x
                          )
                        )
                      }
                      className="tabular-nums w-20 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-right"
                    />
                  </td>
                  <td className="tabular-nums px-2 py-2 text-right font-semibold text-slate-900">
                    {formatINR(t.count * t.rate)}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={t.includeInWeekly}
                      onChange={(e) =>
                        setFixedTemplates((prev) =>
                          prev.map((x) =>
                            x.key === t.key ? { ...x, includeInWeekly: e.target.checked } : x
                          )
                        )
                      }
                      className="h-4 w-4 accent-emerald-600"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Daily + Weekly Fixed */}
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Daily Fixed (Rate × 7 days)
                </h3>
                <p className="text-[11px] text-slate-500">Staff wages &amp; daily fixed costs</p>
              </div>
              <span className="tabular-nums text-sm font-bold text-slate-900">
                {formatINR(dailyTotal)}/day
              </span>
            </div>
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-100">
                {dailyTemplates.map((t) => (
                  <tr key={t.key}>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{t.name}</td>
                    <td className="px-2 py-2 text-right">
                      <input
                        type="number"
                        min={0}
                        value={t.rate}
                        onChange={(e) =>
                          setFixedTemplates((prev) =>
                            prev.map((x) =>
                              x.key === t.key ? { ...x, rate: Number(e.target.value) || 0 } : x
                            )
                          )
                        }
                        className="tabular-nums w-24 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-right"
                      />
                    </td>
                    <td className="tabular-nums px-4 py-2.5 text-right text-slate-500">
                      {formatINR(t.rate * 7)} / wk
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Weekly Fixed Defaults
              </h3>
            </div>
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-100">
                {weeklyTemplates.map((t) => (
                  <tr key={t.key}>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{t.name}</td>
                    <td className="px-4 py-2 text-right">
                      <input
                        type="number"
                        min={0}
                        value={t.rate}
                        onChange={(e) =>
                          setFixedTemplates((prev) =>
                            prev.map((x) =>
                              x.key === t.key ? { ...x, rate: Number(e.target.value) || 0 } : x
                            )
                          )
                        }
                        className="tabular-nums w-24 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-right"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Variable Categories */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="text-sm font-semibold text-slate-900">Variable Expense Categories</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <span
              key={cat.key}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              {cat.name}
              <button
                type="button"
                onClick={() =>
                  setCategories((prev) => prev.filter((c) => c.key !== cat.key))
                }
                className="text-slate-400 hover:text-rose-600"
                title="Remove category"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <input
            type="text"
            placeholder="Add category (e.g. OIL, PACKAGING)"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            className="w-full max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            onClick={addCategory}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>
      </div>

      {/* Database & Backups */}
      <div
        id="database"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                mode === "mongodb"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700"
              )}
            >
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Storage Mode:{" "}
                <span className={mode === "mongodb" ? "text-emerald-700" : "text-amber-700"}>
                  {mode === "mongodb" ? "MongoDB Atlas Connected" : "Local Preview Mode"}
                </span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {mode === "mongodb"
                  ? "All changes are persisted directly to your MongoDB Atlas cluster."
                  : "Data is currently saved locally in .data/local-store.json. Add MONGODB_URI to .env.local and restart the server to switch to MongoDB Atlas (your DEC 20 - 26 sheet will auto-seed on first connect)."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/export?format=csv"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> CSV Report
            </a>
            <a
              href="/api/export?format=json"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <FileJson className="h-3.5 w-3.5" /> JSON Backup
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
