"use client";

import { useEffect, useState, useMemo } from "react";
import {
  Plus,
  Trash2,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Layers,
  Search,
  Loader2,
  RefreshCw,
  FileSpreadsheet,
  Code2,
  Briefcase,
  Play,
  Send,
  FileText,
  UserCheck,
  Lock,
  LogOut,
  KeyRound,
  Users,
  GitBranch,
  Globe,
  ExternalLink,
  RotateCcw,
  AlertTriangle,
  ClipboardCheck,
  ListChecks,
  FolderKanban,
  Calendar,
} from "lucide-react";
import { TeamWorkloadCard } from "@/components/TeamWorkloadCard";
import { TaskModal, ProjectOption } from "@/components/TaskModal";
import { TaskDetailModal } from "@/components/TaskDetailModal";
import { SprintReportModal } from "@/components/SprintReportModal";
import { DeveloperLoginCard } from "@/components/DeveloperLoginCard";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { TeamAccessModal } from "@/components/TeamAccessModal";
import { ProofOfWorkModal } from "@/components/ProofOfWorkModal";
import { AssignDeveloperModal } from "@/components/AssignDeveloperModal";
import { useRole } from "@/context/RoleContext";
import {
  getDeadlineStatus,
  isValidGitHubUrl,
  isValidHttpsUrl,
} from "@/lib/time-allocation";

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
  assignedAt?: string | null;
  dueDate?: string | null;
  allocatedHours?: number | null;
  gitRepoLink?: string | null;
  demoLink?: string | null;
  submittedAt?: string | null;
  isVerified?: boolean;
  progressNotes?: string | null;
  managerReview?: string | null;
  projectId: string;
  project?: { id: string; name: string; key: string } | null;
  sprintId?: string | null;
  sprint?: { id: string; name: string; status: string } | null;
  createdAt?: string;
  updatedAt?: string;
}

interface Sprint {
  id: string;
  name: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  tasks?: Task[];
}

export default function DashboardPage() {
  const {
    authUser,
    role,
    isManager,
    isDeveloper,
    loggedInDeveloper,
    logoutDeveloper,
    activeDeveloper,
    setActiveDeveloper,
    developers,
    addDeveloper,
    syncDevelopersFromTasks,
  } = useRole();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isTeamAccessModalOpen, setIsTeamAccessModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [projectFilter, setProjectFilter] = useState<string>("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [proofTask, setProofTask] = useState<Task | null>(null);
  const [proofTargetStatus, setProofTargetStatus] = useState<"DONE" | "IN_REVIEW">("DONE");
  const [isProofModalOpen, setIsProofModalOpen] = useState(false);
  const [assignModalTarget, setAssignModalTarget] = useState<{
    task: Task;
    initialDeveloper: string;
  } | null>(null);

  // Load tasks, sprints, and projects from API
  async function fetchData() {
    try {
      const [tasksRes, sprintsRes, projectsRes] = await Promise.all([
        fetch("/api/tasks", { headers: { "x-devpulse-role": role } }),
        fetch("/api/sprints", { headers: { "x-devpulse-role": role } }),
        fetch("/api/projects"),
      ]);

      if (tasksRes.ok && sprintsRes.ok) {
        const tasksData = await tasksRes.json();
        const sprintsData = await sprintsRes.json();
        setTasks(tasksData);
        setSprints(sprintsData);
        syncDevelopersFromTasks(tasksData);
      }
      if (projectsRes.ok) {
        const projectsData = await projectsRes.json();
        setProjects(projectsData);
      }
    } catch (err) {
      console.error("Failed to load dashboard data:", err);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, [role]);

  // Open Proof of Work modal helper
  function openProofModal(task: Task, targetStatus: "DONE" | "IN_REVIEW" = "DONE") {
    setProofTask(task);
    setProofTargetStatus(targetStatus);
    setIsProofModalOpen(true);
  }

  // Update Task Status with Proof-of-Work Interception for DONE and IN_REVIEW
  async function handleStatusChange(taskId: string, newStatus: string) {
    const currentTask = tasks.find((t) => t.id === taskId);
    if (
      isDeveloper &&
      currentTask &&
      currentTask.assignee?.trim().toLowerCase() !== activeDeveloper.trim().toLowerCase()
    ) {
      alert("Access Denied: You can only modify tasks assigned to you.");
      return;
    }

    const hasValidLinks =
      Boolean(currentTask) &&
      isValidGitHubUrl(currentTask!.gitRepoLink) &&
      isValidHttpsUrl(currentTask!.demoLink);

    // Intercept moving to DONE or IN_REVIEW: Require Proof of Work modal
    if (
      currentTask &&
      (newStatus === "DONE" || newStatus === "IN_REVIEW") &&
      (newStatus === "DONE" ? isDeveloper || !hasValidLinks : !hasValidLinks)
    ) {
      openProofModal(currentTask, newStatus as "DONE" | "IN_REVIEW");
      return;
    }

    setActionLoadingId(taskId);
    // Optimistic update
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: newStatus as any } : t))
    );

    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-devpulse-role": role },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to update task status");
      }
      const updated = await res.json();
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    } catch (error: any) {
      console.error("Status update error:", error);
      alert(error?.message || "Failed to update status.");
      fetchData(); // rollback
    } finally {
      setActionLoadingId(null);
    }
  }

  // PM-Only Verification Action (Approve & Verify OR Request Revision)
  async function handleVerifyTask(taskId: string, action: "APPROVE" | "REJECT") {
    if (!isManager) return;
    setActionLoadingId(taskId);
    try {
      const res = await fetch(`/api/tasks/${taskId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-devpulse-role": role },
        body: JSON.stringify({ action }),
      });
      const updated = await res.json();
      if (!res.ok) throw new Error(updated.error || "Verification update failed");
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    } catch (err: any) {
      alert(err?.message || "Failed to verify task.");
    } finally {
      setActionLoadingId(null);
    }
  }

  // Intercept Inline Assignee Dropdown Selection (Project Manager Only)
  async function handleAssigneeChange(taskId: string, newAssignee: string) {
    if (!isManager) return;
    const currentTask = tasks.find((t) => t.id === taskId);
    if (!currentTask) return;

    // Unassigning clears assignee without requiring a deadline
    if (newAssignee === "") {
      setActionLoadingId(taskId);
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, assignee: null } : t))
      );
      try {
        const res = await fetch(`/api/tasks/${taskId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-devpulse-role": role },
          body: JSON.stringify({ assignee: null }),
        });
        if (!res.ok) throw new Error("Failed to unassign task");
        const updated = await res.json();
        setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      } catch (error) {
        console.error("Unassign error:", error);
        fetchData();
      } finally {
        setActionLoadingId(null);
      }
      return;
    }

    // Assigning / Reassigning to any developer requires setting Fixed Deadline & Allocated Hours
    const initialDeveloper = newAssignee === "__CUSTOM__" ? "" : newAssignee.trim();
    setAssignModalTarget({ task: currentTask, initialDeveloper });
  }

  // Toggle Task Blocked State
  async function handleToggleBlocked(task: Task) {
    if (
      isDeveloper &&
      task.assignee?.trim().toLowerCase() !== activeDeveloper.trim().toLowerCase()
    ) {
      alert("Access Denied: You can only toggle blockers on tasks assigned to you.");
      return;
    }
    setActionLoadingId(task.id);
    const newBlocked = !task.isBlocked;
    // Optimistic update
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, isBlocked: newBlocked } : t))
    );

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-devpulse-role": role },
        body: JSON.stringify({ isBlocked: newBlocked }),
      });
      if (!res.ok) throw new Error("Failed to toggle blocked state");
      const updated = await res.json();
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    } catch (error) {
      console.error("Toggle blocked error:", error);
      fetchData();
    } finally {
      setActionLoadingId(null);
    }
  }

  // Delete Task
  async function handleDeleteTask(taskId: string) {
    if (!confirm("Are you sure you want to delete this task?")) return;
    setActionLoadingId(taskId);
    // Optimistic delete
    setTasks((prev) => prev.filter((t) => t.id !== taskId));

    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "DELETE",
        headers: { "x-devpulse-role": role },
      });
      if (!res.ok) throw new Error("Failed to delete task");
    } catch (error) {
      console.error("Delete task error:", error);
      fetchData();
    } finally {
      setActionLoadingId(null);
    }
  }

  // Handle task created from modal
  function handleTaskCreated(newTask: Task) {
    setTasks((prev) => [newTask, ...prev]);
    if (newTask.project) {
      setProjects((prev) =>
        prev.some((p) => p.id === newTask.project!.id) ? prev : [...prev, newTask.project!]
      );
    }
    if (newTask.assignee) {
      addDeveloper(newTask.assignee);
      syncDevelopersFromTasks([newTask]);
    }
  }

  // Handle task updated from detail modal
  function handleTaskUpdated(updatedTask: Task) {
    setTasks((prev) =>
      prev.map((t) => (t.id === updatedTask.id ? updatedTask : t))
    );
    setSelectedTask(updatedTask);
  }

  // Open detail modal with strict RBAC access guard
  function handleOpenDetail(task: Task) {
    if (
      isDeveloper &&
      task.assignee?.trim().toLowerCase() !== activeDeveloper.trim().toLowerCase()
    ) {
      alert("Access Denied: You can only view and open tasks assigned to you.");
      return;
    }
    setSelectedTask(task);
    setIsDetailModalOpen(true);
  }

  // Real-time PM Governance Summary Metrics (Database-Driven)
  const pmTotalTasksCount = tasks.length;
  const pmDoneTasksCount = tasks.filter((t) => t.status === "DONE").length;
  const pmActiveTasksCount = pmTotalTasksCount - pmDoneTasksCount;
  const pmPendingVerificationCount = tasks.filter(
    (t) => t.status === "DONE" && !t.isVerified
  ).length;
  const pmVerifiedCount = tasks.filter(
    (t) => t.status === "DONE" && Boolean(t.isVerified)
  ).length;
  const pmBlockedCount = tasks.filter((t) => t.isBlocked).length;

  const { pmOverdueCount, pmDueSoonCount } = useMemo(() => {
    const now = Date.now();
    const next24h = now + 24 * 60 * 60 * 1000;
    let overdue = 0;
    let dueSoon = 0;
    for (const t of tasks) {
      if (t.status === "DONE" || !t.dueDate) continue;
      const dueMs = new Date(t.dueDate).getTime();
      if (Number.isNaN(dueMs)) continue;
      if (dueMs < now) overdue++;
      else if (dueMs <= next24h) dueSoon++;
    }
    return { pmOverdueCount: overdue, pmDueSoonCount: dueSoon };
  }, [tasks]);
  const pmAtRiskCount = pmOverdueCount + pmDueSoonCount;

  // Dynamically extract unique assignees from tasks in SQLite + developers list (case-insensitive deduplication)
  const dynamicAssignees = useMemo(() => {
    const fromTasks = tasks
      .map((t) => t.assignee?.trim())
      .filter((name): name is string => Boolean(name && name.length > 0));
    const all = [...developers, ...fromTasks];
    const seen = new Set<string>();
    const deduplicated: string[] = [];
    for (const name of all) {
      const trimmed = name.trim();
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        deduplicated.push(trimmed);
      }
    }
    return deduplicated;
  }, [tasks, developers]);

  // Filtered Task List (Strictly isolated to loggedInDeveloper and excluding BACKLOG in Developer Mode)
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (isDeveloper) {
        if (!loggedInDeveloper) return false;
        if (t.status === "BACKLOG") return false;
        const taskAssignee = t.assignee?.trim().toLowerCase();
        const targetDev = loggedInDeveloper.trim().toLowerCase();
        if (taskAssignee !== targetDev) {
          return false;
        }
      }

      const matchesSearch =
        searchQuery === "" ||
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.project?.name && t.project.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (t.assignee && t.assignee.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === "ALL" || t.status === statusFilter;
      const matchesProject = projectFilter === "ALL" || t.projectId === projectFilter;
      const matchesAssignee =
        !isManager || assigneeFilter === "ALL"
          ? true
          : assigneeFilter === "UNASSIGNED"
          ? !t.assignee
          : t.assignee === assigneeFilter;

      return matchesSearch && matchesStatus && matchesProject && matchesAssignee;
    });
  }, [tasks, searchQuery, statusFilter, projectFilter, assigneeFilter, isDeveloper, loggedInDeveloper, isManager]);

  // Active Developer Personal Metrics (Strictly excluding BACKLOG)
  const myTasks = useMemo(() => {
    if (!loggedInDeveloper) return [];
    const targetDev = loggedInDeveloper.trim().toLowerCase();
    return tasks.filter(
      (t) => t.status !== "BACKLOG" && t.assignee?.trim().toLowerCase() === targetDev
    );
  }, [tasks, loggedInDeveloper]);

  const myTasksCount = myTasks.length;
  const myTotalPoints = myTasks.reduce((sum, t) => sum + t.storyPoints, 0);
  const myCompletedPoints = myTasks
    .filter((t) => t.status === "DONE")
    .reduce((sum, t) => sum + t.storyPoints, 0);
  const myBlockedCount = myTasks.filter((t) => t.isBlocked).length;
  const myVerifiedCount = myTasks.filter((t) => t.status === "DONE" && Boolean(t.isVerified)).length;
  const myPendingReviewCount = myTasks.filter((t) => t.status === "DONE" && !t.isVerified).length;

  const { myOverdueCount, myDueSoonCount } = useMemo(() => {
    const now = Date.now();
    const next24h = now + 24 * 60 * 60 * 1000;
    let overdue = 0;
    let dueSoon = 0;
    for (const t of myTasks) {
      if (t.status === "DONE" || !t.dueDate) continue;
      const dueMs = new Date(t.dueDate).getTime();
      if (Number.isNaN(dueMs)) continue;
      if (dueMs < now) overdue++;
      else if (dueMs <= next24h) dueSoon++;
    }
    return { myOverdueCount: overdue, myDueSoonCount: dueSoon };
  }, [myTasks]);
  const myUrgentDueCount = myOverdueCount + myDueSoonCount;

  if (isLoading) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center gap-3 text-zinc-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
        <p className="text-xs font-mono tracking-wide">Loading DevPulse Workspace...</p>
      </div>
    );
  }

  // Developer Login Gate (When in developer mode and not logged in)
  if (isDeveloper && !loggedInDeveloper) {
    return <DeveloperLoginCard />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Role State Banner */}
      {isManager ? (
        <div className="relative overflow-hidden bg-[#111114]/80 backdrop-blur-md border border-zinc-800/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm">
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-indigo-500/60 to-transparent" />
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 shrink-0">
              <Briefcase className="w-4 h-4" />
            </div>
            <div>
              <span className="font-semibold text-white text-sm tracking-tight block">
                Project Manager Workspace — Full Governance &amp; Fixed Time Control
              </span>
              <span className="text-zinc-400 text-xs">
                Assign tasks to projects, enforce mandatory deadlines, and verify developer proof-of-work links.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/25 text-[11px] font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
              IN_REVIEW Gate Active
            </span>
          </div>
        </div>
      ) : (
        <div className="relative overflow-hidden bg-[#111114]/80 backdrop-blur-md border border-zinc-800/80 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs shadow-sm">
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-500/60 to-transparent" />
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 shrink-0">
              <Code2 className="w-4 h-4" />
            </div>
            <div>
              <span className="font-semibold text-white text-sm tracking-tight block">
                Developer Execution Workspace — Isolated Session
              </span>
              <span className="text-zinc-400 text-xs">
                Scoped exclusively to your assigned tasks, countdown deadlines, and GitHub + Live Demo submissions.
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(true)}
              className="px-3 py-1.5 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer"
              title="Change your developer password"
            >
              <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
              <span>Change Password</span>
            </button>

            <div className="flex items-center gap-2.5 bg-zinc-950/90 border border-zinc-800 rounded-full px-3 py-1">
              <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
                <span className="text-zinc-400">Signed in:</span>
                <strong className="text-emerald-300 font-semibold">{loggedInDeveloper}</strong>
              </div>
              <button
                type="button"
                onClick={logoutDeveloper}
                className="px-2.5 py-0.5 rounded-full bg-zinc-900 hover:bg-rose-500/15 text-zinc-300 hover:text-rose-300 border border-zinc-800 hover:border-rose-500/30 text-[11px] font-medium flex items-center gap-1 transition-all cursor-pointer"
                title="Sign out of developer session"
              >
                <LogOut className="w-3 h-3 text-rose-400" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-800/80">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Engineering Analytics &amp; SEPM Dashboard
            </h1>
            <button
              onClick={fetchData}
              title="Refresh Data"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 border border-transparent hover:border-zinc-800 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Real-time task governance, fixed-deadline tracking, and proof-of-work verification.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {isManager ? (
            <>
              <button
                type="button"
                onClick={() => setIsTeamAccessModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-200 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 shadow-sm transition-all cursor-pointer"
                title="Manage team credentials, reset developer passwords, and review recovery hints"
              >
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                <span>Team Access</span>
              </button>

              <button
                type="button"
                onClick={() => setIsReportModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-zinc-200 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 shadow-sm transition-all cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-400" />
                <span>Sprint Report</span>
              </button>

              <button
                onClick={() => setIsModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/20 transition-all active:scale-[0.98] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Assign Task</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900/80 border border-zinc-800 text-xs">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              <span className="text-zinc-400">Assigned:</span>
              <span className="font-semibold text-white font-mono tabular-nums">
                {myTasksCount} tasks ({myTotalPoints} pts)
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Top 4 Essential KPI Summary Cards */}
      {isManager ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* PM Card 1: Total Team Tasks */}
          <div className="relative overflow-hidden bg-[#111114]/90 backdrop-blur-md border border-zinc-800/80 hover:border-zinc-700 transition-colors rounded-2xl p-5 flex flex-col justify-between">
            <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-indigo-500/70 to-transparent" />
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Total Team Tasks
                </span>
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                  <ListChecks className="w-4 h-4 text-indigo-400" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-white tracking-tight tabular-nums">
                  {pmTotalTasksCount}
                </span>
                <span className="text-zinc-500 text-xs font-medium">workspace items</span>
              </div>
              <p className="text-xs text-zinc-400 mt-1.5 tabular-nums">
                <strong className="text-sky-400 font-semibold">{pmActiveTasksCount}</strong> active •{" "}
                <strong className="text-emerald-400 font-semibold">{pmDoneTasksCount}</strong> completed
              </p>
            </div>
            <div className="w-full bg-zinc-800/80 h-1.5 rounded-full overflow-hidden mt-4">
              <div
                className="bg-indigo-500 h-full rounded-full transition-all duration-500"
                style={{
                  width: pmTotalTasksCount > 0 ? `${(pmDoneTasksCount / pmTotalTasksCount) * 100}%` : "0%",
                }}
              />
            </div>
          </div>

          {/* PM Card 2: Pending PM Verification */}
          <div className="relative overflow-hidden bg-[#111114]/90 backdrop-blur-md border border-zinc-800/80 hover:border-zinc-700 transition-colors rounded-2xl p-5 flex flex-col justify-between">
            <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-amber-500/70 to-transparent" />
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Pending PM Verification
                </span>
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                  <ClipboardCheck className="w-4 h-4 text-amber-400" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-amber-400 tracking-tight tabular-nums">
                  {pmPendingVerificationCount}
                </span>
                <span className="text-zinc-500 text-xs font-medium">awaiting review</span>
              </div>
              <p className="text-xs text-zinc-400 mt-1.5 tabular-nums">
                {pmVerifiedCount} completed task{pmVerifiedCount === 1 ? "" : "s"} verified
              </p>
            </div>
            <div className="flex items-center gap-2 mt-4 text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-medium ${
                  pmPendingVerificationCount > 0
                    ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                    : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    pmPendingVerificationCount > 0 ? "bg-amber-400" : "bg-emerald-400"
                  }`}
                />
                {pmPendingVerificationCount > 0 ? "Proof Review Required" : "All Proofs Verified"}
              </span>
            </div>
          </div>

          {/* PM Card 3: Overdue / At-Risk Tasks */}
          <div className="relative overflow-hidden bg-[#111114]/90 backdrop-blur-md border border-zinc-800/80 hover:border-zinc-700 transition-colors rounded-2xl p-5 flex flex-col justify-between">
            <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-rose-500/60 to-transparent" />
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Overdue / At-Risk
                </span>
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-3xl font-bold tracking-tight tabular-nums ${
                    pmOverdueCount > 0
                      ? "text-rose-400"
                      : pmDueSoonCount > 0
                      ? "text-amber-400"
                      : "text-emerald-400"
                  }`}
                >
                  {pmAtRiskCount}
                </span>
                <span className="text-zinc-500 text-xs font-medium">tasks at risk</span>
              </div>
              <p className="text-xs text-zinc-400 mt-1.5 tabular-nums">
                <strong className="text-rose-400 font-semibold">{pmOverdueCount}</strong> overdue •{" "}
                <strong className="text-amber-400 font-semibold">{pmDueSoonCount}</strong> due ≤ 24h
              </p>
            </div>
            <div className="flex items-center gap-2 mt-4 text-[11px]">
              <span className="px-2.5 py-0.5 rounded-full bg-zinc-900 text-zinc-300 border border-zinc-800 font-medium">
                Fixed Deadline Watch
              </span>
            </div>
          </div>

          {/* PM Card 4: Team Blocked Tasks */}
          <div className="relative overflow-hidden bg-[#111114]/90 backdrop-blur-md border border-zinc-800/80 hover:border-zinc-700 transition-colors rounded-2xl p-5 flex flex-col justify-between">
            <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-rose-500/70 to-transparent" />
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Team Blocked Tasks
                </span>
                <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                </div>
              </div>
              <div className="text-3xl font-bold text-rose-400 tracking-tight tabular-nums">
                {pmBlockedCount}
              </div>
              <p className="text-xs text-zinc-400 mt-1.5">
                {pmBlockedCount > 0 ? "Requires immediate unblock" : "No active team blockers"}
              </p>
            </div>
            <div className="flex items-center gap-2 mt-4 text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-medium ${
                  pmBlockedCount > 0
                    ? "bg-rose-500/10 text-rose-300 border-rose-500/25"
                    : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    pmBlockedCount > 0 ? "bg-rose-400" : "bg-emerald-400"
                  }`}
                />
                {pmBlockedCount > 0 ? "Impediment Alert" : "Flow Clear"}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Developer Card 1: My Active Workload */}
          <div className="relative overflow-hidden bg-[#111114]/90 backdrop-blur-md border border-zinc-800/80 hover:border-zinc-700 transition-colors rounded-2xl p-5 flex flex-col justify-between">
            <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-500/70 to-transparent" />
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  My Active Workload
                </span>
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-emerald-400 tracking-tight tabular-nums">
                  {myCompletedPoints}
                </span>
                <span className="text-zinc-500 text-sm font-mono tabular-nums">
                  / {myTotalPoints} pts
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1.5 tabular-nums">
                {myTasksCount} task{myTasksCount === 1 ? "" : "s"} assigned to {activeDeveloper}
              </p>
            </div>
            <div className="w-full bg-zinc-800/80 h-1.5 rounded-full overflow-hidden mt-4">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all"
                style={{
                  width: myTotalPoints > 0 ? `${(myCompletedPoints / myTotalPoints) * 100}%` : "0%",
                }}
              />
            </div>
          </div>

          {/* Developer Card 2: Urgent / Due Soon */}
          <div className="relative overflow-hidden bg-[#111114]/90 backdrop-blur-md border border-zinc-800/80 hover:border-zinc-700 transition-colors rounded-2xl p-5 flex flex-col justify-between">
            <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-amber-500/70 to-transparent" />
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Urgent / Due Soon
                </span>
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                  <Clock className="w-4 h-4 text-amber-400" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-3xl font-bold tracking-tight tabular-nums ${
                    myOverdueCount > 0
                      ? "text-rose-400"
                      : myDueSoonCount > 0
                      ? "text-amber-400"
                      : "text-emerald-400"
                  }`}
                >
                  {myUrgentDueCount}
                </span>
                <span className="text-zinc-500 text-xs font-medium">due ≤ 24h / overdue</span>
              </div>
              <p className="text-xs text-zinc-400 mt-1.5 tabular-nums">
                <strong className="text-rose-400 font-semibold">{myOverdueCount}</strong> overdue •{" "}
                <strong className="text-amber-400 font-semibold">{myDueSoonCount}</strong> due ≤ 24h
              </p>
            </div>
            <div className="flex items-center gap-2 mt-4 text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-medium ${
                  myOverdueCount > 0
                    ? "bg-rose-500/10 text-rose-300 border-rose-500/25"
                    : myDueSoonCount > 0
                    ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                    : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    myOverdueCount > 0
                      ? "bg-rose-400"
                      : myDueSoonCount > 0
                      ? "bg-amber-400"
                      : "bg-emerald-400"
                  }`}
                />
                {myUrgentDueCount > 0 ? "PM Deadline Alert" : "On Schedule"}
              </span>
            </div>
          </div>

          {/* Developer Card 3: My Blocked Tasks */}
          <div className="relative overflow-hidden bg-[#111114]/90 backdrop-blur-md border border-zinc-800/80 hover:border-zinc-700 transition-colors rounded-2xl p-5 flex flex-col justify-between">
            <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-rose-500/70 to-transparent" />
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  My Blocked Tasks
                </span>
                <div className="w-8 h-8 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                </div>
              </div>
              <div className="text-3xl font-bold text-rose-400 tracking-tight tabular-nums">
                {myBlockedCount}
              </div>
              <p className="text-xs text-zinc-400 mt-1.5">
                {myBlockedCount > 0 ? "Flagged for PM attention" : "No blocked tasks"}
              </p>
            </div>
            <div className="flex items-center gap-2 mt-4 text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-medium ${
                  myBlockedCount > 0
                    ? "bg-rose-500/10 text-rose-300 border-rose-500/25"
                    : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    myBlockedCount > 0 ? "bg-rose-400" : "bg-emerald-400"
                  }`}
                />
                {myBlockedCount > 0 ? "Action Needed" : "Unblocked"}
              </span>
            </div>
          </div>

          {/* Developer Card 4: Proof-of-Work Status */}
          <div className="relative overflow-hidden bg-[#111114]/90 backdrop-blur-md border border-zinc-800/80 hover:border-zinc-700 transition-colors rounded-2xl p-5 flex flex-col justify-between">
            <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-sky-500/70 to-transparent" />
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Proof-of-Work Status
                </span>
                <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center">
                  <ClipboardCheck className="w-4 h-4 text-sky-400" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-emerald-400 tracking-tight tabular-nums">
                  {myVerifiedCount}
                </span>
                <span className="text-zinc-400 text-xs font-medium tabular-nums">
                  Verified / <strong className="text-amber-300 font-mono">{myPendingReviewCount}</strong> Pending
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1.5">
                GitHub Repo &amp; Live Demo verification
              </p>
            </div>
            <div className="flex items-center gap-2 mt-4 text-[11px]">
              <span className="px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-300 border border-sky-500/20 font-medium tabular-nums">
                {myVerifiedCount + myPendingReviewCount} Total Completed
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Task Management Section */}
      <div className="bg-[#111114]/85 backdrop-blur-md border border-zinc-800/80 rounded-2xl p-6 space-y-5 shadow-sm">
        {/* Table Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Layers className="w-5 h-5 text-indigo-400" />
            <h2 className="text-lg font-semibold tracking-tight text-white">
              Task Management &amp; Live DB Sync
            </h2>
            {isDeveloper ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-medium">
                <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Assigned exclusively to <strong className="text-white">{loggedInDeveloper}</strong> ({filteredTasks.length})
                </span>
              </span>
            ) : (
              <span className="text-xs text-zinc-400 font-mono tabular-nums">
                ({filteredTasks.length} tasks)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search code, title, assignee..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-lg bg-zinc-950/90 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 w-48 sm:w-56"
              />
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950/90 border border-zinc-800 text-xs text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              {isManager && <option value="BACKLOG">Backlog</option>}
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="IN_REVIEW">In Review</option>
              <option value="DONE">Done</option>
            </select>

            {/* Project Filter */}
            {projects.length > 0 && (
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-950/90 border border-zinc-800 text-xs text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="ALL">All Projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            {/* Dynamic Assignee Filter (Project Manager only) */}
            {isManager && (
              <>
                <select
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-950/90 border border-zinc-800 text-xs text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="ALL">All Assignees</option>
                  {dynamicAssignees.map((dev) => (
                    <option key={dev} value={dev}>
                      {dev}
                    </option>
                  ))}
                  <option value="UNASSIGNED">Unassigned</option>
                </select>

                <button
                  type="button"
                  onClick={() => setIsModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Assign Task</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Task Table */}
        <div className="overflow-x-auto border border-zinc-800/80 rounded-xl bg-zinc-950/40">
          <table className="w-full text-left text-sm text-zinc-300">
            <thead className="text-[11px] text-zinc-400 uppercase tracking-wider bg-zinc-950/90 border-b border-zinc-800/80">
              <tr>
                <th className="px-5 py-3.5 min-w-[340px]">Task Details</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Schedule &amp; Time Window</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-5 py-3.5 whitespace-nowrap">Assignee</th>
                <th className="px-5 py-3.5 text-right whitespace-nowrap">Proof-of-Work &amp; Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 bg-transparent">
              {filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-zinc-500 text-xs">
                    No tasks match the selected criteria.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((task) => {
                  const isRowBusy = actionLoadingId === task.id;
                  const currentDev = loggedInDeveloper || activeDeveloper;
                  const isAssignedToActiveDev =
                    Boolean(currentDev && task.assignee) &&
                    task.assignee?.trim().toLowerCase() === currentDev.trim().toLowerCase();
                  const isTaskOwner = isManager || (isDeveloper && isAssignedToActiveDev);
                  const timeStatus = getDeadlineStatus(
                    task.allocatedHours,
                    task.dueDate,
                    task.submittedAt,
                    task.status,
                    task.assignedAt || task.createdAt
                  );
                  const hasSubmittedLinks =
                    isValidHttpsUrl(task.gitRepoLink) && isValidHttpsUrl(task.demoLink);
                  const countdownText = [timeStatus.remainingLabel, timeStatus.budgetLabel]
                    .filter(Boolean)
                    .join(" • ");

                  return (
                    <tr
                      key={task.id}
                      onClick={() => handleOpenDetail(task)}
                      className={`hover:bg-zinc-900/60 transition-colors cursor-pointer group ${
                        task.isBlocked ? "bg-rose-950/10" : ""
                      }`}
                    >
                      {/* Left Zone: ID, Bold Title & Truncated Subtitle */}
                      <td className="px-5 py-4 min-w-[340px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/25 shrink-0 whitespace-nowrap group-hover:border-indigo-400/40 transition-colors">
                            {task.code}
                          </span>
                          <span className="text-sm font-semibold text-white tracking-tight group-hover:text-indigo-200 line-clamp-1 transition-colors">
                            {task.title}
                          </span>
                          {task.isBlocked && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 shrink-0 whitespace-nowrap">
                              <ShieldAlert className="w-3 h-3" /> Blocked
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 flex items-center gap-2 text-xs text-zinc-400 min-w-0">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-300/90 shrink-0 whitespace-nowrap">
                            <FolderKanban className="w-3 h-3 text-indigo-400" />
                            <span>{task.project?.name || "Unassigned Project"}</span>
                          </span>
                          <span className="text-zinc-700 shrink-0">•</span>
                          <span className="font-mono tabular-nums text-[11px] text-zinc-300 shrink-0 whitespace-nowrap">
                            {task.storyPoints} pts
                          </span>
                          <span className="text-zinc-700 shrink-0">•</span>
                          <span
                            className={`text-[11px] font-semibold shrink-0 whitespace-nowrap ${
                              task.priority === "URGENT"
                                ? "text-rose-400"
                                : task.priority === "HIGH"
                                ? "text-amber-400"
                                : "text-zinc-400"
                            }`}
                          >
                            {task.priority}
                          </span>
                          {task.description && (
                            <>
                              <span className="text-zinc-700 shrink-0">•</span>
                              <span className="line-clamp-1 text-zinc-400">{task.description}</span>
                            </>
                          )}
                        </div>
                      </td>

                      {/* Middle Zone: Schedule & Consolidated Countdown Window */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        {timeStatus.hasDeadline ? (
                          <div className="space-y-1.5">
                            <div className="flex flex-col gap-0.5 text-[11px] text-zinc-300">
                              {timeStatus.assignedLabel && (
                                <div className="flex items-center gap-1.5 whitespace-nowrap text-zinc-400">
                                  <Calendar className="w-3 h-3 text-zinc-500 shrink-0" />
                                  <span>Assigned:</span>
                                  <span className="font-mono tabular-nums text-zinc-300">
                                    {timeStatus.assignedLabel}
                                  </span>
                                </div>
                              )}
                              {timeStatus.dueLabel && (
                                <div className="flex items-center gap-1.5 whitespace-nowrap">
                                  <Calendar className="w-3 h-3 text-indigo-400 shrink-0" />
                                  <span className="text-zinc-400">Deadline:</span>
                                  <span className="font-mono tabular-nums font-medium text-white">
                                    {timeStatus.dueLabel}
                                  </span>
                                </div>
                              )}
                            </div>
                            {countdownText && (
                              <span
                                className={`inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums font-semibold px-2.5 py-0.5 rounded-full border whitespace-nowrap ${timeStatus.badgeClasses}`}
                              >
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>{countdownText}</span>
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-500 italic whitespace-nowrap">
                            No deadline set
                          </span>
                        )}
                      </td>

                      {/* Pill-Shaped Status Tag with Glowing Dot */}
                      <td
                        className="px-5 py-4 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="relative inline-flex items-center">
                          <span
                            className={`w-2 h-2 rounded-full absolute left-2.5 pointer-events-none ${
                              task.status === "DONE"
                                ? "bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)]"
                                : task.status === "IN_PROGRESS"
                                ? "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]"
                                : task.status === "IN_REVIEW"
                                ? "bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.8)]"
                                : "bg-zinc-400"
                            }`}
                          />
                          <select
                            disabled={isRowBusy || !isTaskOwner}
                            value={task.status}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => handleStatusChange(task.id, e.target.value)}
                            title={
                              !isTaskOwner
                                ? `Locked: Only ${task.assignee || "the assigned developer"} or a PM can modify status`
                                : "Change task status"
                            }
                            className={`text-xs font-semibold pl-6 pr-3 py-1.5 rounded-full border transition-colors ${
                              !isTaskOwner
                                ? "opacity-60 cursor-not-allowed bg-zinc-900 text-zinc-500 border-zinc-800"
                                : "cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500 " +
                                  (task.status === "DONE"
                                    ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                                    : task.status === "IN_PROGRESS"
                                    ? "bg-sky-500/10 text-sky-300 border-sky-500/30"
                                    : task.status === "IN_REVIEW"
                                    ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                                    : task.status === "TODO"
                                    ? "bg-zinc-900 text-zinc-200 border-zinc-700/80"
                                    : "bg-zinc-950 text-zinc-400 border-zinc-800")
                            }`}
                          >
                            {isManager && <option value="BACKLOG">BACKLOG</option>}
                            <option value="TODO">TODO</option>
                            <option value="IN_PROGRESS">IN_PROGRESS</option>
                            <option value="IN_REVIEW">
                              IN_REVIEW {task.status !== "IN_REVIEW" && !hasSubmittedLinks ? "(Submit Proof)" : ""}
                            </option>
                            <option value="DONE">
                              DONE {task.status !== "DONE" ? "(Submit Proof)" : ""}
                            </option>
                          </select>
                        </div>
                      </td>

                      {/* Assignee */}
                      <td
                        className="px-5 py-4 text-xs text-zinc-300 whitespace-nowrap"
                        onClick={(e) => isManager && e.stopPropagation()}
                      >
                        {isManager ? (
                          <select
                            value={task.assignee || ""}
                            disabled={isRowBusy}
                            onChange={(e) => handleAssigneeChange(task.id, e.target.value)}
                            title="Reassign team member & set fixed deadline (PM only)"
                            className="text-xs bg-zinc-950 border border-zinc-800 hover:border-zinc-700 rounded-lg px-2.5 py-1.5 text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer max-w-[140px]"
                          >
                            <option value="">Unassigned</option>
                            {dynamicAssignees.map((dev) => (
                              <option key={dev} value={dev}>
                                {dev}
                              </option>
                            ))}
                            {task.assignee && !dynamicAssignees.includes(task.assignee) && (
                              <option value={task.assignee}>{task.assignee}</option>
                            )}
                            <option value="__CUSTOM__" className="text-indigo-400 font-semibold">
                              + Custom Name...
                            </option>
                          </select>
                        ) : (
                          <div className="flex items-center gap-2 whitespace-nowrap">
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                isAssignedToActiveDev
                                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
                                  : "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                              }`}
                            >
                              {task.assignee ? task.assignee[0] : "—"}
                            </span>
                            <span
                              className={
                                isAssignedToActiveDev
                                  ? "text-emerald-300 font-semibold"
                                  : "text-zinc-300"
                              }
                            >
                              {task.assignee || "Unassigned"}
                            </span>
                            {isAssignedToActiveDev && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 font-medium">
                                You
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Right Zone: Proof-of-Work Status & Single-Line Primary Action */}
                      <td
                        className="px-5 py-4 whitespace-nowrap text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                          {isDeveloper && !isTaskOwner ? (
                            <span
                              title={`Assigned to ${task.assignee || "another team member"}. Read-only access.`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs font-mono select-none shrink-0"
                            >
                              <Lock className="w-3.5 h-3.5 text-zinc-500" />
                              <span>Assigned to {task.assignee || "Unassigned"}</span>
                            </span>
                          ) : (
                            <>
                              {/* Proof Links or Required Indicator Pill */}
                              {(task.gitRepoLink || task.demoLink) ? (
                                <div className="inline-flex items-center gap-1.5 shrink-0">
                                  {task.gitRepoLink && (
                                    <a
                                      href={task.gitRepoLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full bg-zinc-900 hover:bg-zinc-800 text-indigo-300 border border-zinc-800 hover:border-indigo-500/40 transition-colors whitespace-nowrap shrink-0"
                                    >
                                      <GitBranch className="w-3 h-3" />
                                      <span>GitHub Repo</span>
                                      <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                                    </a>
                                  )}
                                  {task.demoLink && (
                                    <a
                                      href={task.demoLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full bg-zinc-900 hover:bg-zinc-800 text-emerald-300 border border-zinc-800 hover:border-emerald-500/40 transition-colors whitespace-nowrap shrink-0"
                                    >
                                      <Globe className="w-3 h-3" />
                                      <span>Live Demo</span>
                                      <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                                    </a>
                                  )}
                                </div>
                              ) : (
                                (task.status === "TODO" || task.status === "IN_PROGRESS") && (
                                  <span
                                    title="Proof of Work Required: GitHub + Demo Link"
                                    className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/25 whitespace-nowrap shrink-0"
                                  >
                                    GitHub + Demo Required
                                  </span>
                                )
                              )}

                              {/* Review Status Pill when DONE or IN_REVIEW */}
                              {(task.status === "DONE" || task.status === "IN_REVIEW") && (
                                <span
                                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap shrink-0 ${
                                    task.isVerified
                                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                      : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                  }`}
                                >
                                  {task.isVerified && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                                  <span>
                                    {task.isVerified ? "Verified" : "Pending PM Verification"}
                                  </span>
                                </span>
                              )}

                              {/* Developer Mode Primary Action Buttons */}
                              {isDeveloper && (
                                <>
                                  {(task.status === "TODO" || task.status === "BACKLOG") && (
                                    <button
                                      type="button"
                                      disabled={isRowBusy}
                                      onClick={() => handleStatusChange(task.id, "IN_PROGRESS")}
                                      title="Move task to In Progress"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Play className="w-3 h-3 shrink-0" />
                                      <span>Start Work</span>
                                    </button>
                                  )}

                                  {!task.isVerified &&
                                    (task.status === "TODO" || task.status === "IN_PROGRESS") && (
                                      <button
                                        type="button"
                                        disabled={isRowBusy}
                                        onClick={() => openProofModal(task, "DONE")}
                                        title="Submit GitHub & Live Demo links to complete task"
                                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm shadow-emerald-600/20 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                        <span>Submit Links</span>
                                      </button>
                                    )}

                                  {!task.isVerified &&
                                    (task.status === "IN_REVIEW" || task.status === "DONE") && (
                                      <button
                                        type="button"
                                        disabled={isRowBusy}
                                        onClick={() =>
                                          openProofModal(
                                            task,
                                            task.status === "IN_REVIEW" ? "IN_REVIEW" : "DONE"
                                          )
                                        }
                                        title="Edit submitted GitHub & Demo links"
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 hover:border-zinc-700 text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                      >
                                        <span>Edit Links</span>
                                      </button>
                                    )}

                                  <button
                                    type="button"
                                    onClick={() => handleOpenDetail(task)}
                                    title="Open Task Process & Log Daily Standup Note"
                                    className="p-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/25 transition-all shrink-0 cursor-pointer"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}

                              {/* PM-Only Verification Controls for DONE Tasks */}
                              {isManager && task.status === "DONE" && (
                                <>
                                  {!task.isVerified && (
                                    <button
                                      type="button"
                                      disabled={isRowBusy}
                                      onClick={() => handleVerifyTask(task.id, "APPROVE")}
                                      title="Approve & Verify completed proof of work"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                      <span>Approve &amp; Verify</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={isRowBusy}
                                    onClick={() => handleVerifyTask(task.id, "REJECT")}
                                    title="Reject proof of work and move task back to IN_PROGRESS"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                                    <span>Request Revision</span>
                                  </button>
                                </>
                              )}

                              {/* Compact Toggle Blocked Icon Button */}
                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() => handleToggleBlocked(task)}
                                title={task.isBlocked ? "Task is Blocked (Click to Unblock)" : "Mark Task as Blocked"}
                                className={`p-1.5 rounded-lg border transition-all shrink-0 cursor-pointer ${
                                  task.isBlocked
                                    ? "bg-rose-500/15 text-rose-300 border-rose-500/35 hover:bg-rose-500/25"
                                    : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200 hover:border-zinc-700"
                                }`}
                              >
                                {task.isBlocked ? (
                                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                                ) : (
                                  <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
                                )}
                              </button>

                              {/* PM-Only Delete Button */}
                              {isManager && (
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => handleDeleteTask(task.id)}
                                  title="Delete Task (PM view)"
                                  className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all shrink-0 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Team Workload & Credential Governance (PM view) */}
      {isManager && <TeamWorkloadCard tasks={tasks} />}

      {/* Task Creation Modal */}
      <TaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onTaskCreated={handleTaskCreated}
        projects={projects}
        existingAssignees={dynamicAssignees}
      />

      {/* Task Detail & Standup Modal */}
      <TaskDetailModal
        task={selectedTask}
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        onTaskUpdated={handleTaskUpdated}
      />

      {/* Sprint Report Modal */}
      <SprintReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        sprints={sprints}
        tasks={tasks}
      />

      {/* Developer Password Rotation Modal */}
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />

      {/* Project Manager Team Access & Credential Governance Modal */}
      <TeamAccessModal
        isOpen={isTeamAccessModalOpen}
        onClose={() => setIsTeamAccessModalOpen(false)}
      />

      {/* Submit Proof of Work Modal */}
      <ProofOfWorkModal
        task={proofTask}
        targetStatus={proofTargetStatus}
        isOpen={isProofModalOpen}
        onClose={() => {
          setIsProofModalOpen(false);
          setProofTask(null);
        }}
        onSubmitted={(updated) => {
          setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
          setIsProofModalOpen(false);
          setProofTask(null);
        }}
      />

      {/* Assign Developer & Set Fixed Time Modal */}
      <AssignDeveloperModal
        task={assignModalTarget?.task ?? null}
        initialDeveloper={assignModalTarget?.initialDeveloper ?? ""}
        existingAssignees={dynamicAssignees}
        isOpen={Boolean(assignModalTarget)}
        onClose={() => setAssignModalTarget(null)}
        onAssigned={(updated) => {
          setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
          setAssignModalTarget(null);
        }}
      />
    </div>
  );
}
