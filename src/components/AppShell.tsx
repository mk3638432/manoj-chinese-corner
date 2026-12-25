"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  Database,
  Landmark,
  LayoutDashboard,
  LogOut,
  Settings,
  ShoppingBasket,
} from "lucide-react";
import { clearAuthHint } from "./AuthGate";
import type { StorageMode } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AppShellProps {
  mode: StorageMode;
  businessName: string;
  userEmail?: string;
  pendingCount?: number;
  children: React.ReactNode;
}

const navItems = [
  { href: "/", label: "Balance Sheet", shortLabel: "Sheet", icon: LayoutDashboard },
  { href: "/supplies", label: "Maligai & Essence", shortLabel: "Supplies", icon: ShoppingBasket },
  { href: "/investments", label: "Investments", shortLabel: "Invest", icon: Landmark },
  { href: "/reports", label: "Weekly Reports", shortLabel: "Reports", icon: BarChart3 },
  { href: "/settings", label: "Menu & Settings", shortLabel: "Settings", icon: Settings },
];

export function AppShell({
  mode,
  businessName,
  userEmail,
  pendingCount = 0,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const queryClient = useQueryClient();

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f8]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.jpg"
              alt="Manoj Chinese Corner"
              className="h-10 w-10 shrink-0 rounded-xl object-cover shadow-sm ring-1 ring-red-200/80"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight text-slate-900 sm:text-base">
                {businessName}
              </p>
              <p className="hidden text-xs text-slate-500 sm:block">
                Weekly Expense &amp; Revenue Ledger
              </p>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  className={cn(
                    "relative flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-emerald-50 text-emerald-700"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                  {item.href === "/settings" && pendingCount > 0 && (
                    <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold leading-none text-slate-900">
                      {pendingCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Storage status badge + Sign out */}
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/settings#database"
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                mode === "mongodb"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
              )}
              title={
                mode === "mongodb"
                  ? "Connected to MongoDB Atlas"
                  : "Using local preview file until MONGODB_URI is set in .env.local"
              }
            >
              <Database className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">
                {mode === "mongodb" ? "MongoDB Connected" : "Local Preview"}
              </span>
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  mode === "mongodb" ? "bg-emerald-500" : "bg-amber-500"
                )}
              />
            </Link>
            {userEmail && (
              <button
                type="button"
                onClick={async () => {
                  clearAuthHint();
                  queryClient.clear();
                  await signOut({ callbackUrl: "/" });
                }}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                title={`Signed in as ${userEmail} — Click to sign out`}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-6 sm:px-6 md:pb-10 lg:px-8">
        {children}
      </main>

      {/* Branded Footer */}
      <footer className="hidden border-t border-slate-200/70 bg-white/70 md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt="Manoj Chinese Corner"
              className="h-7 w-7 rounded-lg object-cover ring-1 ring-red-200/70"
            />
            <span className="text-xs font-semibold text-slate-700">{businessName}</span>
          </div>
          <span className="text-xs text-slate-400">
            Weekly Expense &amp; Revenue Management System · IST (Asia/Kolkata)
          </span>
        </div>
      </footer>

      {/* Mobile Bottom Nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden">
        <div className="grid grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors",
                  active ? "text-emerald-700" : "text-slate-500"
                )}
              >
                <Icon className="h-5 w-5" />
                {item.shortLabel}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
