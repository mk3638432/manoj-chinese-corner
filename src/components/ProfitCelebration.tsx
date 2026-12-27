"use client";

import { useEffect, useState } from "react";
import confetti from "canvas-confetti";
import { PartyPopper, Sparkles, X } from "lucide-react";
import { formatINR } from "@/lib/utils";

interface ProfitCelebrationProps {
  active: boolean;
  weekLabel: string;
  profitAmount: number;
  onDismiss: () => void;
}

const DURATION_MS = 30_000; // Full 30-second celebration

export function ProfitCelebration({
  active,
  weekLabel,
  profitAmount,
  onDismiss,
}: ProfitCelebrationProps) {
  const [remainingSec, setRemainingSec] = useState(30);

  useEffect(() => {
    if (!active) return;

    const endAt = Date.now() + DURATION_MS;
    setRemainingSec(30);

    const colors = ["#10b981", "#34d399", "#fbbf24", "#f59e0b", "#38bdf8", "#f43f5e"];

    // Big opening burst from both sides
    confetti({
      particleCount: 90,
      spread: 80,
      origin: { x: 0.2, y: 0.6 },
      colors,
      zIndex: 100,
    });
    confetti({
      particleCount: 90,
      spread: 80,
      origin: { x: 0.8, y: 0.6 },
      colors,
      zIndex: 100,
    });

    // Gentle celebratory bursts every 1.6s for 30 seconds
    const burstTimer = window.setInterval(() => {
      if (Date.now() >= endAt) {
        window.clearInterval(burstTimer);
        return;
      }
      confetti({
        particleCount: 22,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.65 },
        colors,
        zIndex: 100,
      });
      confetti({
        particleCount: 22,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.65 },
        colors,
        zIndex: 100,
      });
    }, 1600);

    const tickTimer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setRemainingSec(left);
      if (left <= 0) {
        window.clearInterval(tickTimer);
        onDismiss();
      }
    }, 250);

    return () => {
      window.clearInterval(burstTimer);
      window.clearInterval(tickTimer);
      confetti.reset();
    };
  }, [active, onDismiss]);

  if (!active) return null;

  const progressPct = (remainingSec / 30) * 100;

  return (
    <>
      {/* Bright sunlit radial glow overlay for 30 seconds */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40 animate-pulse"
        style={{
          background:
            "radial-gradient(circle at 50% 0%, rgba(16,185,129,0.22), rgba(251,191,36,0.14) 40%, transparent 72%)",
          animationDuration: "2.4s",
        }}
      />

      {/* Crisp Celebratory Banner */}
      <div className="relative z-50 overflow-hidden rounded-2xl border border-amber-300 bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-500 p-4 text-white shadow-lg shadow-emerald-500/25">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/25 backdrop-blur-xs">
              <PartyPopper className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-sm font-bold sm:text-base">
                <Sparkles className="h-4 w-4 text-amber-200" />
                We&apos;re in PROFIT for {weekLabel}!
              </p>
              <p className="text-xs text-white/90">
                Awesome work Manoj Chinese Corner — net profit{" "}
                <strong className="tabular-nums">{formatINR(profitAmount)}</strong> so
                far this week!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="tabular-nums rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold">
              {remainingSec}s
            </span>
            <button
              type="button"
              onClick={onDismiss}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/20 text-white hover:bg-white/30"
              aria-label="Stop celebration"
              title="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Smooth 30s countdown bar */}
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/25">
          <div
            className="h-full bg-white transition-all duration-300 ease-linear"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </>
  );
}
