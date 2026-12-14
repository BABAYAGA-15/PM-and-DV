"use client";

import { useState } from "react";
import {
  X,
  Printer,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  ShieldAlert,
  BarChart3,
  Calendar,
  Layers,
  Sparkles,
  TrendingUp,
} from "lucide-react";

interface Task {
  id: string;
  code: string;
  title: string;
  description: string | null;
  type?: "FEATURE" | "BUG" | "TECH_DEBT";
  status: "BACKLOG" | "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
  priority: string;
  storyPoints: number;
  isBlocked: boolean;
  assignee: string | null;
  sprintId?: string | null;
}

interface Sprint {
  id: string;
  name: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
}

interface SprintReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  sprints: Sprint[];
  tasks: Task[];
}

const SPRINT_GOALS: Record<string, string> = {
  "Sprint 3": "Deploy OpenTelemetry distributed tracing across services, optimize query indexing, and decrease cross-region latency below 200ms.",
  "Sprint 2": "Deliver distributed token bucket rate limiting with Redis sliding windows and eliminate websocket connection leaks.",
  "Sprint 1": "Establish foundational microservices API routing, JWT auth validation middleware, and high-availability database pooling.",
};

export function SprintReportModal({
  isOpen,
  onClose,
  sprints,
  tasks,
}: SprintReportModalProps) {
  // Default to active sprint or first sprint
  const activeSprint = sprints.find((s) => s.status === "ACTIVE") || sprints[0];
  const [selectedSprintId, setSelectedSprintId] = useState<string>(activeSprint?.id || "");

  if (!isOpen) return null;

  const currentSprint = sprints.find((s) => s.id === (selectedSprintId || activeSprint?.id)) || activeSprint;
  const sprintTasks = tasks.filter((t) => t.sprintId === currentSprint?.id);

  // SEPM Quantitative Calculations
  const plannedPoints = sprintTasks.reduce((sum, t) => sum + t.storyPoints, 0);
  const completedPoints = sprintTasks
    .filter((t) => t.status === "DONE")
    .reduce((sum, t) => sum + t.storyPoints, 0);
  const velocityPercentage = plannedPoints > 0 ? Math.round((completedPoints / plannedPoints) * 100) : 0;

  const featureCount = sprintTasks.filter((t) => t.type === "FEATURE").length;
  const bugCount = sprintTasks.filter((t) => t.type === "BUG").length;
  const techDebtCount = sprintTasks.filter((t) => t.type === "TECH_DEBT").length;

  const bugToFeatureRatio =
    featureCount > 0 ? `${bugCount} : ${featureCount} (${Math.round((bugCount / (featureCount + bugCount)) * 100)}%)` : `${bugCount} bugs`;

  const blockedTasks = sprintTasks.filter((t) => t.isBlocked);

  // Determine sprint goal from name match
  const goalKey = Object.keys(SPRINT_GOALS).find((k) => currentSprint?.name.includes(k));
  const sprintGoal = goalKey ? SPRINT_GOALS[goalKey] : "Deliver planned sprint commitments and ensure zero critical regression defects.";

  function handlePrint() {
    window.print();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="w-full max-w-4xl rounded-2xl bg-[#111114]/95 border border-zinc-800/90 shadow-2xl p-6 sm:p-8 text-zinc-100 relative max-h-[92vh] overflow-y-auto space-y-6 animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Actions: Sprint Tabs, Print & Close */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-800/80 print:hidden">
          {/* Sprint Selector */}
          <div className="flex items-center gap-2 overflow-x-auto">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mr-1">
              Select Sprint:
            </span>
            {sprints.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSprintId(s.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  (currentSprint?.id === s.id)
                    ? "bg-indigo-600 text-white shadow-[0_0_16px_rgba(99,102,241,0.25)]"
                    : "bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800"
                }`}
              >
                {s.name.split(" - ")[0]} ({s.status})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-semibold border border-zinc-800 hover:border-zinc-700 transition-colors shadow-sm cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Export PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              type="button"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Report Header */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-indigo-400 text-xs font-mono font-semibold uppercase tracking-wider">
              <FileSpreadsheet className="w-4 h-4" />
              <span>SEPM Executive Sprint Summary Report</span>
            </div>
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                currentSprint?.status === "ACTIVE"
                  ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                  : "bg-indigo-500/10 text-indigo-300 border-indigo-500/25"
              }`}
            >
              {currentSprint?.status}
            </span>
          </div>

          <h1 className="text-2xl font-bold text-white tracking-tight">
            {currentSprint?.name}
          </h1>

          <div className="flex items-center gap-4 text-xs text-zinc-400">
            <span>Project: <strong className="text-white">CloudScale API (CS)</strong></span>
            <span className="text-zinc-700">•</span>
            <span>Generated: <strong className="text-zinc-300">{new Date().toLocaleDateString()}</strong></span>
            <span className="text-zinc-700">•</span>
            <span>Cycle Cadence: <strong className="text-zinc-300">2-Week Agile Iteration</strong></span>
          </div>
        </div>

        {/* Sprint Goal Box */}
        <div className="bg-zinc-950/70 p-4 rounded-xl border border-indigo-500/25 text-xs space-y-1">
          <div className="flex items-center gap-1.5 text-indigo-400 font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Sprint Goal & Strategic Objectives</span>
          </div>
          <p className="text-zinc-200 leading-relaxed text-sm font-medium">
            &ldquo;{sprintGoal}&rdquo;
          </p>
        </div>

        {/* SEPM Quantitative Metrics Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Planned vs Completed */}
          <div className="bg-zinc-950/60 p-4 rounded-xl border border-zinc-800/80">
            <span className="text-zinc-400 text-xs block mb-1">Committed vs. Done</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-emerald-400">{completedPoints}</span>
              <span className="text-zinc-500 text-sm font-mono tabular-nums">/ {plannedPoints} pts</span>
            </div>
            <span className="text-[11px] text-zinc-500 block mt-1">
              {sprintTasks.length} total tasks
            </span>
          </div>

          {/* Velocity % */}
          <div className="bg-zinc-950/60 p-4 rounded-xl border border-zinc-800/80">
            <span className="text-zinc-400 text-xs block mb-1">Velocity Delivery %</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-indigo-400">{velocityPercentage}%</span>
            </div>
            <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden mt-2">
              <div
                className="bg-indigo-500 h-full rounded-full transition-all"
                style={{ width: `${velocityPercentage}%` }}
              />
            </div>
          </div>

          {/* Bug to Feature Ratio */}
          <div className="bg-zinc-950/60 p-4 rounded-xl border border-zinc-800/80">
            <span className="text-zinc-400 text-xs block mb-1">Bug-to-Feature Ratio</span>
            <span className="text-base font-bold font-mono tabular-nums text-amber-300 block truncate">
              {bugToFeatureRatio}
            </span>
            <span className="text-[11px] text-zinc-500 block mt-1">
              {featureCount} feats, {bugCount} bugs, {techDebtCount} debt
            </span>
          </div>

          {/* Blocked Items */}
          <div className="bg-zinc-950/60 p-4 rounded-xl border border-zinc-800/80">
            <span className="text-zinc-400 text-xs block mb-1">Blocked Impediments</span>
            <div className="flex items-baseline gap-1.5">
              <span className={`text-2xl font-bold font-mono tabular-nums ${blockedTasks.length > 0 ? "text-rose-400" : "text-emerald-400"}`}>
                {blockedTasks.length}
              </span>
              <span className="text-zinc-500 text-xs">items</span>
            </div>
            <span className="text-[11px] text-zinc-500 block mt-1">
              {blockedTasks.length > 0 ? "Triage required" : "Zero blockers"}
            </span>
          </div>
        </div>

        {/* Blocked Items Alert Banner (if any) */}
        {blockedTasks.length > 0 && (
          <div className="bg-rose-500/10 border border-rose-500/25 p-4 rounded-xl text-xs space-y-2">
            <div className="flex items-center gap-2 text-rose-300 font-bold">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>Active Sprint Impediment Breakdown</span>
            </div>
            <div className="space-y-1.5 pl-6">
              {blockedTasks.map((bt) => (
                <div key={bt.id} className="flex items-center justify-between text-zinc-300">
                  <span>
                    <strong className="text-white font-mono">{bt.code}</strong>: {bt.title} ({bt.storyPoints} pts)
                  </span>
                  <span className="text-rose-400 font-medium">Assignee: {bt.assignee || "Unassigned"}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sprint Task Breakdown Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Sprint Task Inventory ({sprintTasks.length} items)
            </h3>
            <span className="text-xs text-zinc-400 font-mono tabular-nums">{plannedPoints} total story points</span>
          </div>

          <div className="overflow-x-auto border border-zinc-800/80 rounded-xl">
            <table className="w-full text-left text-xs text-zinc-300">
              <thead className="bg-zinc-950 text-zinc-400 uppercase font-semibold border-b border-zinc-800">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Points</th>
                  <th className="px-4 py-3">Assignee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 bg-zinc-900/20">
                {sprintTasks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-zinc-500">
                      No tasks assigned to this sprint.
                    </td>
                  </tr>
                ) : (
                  sprintTasks.map((t) => (
                    <tr key={t.id} className="hover:bg-zinc-800/40 transition-colors">
                      <td className="px-4 py-3 font-mono text-indigo-400 font-bold whitespace-nowrap">
                        {t.code}
                      </td>
                      <td className="px-4 py-3 text-white font-medium">
                        <div className="flex items-center gap-1.5">
                          {t.title}
                          {t.isBlocked && (
                            <span className="text-[10px] text-rose-300 bg-rose-500/15 px-1.5 py-0.5 rounded-full border border-rose-500/25">
                              Blocked
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800">
                          {t.type}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                            t.status === "DONE"
                              ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                              : t.status === "IN_PROGRESS"
                              ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/25"
                              : t.status === "IN_REVIEW"
                              ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                              : "bg-zinc-900 text-zinc-300 border-zinc-800"
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-zinc-200 whitespace-nowrap">
                        {t.storyPoints} pts
                      </td>
                      <td className="px-4 py-3 text-zinc-400 whitespace-nowrap">
                        {t.assignee || "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* SEPM Executive Assessment & Retrospective */}
        <div className="bg-zinc-950/70 p-4 rounded-xl border border-zinc-800/80 text-xs space-y-2">
          <div className="flex items-center gap-2 text-indigo-400 font-bold uppercase tracking-wider">
            <TrendingUp className="w-4 h-4" />
            <span>SEPM Retrospective & Delivery Takeaways</span>
          </div>
          <p className="text-zinc-300 leading-relaxed">
            {currentSprint?.status === "COMPLETED"
              ? "All committed story points successfully verified and deployed with zero production-blocking defects. Velocity predictability index remains within the 90%+ confidence threshold."
              : "Sprint 3 is actively progressing along the burndown trajectory with key architectural features under review. Cross-team dependency on database index sync requires resolution to unblock CS-109."}
          </p>
        </div>
      </div>
    </div>
  );
}
