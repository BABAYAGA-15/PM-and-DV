"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import {
  Users,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  KeyRound,
  RotateCcw,
  Loader2,
} from "lucide-react";
import { useRole } from "@/context/RoleContext";

interface Task {
  id: string;
  code: string;
  title: string;
  type?: string;
  status: string;
  storyPoints: number;
  assignee: string | null;
  isBlocked: boolean;
}

interface TeamWorkloadCardProps {
  tasks: Task[];
  onOpenTeamAccess?: () => void;
}

interface MemberWorkload {
  name: string;
  avatar: string;
  totalPoints: number;
  completedPoints: number;
  inProgressPoints: number;
  todoPoints: number;
  blockedCount: number;
  taskCount: number;
  status: "OPTIMAL" | "OVERLOADED" | "AVAILABLE";
}

interface DeveloperAccountSummary {
  id: string;
  username: string;
  hasRecoveryHint: boolean;
  updatedAt: string;
}

export function TeamWorkloadCard({ tasks, onOpenTeamAccess }: TeamWorkloadCardProps) {
  const { isManager, resetDeveloperPasswordAdmin } = useRole();
  const [accountsData, setAccountsData] = useState<Record<string, DeveloperAccountSummary>>({});
  const [resettingUser, setResettingUser] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const fetchAccounts = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/developer");
      if (res.ok) {
        const list: DeveloperAccountSummary[] = await res.json();
        const map: Record<string, DeveloperAccountSummary> = {};
        list.forEach((acc) => {
          map[acc.username.trim().toLowerCase()] = acc;
        });
        setAccountsData(map);
      }
    } catch (e) {
      console.error("Error fetching developer accounts in TeamWorkloadCard:", e);
    }
  }, []);

  useEffect(() => {
    if (isManager) {
      fetchAccounts();
    }
  }, [isManager, fetchAccounts]);

  const handleReset = async (name: string) => {
    setResettingUser(name);
    setActionNotice(null);
    try {
      const res = await resetDeveloperPasswordAdmin(name);
      if (res.success) {
        setActionNotice(res.message || `Password for ${name} reset to ${res.defaultPassword}`);
        await fetchAccounts();
        setTimeout(() => setActionNotice(null), 4000);
      }
    } catch (err) {
      console.error("Reset failed:", err);
    } finally {
      setResettingUser(null);
    }
  };

  const teamMembers: MemberWorkload[] = useMemo(() => {
    // Dynamically extract unique assignees from all tasks in SQLite
    const dynamicAssignees = Array.from(
      new Set(
        tasks
          .map((t) => t.assignee?.trim())
          .filter((name): name is string => Boolean(name && name.length > 0))
      )
    );

    // Initial default fallback roster
    const defaultRoster = ["Marcus Vance", "Sarah Chen", "Elena Rostova", "Alex Rivera"];
    const allAssignees = Array.from(new Set([...dynamicAssignees, ...defaultRoster]));

    return allAssignees
      .map((name) => {
        const memberTasks = tasks.filter((t) => t.assignee === name);
        const totalPoints = memberTasks.reduce((sum, t) => sum + t.storyPoints, 0);
        const completedPoints = memberTasks
          .filter((t) => t.status === "DONE")
          .reduce((sum, t) => sum + t.storyPoints, 0);
        const inProgressPoints = memberTasks
          .filter((t) => t.status === "IN_PROGRESS" || t.status === "IN_REVIEW")
          .reduce((sum, t) => sum + t.storyPoints, 0);
        const todoPoints = memberTasks
          .filter((t) => t.status === "TODO" || t.status === "BACKLOG")
          .reduce((sum, t) => sum + t.storyPoints, 0);
        const blockedCount = memberTasks.filter((t) => t.isBlocked).length;

        let status: "OPTIMAL" | "OVERLOADED" | "AVAILABLE" = "OPTIMAL";
        if (totalPoints > 16) {
          status = "OVERLOADED";
        } else if (totalPoints < 8) {
          status = "AVAILABLE";
        }

        return {
          name,
          avatar: name[0] ? name[0].toUpperCase() : "?",
          totalPoints,
          completedPoints,
          inProgressPoints,
          todoPoints,
          blockedCount,
          taskCount: memberTasks.length,
          status,
        };
      })
      .sort((a, b) => b.totalPoints - a.totalPoints);
  }, [tasks]);

  return (
    <div className="bg-[#111114]/90 backdrop-blur-md border border-zinc-800/80 rounded-xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-800/80">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-indigo-400" />
          <div>
            <h2 className="text-base font-bold text-white tracking-tight">
              Team Workload & Resource Allocation
            </h2>
            <p className="text-xs text-zinc-400">
              SEPM capacity management: balance story points and identify overloaded vs. available engineers.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5 text-zinc-400">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Completed
          </span>
          <span className="flex items-center gap-1.5 text-zinc-400">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> In Progress
          </span>
          <span className="flex items-center gap-1.5 text-zinc-400">
            <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" /> Backlog / To Do
          </span>
        </div>
      </div>

      {/* Global Reset Notification Toast */}
      {actionNotice && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-xl text-emerald-300 text-xs flex items-center justify-between gap-2 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{actionNotice}</span>
          </div>
          <button
            onClick={() => setActionNotice(null)}
            className="text-emerald-400 hover:text-emerald-200 font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Team Members Allocation List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {teamMembers.map((member) => {
          const completedPct = member.totalPoints > 0 ? (member.completedPoints / member.totalPoints) * 100 : 0;
          const inProgressPct = member.totalPoints > 0 ? (member.inProgressPoints / member.totalPoints) * 100 : 0;
          const todoPct = member.totalPoints > 0 ? (member.todoPoints / member.totalPoints) * 100 : 0;

          const memberAccount = accountsData[member.name.trim().toLowerCase()];
          const firstNameLower = member.name.trim().split(/\s+/)[0].toLowerCase();
          const defaultPassword = `${firstNameLower}@DevPulse`;
          const isResetting = resettingUser === member.name;

          return (
            <div
              key={member.name}
              className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800/80 hover:border-zinc-700 transition-all space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 flex items-center justify-center font-bold text-xs">
                      {member.avatar}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white leading-none">
                        {member.name}
                      </h3>
                      <span className="text-[11px] text-zinc-400 mt-0.5 block">
                        {member.taskCount} tasks assigned
                      </span>
                    </div>
                  </div>

                  {/* Workload Status Badge */}
                  <div className="flex items-center gap-2">
                    {member.blockedCount > 0 && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/25 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" />
                        {member.blockedCount} Blocked
                      </span>
                    )}

                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider border ${
                        member.status === "OVERLOADED"
                          ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                          : member.status === "AVAILABLE"
                          ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/25"
                          : "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                      }`}
                    >
                      {member.status === "OVERLOADED" ? "High Load" : member.status === "AVAILABLE" ? "Capacity Available" : "Balanced"}
                    </span>
                  </div>
                </div>

                {/* Story Points Numbers */}
                <div className="flex items-baseline justify-between text-xs">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lg font-bold text-white font-mono tabular-nums">
                      {member.totalPoints}
                    </span>
                    <span className="text-zinc-400 font-medium">story points</span>
                  </div>
                  <div className="text-zinc-400 font-mono tabular-nums text-[11px]">
                    <strong className="text-emerald-400">{member.completedPoints}</strong> done •{" "}
                    <strong className="text-indigo-400">{member.inProgressPoints}</strong> in flight
                  </div>
                </div>

                {/* Segmented Horizontal Progress Bar */}
                <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden flex shadow-inner">
                  <div
                    className="bg-emerald-500 h-full transition-all duration-500"
                    style={{ width: `${completedPct}%` }}
                    title={`Completed: ${member.completedPoints} pts (${Math.round(completedPct)}%)`}
                  />
                  <div
                    className="bg-indigo-500 h-full transition-all duration-500"
                    style={{ width: `${inProgressPct}%` }}
                    title={`In Progress: ${member.inProgressPoints} pts (${Math.round(inProgressPct)}%)`}
                  />
                  <div
                    className="bg-zinc-700 h-full transition-all duration-500"
                    style={{ width: `${todoPct}%` }}
                    title={`Backlog/To Do: ${member.todoPoints} pts (${Math.round(todoPct)}%)`}
                  />
                </div>
              </div>

              {/* Credential Governance Control in Project Manager Mode */}
              {isManager && (
                <div className="pt-2.5 mt-2 border-t border-zinc-800/80 bg-zinc-900/40 -mx-4 -mb-4 p-3 rounded-b-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <div>
                      <span className="text-zinc-400 text-[11px]">Default: </span>
                      <code className="text-indigo-300 font-mono text-[11px]">{defaultPassword}</code>
                    </div>
                    {memberAccount?.hasRecoveryHint && (
                      <span className="ml-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 text-[10px] font-semibold flex items-center gap-0.5">
                        <ShieldCheck className="w-3 h-3 text-emerald-400" />
                        PIN
                      </span>
                    )}
                  </div>

                  {/* Reset Password Action */}
                  <button
                    type="button"
                    disabled={isResetting}
                    onClick={() => handleReset(member.name)}
                    className="px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-amber-500/15 text-zinc-300 hover:text-amber-300 border border-zinc-800 hover:border-amber-500/30 text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50 self-end sm:self-auto"
                    title={`Reset ${member.name}'s password to ${defaultPassword}`}
                  >
                    {isResetting ? (
                      <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
                    ) : (
                      <RotateCcw className="w-3 h-3 text-amber-400" />
                    )}
                    <span>Reset Password</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
