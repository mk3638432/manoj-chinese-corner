"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { signIn, signOut } from "next-auth/react";
import {
  Clock,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { AccessRole, AccessStatus } from "@/lib/access-models";

export interface AuthStatusPayload {
  configured: boolean;
  signedIn: boolean;
  ownerEmail?: string;
  user?: {
    email: string;
    name?: string;
    image?: string;
    status: AccessStatus;
    role: AccessRole;
    requestedAt?: string;
  };
  pendingCount?: number;
}

export const AUTH_STATUS_KEY = ["auth-status"] as const;
const AUTH_HINT_STORAGE_KEY = "mcc_auth_hint_v1";
const TEN_DAYS_MS = 10 * 24 * 60 * 60 * 1000;

interface AuthHint {
  email: string;
  role: AccessRole;
  expiresAt: number;
}

function readAuthHint(): AuthHint | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_HINT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthHint;
    if (!parsed.email || !parsed.expiresAt || Date.now() > parsed.expiresAt) {
      window.localStorage.removeItem(AUTH_HINT_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearAuthHint() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AUTH_HINT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function writeAuthHint(email: string, role: AccessRole) {
  if (typeof window === "undefined") return;
  try {
    const hint: AuthHint = {
      email,
      role,
      expiresAt: Date.now() + TEN_DAYS_MS,
    };
    window.localStorage.setItem(AUTH_HINT_STORAGE_KEY, JSON.stringify(hint));
  } catch {
    // ignore storage errors
  }
}

async function fetchAuthStatus(): Promise<AuthStatusPayload> {
  const res = await fetch("/api/auth-status", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to verify login status.");
  return res.json();
}

export function useAuthStatus() {
  return useQuery({
    queryKey: AUTH_STATUS_KEY,
    queryFn: fetchAuthStatus,
    staleTime: 10 * 60 * 1000, // Keep verified status fresh for 10 min in memory
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

function BrandCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f6f8] p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <img
          src="/logo.jpg"
          alt="Manoj Chinese Corner"
          className="mx-auto h-20 w-20 rounded-2xl object-cover shadow-md ring-1 ring-red-200/80"
        />
        <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900">
          Manoj Chinese Corner
        </h1>
        <p className="mt-1 text-xs font-medium text-slate-500">
          Weekly Expense &amp; Revenue Management System
        </p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { data, isLoading, isFetching, refetch } = useAuthStatus();
  const [hasValidHint, setHasValidHint] = useState(false);

  // Read cached approval hint before first paint (hydration-safe, zero "Checking access..." flash)
  useLayoutEffect(() => {
    setHasValidHint(Boolean(readAuthHint()));
  }, []);

  // Keep local fast-pass hint synced with live server verification
  // (Never used for API security — every API route verifies JWT + MongoDB on the server)
  useEffect(() => {
    if (!data) return;
    if (data.configured && data.signedIn && data.user?.status === "approved") {
      writeAuthHint(data.user.email, data.user.role);
      setHasValidHint(true);
    } else {
      clearAuthHint();
      setHasValidHint(false);
    }
  }, [data]);

  // If this browser was verified as approved within the last 10 days, go straight to the
  // dashboard without blocking on a "Checking access..." screen while server verifies in background.
  if (isLoading && hasValidHint) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <BrandCard>
        <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-500">
          <RefreshCw className="h-4 w-4 animate-spin text-emerald-600" />
          Loading...
        </div>
      </BrandCard>
    );
  }

  if (!data?.configured) {
    return (
      <BrandCard>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left text-xs text-amber-900">
          <p className="flex items-center gap-1.5 font-bold">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            Google Sign-In setup needed
          </p>
          <p className="mt-1.5 leading-relaxed">
            For security, this dashboard is locked until these environment variables are
            added to <code>.env.local</code> and Vercel:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4 font-mono text-[11px]">
            <li>GOOGLE_CLIENT_ID</li>
            <li>GOOGLE_CLIENT_SECRET</li>
            <li>AUTH_SECRET</li>
            <li>OWNER_EMAIL (default: {data?.ownerEmail ?? "mk3638432@gmail.com"})</li>
          </ul>
        </div>
      </BrandCard>
    );
  }

  if (!data.signedIn || !data.user) {
    return (
      <BrandCard>
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            This business dashboard is private. Sign in with your Google account to
            continue or request access from the owner.
          </p>
          <button
            type="button"
            onClick={() => signIn("google", { callbackUrl: "/" }, { prompt: "select_account" })}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-50"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Sign in with Google
          </button>
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Protected by owner approval
          </p>
        </div>
      </BrandCard>
    );
  }

  if (data.user.status === "pending") {
    return (
      <BrandCard>
        <div className="space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Waiting for Owner Approval
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Your access request for{" "}
              <strong className="text-slate-900">{data.user.email}</strong> has been
              recorded. Once the owner approves your email in Settings, you can open the
              dashboard.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={isFetching}
              onClick={async () => {
                await refetch();
                queryClient.invalidateQueries({ queryKey: ["ledger"] });
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
              Check Approval Status
            </button>
            <button
              type="button"
              onClick={async () => {
                clearAuthHint();
                queryClient.clear();
                await signOut({ callbackUrl: "/" });
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out / Use different account
            </button>
          </div>
        </div>
      </BrandCard>
    );
  }

  if (data.user.status === "blocked") {
    return (
      <BrandCard>
        <div className="space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Access Denied</h2>
            <p className="mt-1.5 text-xs text-slate-600">
              <strong className="text-slate-900">{data.user.email}</strong> does not have
              permission to view this site. Contact the owner if this is a mistake.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                clearAuthHint();
                queryClient.clear();
                signIn("google", { callbackUrl: "/" }, { prompt: "select_account" });
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Try a Different Google Account
            </button>
            <button
              type="button"
              onClick={async () => {
                clearAuthHint();
                queryClient.clear();
                await signOut({ callbackUrl: "/" });
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </BrandCard>
    );
  }

  return <>{children}</>;
}
