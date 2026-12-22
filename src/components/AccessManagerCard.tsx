"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  Check,
  Crown,
  Loader2,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import type { AccessRole, AccessStatus, AccessUser } from "@/lib/access-models";
import { cn, formatTinyDate } from "@/lib/utils";
import { AUTH_STATUS_KEY } from "./AuthGate";

async function fetchAccessUsers(): Promise<AccessUser[]> {
  const res = await fetch("/api/access", { cache: "no-store" });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to load access list.");
  return data.users as AccessUser[];
}

export function AccessManagerCard() {
  const queryClient = useQueryClient();
  const { data: users = [], isLoading } = useQuery({
    queryKey: ["access-users"],
    queryFn: fetchAccessUsers,
    staleTime: 30_000,
  });

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AccessRole>("staff");
  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function syncUsers(next: AccessUser[]) {
    queryClient.setQueryData(["access-users"], next);
    queryClient.invalidateQueries({ queryKey: AUTH_STATUS_KEY });
    queryClient.invalidateQueries({ queryKey: ["ledger"] });
  }

  async function updateUser(
    targetEmail: string,
    status: AccessStatus,
    nextRole?: AccessRole
  ) {
    setBusyEmail(targetEmail);
    setError(null);
    try {
      const res = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, status, role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Update failed.");
        return;
      }
      syncUsers(data.users);
    } finally {
      setBusyEmail(null);
    }
  }

  async function removeUser(targetEmail: string) {
    setBusyEmail(targetEmail);
    setError(null);
    try {
      const res = await fetch(
        `/api/access?email=${encodeURIComponent(targetEmail)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to remove user.");
        return;
      }
      syncUsers(data.users);
    } finally {
      setBusyEmail(null);
    }
  }

  async function handlePreApprove(e: React.FormEvent) {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    setAdding(true);
    setError(null);
    try {
      await updateUser(clean, "approved", role);
      setEmail("");
    } finally {
      setAdding(false);
    }
  }

  const pendingCount = users.filter((u) => u.status === "pending").length;

  return (
    <div
      id="access"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider">
              Access &amp; Approvals (Owner Only)
            </h2>
            <p className="text-[11px] text-slate-300">
              Approve or block Google accounts trying to open this dashboard
            </p>
          </div>
        </div>
        {pendingCount > 0 && (
          <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-900">
            {pendingCount} pending
          </span>
        )}
      </div>

      <div className="space-y-4 p-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Pre-approve email form */}
        <form onSubmit={handlePreApprove} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="email"
            required
            placeholder="Pre-approve Gmail (e.g. partner@gmail.com)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as AccessRole)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none"
          >
            <option value="staff">Staff</option>
            <option value="owner">Owner</option>
          </select>
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {adding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UserPlus className="h-3.5 w-3.5" />
            )}
            Pre-Approve
          </button>
        </form>

        {/* User list */}
        {isLoading ? (
          <div className="py-6 text-center text-xs text-slate-400">
            Loading access requests...
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {users.map((u) => {
              const isOwnerAccount = u.email === "mk3638432@gmail.com";
              const busy = busyEmail === u.email;
              return (
                <div
                  key={u.email}
                  className={cn(
                    "flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
                    u.status === "pending" && "bg-amber-50/60"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {u.image ? (
                      <img
                        src={u.image}
                        alt=""
                        className="h-8 w-8 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold uppercase text-slate-700">
                        {u.email[0]}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-slate-900">
                          {u.name || u.email}
                        </span>
                        {isOwnerAccount && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            <Crown className="h-2.5 w-2.5" /> Owner
                          </span>
                        )}
                        {!isOwnerAccount && (
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                              u.status === "approved" &&
                                "bg-emerald-50 text-emerald-700",
                              u.status === "pending" && "bg-amber-100 text-amber-800",
                              u.status === "blocked" && "bg-rose-100 text-rose-700"
                            )}
                          >
                            {u.status}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-slate-500">
                        {u.email} · requested {formatTinyDate(u.requestedAt.slice(0, 10))}
                      </p>
                    </div>
                  </div>

                  {!isOwnerAccount && (
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {u.status !== "approved" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => updateUser(u.email, "approved", u.role)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                      )}
                      {u.status !== "blocked" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => updateUser(u.email, "blocked", u.role)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <Ban className="h-3.5 w-3.5" /> Block
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => removeUser(u.email)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-rose-600 disabled:opacity-50"
                        title="Remove user"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
