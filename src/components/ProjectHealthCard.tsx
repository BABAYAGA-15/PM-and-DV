"use client";

import { ShieldCheck, ShieldAlert, AlertTriangle, Activity, Flame } from "lucide-react";

interface ProjectHealthCardProps {
  completedPoints: number;
  totalPoints: number;
  blockedCount: number;
  urgentBugsCount: number;
}

export function ProjectHealthCard({
  completedPoints,
  totalPoints,
  blockedCount,
  urgentBugsCount,
}: ProjectHealthCardProps) {
  // SEPM Formula:
  // Base from completion percentage (0 - 100), with baseline progress credit
  const completionRatio = totalPoints > 0 ? (completedPoints / totalPoints) : 0;
  // Starting operational health index: 100
  let score = 100;

  // Penalties:
  // -15 pts per blocked task
  score -= blockedCount * 15;
  // -10 pts per urgent bug
  score -= urgentBugsCount * 10;

  // Clamped strictly between 0% and 100%
  score = Math.max(0, Math.min(100, Math.round(score)));

  let statusBadge: "HEALTHY" | "AT RISK" | "CRITICAL" = "HEALTHY";
  let statusColor = "text-emerald-400";
  let badgeStyle = "bg-emerald-500/10 border-emerald-500/30 text-emerald-400";
  let barColor = "bg-emerald-500";
  let Icon = ShieldCheck;

  if (score < 60) {
    statusBadge = "CRITICAL";
    statusColor = "text-rose-400";
    badgeStyle = "bg-rose-500/10 border-rose-500/30 text-rose-400";
    barColor = "bg-rose-500";
    Icon = ShieldAlert;
  } else if (score < 80) {
    statusBadge = "AT RISK";
    statusColor = "text-amber-400";
    badgeStyle = "bg-amber-500/10 border-amber-500/30 text-amber-400";
    barColor = "bg-amber-500";
    Icon = AlertTriangle;
  }

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-400" />
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Project Health Score
            </span>
          </div>
          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badgeStyle}`}>
            {statusBadge}
          </span>
        </div>

        <div className="flex items-baseline gap-2 mb-2">
          <span className={`text-4xl font-extrabold tracking-tight ${statusColor}`}>
            {score}%
          </span>
          <span className="text-slate-500 text-sm font-medium">overall index</span>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mb-4">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${score}%` }}
          />
        </div>
      </div>

      {/* SEPM Breakdown Factors */}
      <div className="grid grid-cols-2 gap-2 text-[11px] pt-3 border-t border-slate-800/80">
        <div className="flex items-center gap-1.5 text-slate-400">
          <span className={blockedCount > 0 ? "text-rose-400 font-semibold" : "text-emerald-400"}>
            ● {blockedCount} Blocked (-{blockedCount * 15} pts)
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-slate-400">
          <span className={urgentBugsCount > 0 ? "text-amber-400 font-semibold" : "text-emerald-400"}>
            ● {urgentBugsCount} Urgent Bugs (-{urgentBugsCount * 10} pts)
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-slate-400">
          <span>● {Math.round(completionRatio * 100)}% Velocity Done</span>
        </div>
        <div className="flex items-center gap-1.5 text-slate-400">
          <span className="text-indigo-400 font-medium">● SEPM Live Audit</span>
        </div>
      </div>
    </div>
  );
}
