"use client";

import { useEffect, useState, useMemo } from "react";
import {
  Plus,
  Trash2,
  ShieldAlert,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  Kanban,
  Filter,
  Loader2,
  RefreshCw,
  Layers,
  Code2,
  UserCheck,
  Lock,
  FileText,
  LogOut,
  KeyRound,
  Clock,
  GitBranch,
  Globe,
  ExternalLink,
  CheckCircle2,
  RotateCcw,
  FolderKanban,
  Calendar,
} from "lucide-react";
import { TaskModal, ProjectOption } from "@/components/TaskModal";
import { TaskDetailModal } from "@/components/TaskDetailModal";
import { DeveloperLoginCard } from "@/components/DeveloperLoginCard";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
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
  createdAt?: string;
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
}

const COLUMNS: { id: "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE"; label: string; color: string; badge: string }[] = [
  { id: "TODO", label: "To Do", color: "border-zinc-800/80 bg-zinc-900/40", badge: "bg-zinc-400" },
  { id: "IN_PROGRESS", label: "In Progress", color: "border-sky-500/25 bg-zinc-900/45", badge: "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]" },
  { id: "IN_REVIEW", label: "In Review", color: "border-amber-500/25 bg-zinc-900/45", badge: "bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.8)]" },
  { id: "DONE", label: "Done", color: "border-emerald-500/25 bg-zinc-900/45", badge: "bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)]" },
];

export default function SprintBoardPage() {
  const {
    authUser,
    role,
    isManager,
    isDeveloper,
    loggedInDeveloper,
    logoutDeveloper,
    activeDeveloper,
    developers,
    addDeveloper,
    syncDevelopersFromTasks,
  } = useRole();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectFilter, setProjectFilter] = useState<string>("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [modalDefaultStatus, setModalDefaultStatus] = useState<string>("TODO");
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [proofTask, setProofTask] = useState<Task | null>(null);
  const [proofTargetStatus, setProofTargetStatus] = useState<"DONE" | "IN_REVIEW">("DONE");
  const [isProofModalOpen, setIsProofModalOpen] = useState(false);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [assignModalTarget, setAssignModalTarget] = useState<{
    task: Task;
    initialDeveloper: string;
  } | null>(null);

  async function fetchData() {
    try {
      const [tasksRes, projectsRes] = await Promise.all([
        fetch("/api/tasks", { headers: { "x-devpulse-role": role } }),
        fetch("/api/projects"),
      ]);

      if (tasksRes.ok) {
        const tasksData = await tasksRes.json();
        setTasks(tasksData);
        syncDevelopersFromTasks(tasksData);
      }
      if (projectsRes.ok) {
        const projectsData = await projectsRes.json();
        setProjects(projectsData);
      }
    } catch (err) {
      console.error("Failed to load sprint board:", err);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, [role]);

  function openProofModal(task: Task, targetStatus: "DONE" | "IN_REVIEW" = "DONE") {
    setProofTask(task);
    setProofTargetStatus(targetStatus);
    setIsProofModalOpen(true);
  }

  // Move task to a new status (Intercepts DONE and IN_REVIEW to require Proof of Work)
  async function handleMoveStatus(taskId: string, newStatus: string) {
    const currentTask = tasks.find((t) => t.id === taskId);
    if (!currentTask || currentTask.status === newStatus) return;

    if (
      isDeveloper &&
      currentTask.assignee?.trim().toLowerCase() !== activeDeveloper.trim().toLowerCase()
    ) {
      alert("Ownership Rule: You can only move tasks assigned to you.");
      return;
    }

    const hasValidLinks =
      isValidGitHubUrl(currentTask.gitRepoLink) && isValidHttpsUrl(currentTask.demoLink);

    // Intercept moving to DONE or IN_REVIEW: Open Proof of Work modal
    if (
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
        throw new Error(errData.error || "Failed to update status");
      }
      const updated = await res.json();
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    } catch (err: any) {
      console.error("Error moving task:", err);
      alert(err?.message || "Failed to move task.");
      fetchData();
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

  // Intercept Inline Assignee Dropdown Selection on Kanban Card (Project Manager Only)
  async function handleAssigneeChange(taskId: string, newAssignee: string) {
    if (!isManager) return;
    const currentTask = tasks.find((t) => t.id === taskId);
    if (!currentTask) return;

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
      } catch (err) {
        console.error("Unassign error:", err);
        fetchData();
      } finally {
        setActionLoadingId(null);
      }
      return;
    }

    const initialDeveloper = newAssignee === "__CUSTOM__" ? "" : newAssignee.trim();
    setAssignModalTarget({ task: currentTask, initialDeveloper });
  }

  // Toggle blocked
  async function handleToggleBlocked(task: Task) {
    if (
      isDeveloper &&
      task.assignee?.trim().toLowerCase() !== activeDeveloper.trim().toLowerCase()
    ) {
      alert("Ownership Rule: You can only toggle blockers on tasks assigned to you.");
      return;
    }

    setActionLoadingId(task.id);
    const newBlocked = !task.isBlocked;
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
    } catch (err) {
      console.error("Error toggling blocked:", err);
      fetchData();
    } finally {
      setActionLoadingId(null);
    }
  }

  // Delete task
  async function handleDeleteTask(taskId: string) {
    if (!confirm("Are you sure you want to delete this task?")) return;
    setActionLoadingId(taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));

    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "DELETE",
        headers: { "x-devpulse-role": role },
      });
      if (!res.ok) throw new Error("Failed to delete task");
    } catch (err) {
      console.error("Error deleting task:", err);
      fetchData();
    } finally {
      setActionLoadingId(null);
    }
  }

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

  function openCreateModal(status: string) {
    setModalDefaultStatus(status);
    setIsModalOpen(true);
  }

  // Open detail modal with strict RBAC access guard
  function handleOpenDetail(task: Task) {
    const currentDev = loggedInDeveloper || activeDeveloper;
    if (
      isDeveloper &&
      (!currentDev || task.assignee?.trim().toLowerCase() !== currentDev.trim().toLowerCase())
    ) {
      alert("Access Denied: You can only view and open tasks assigned to you.");
      return;
    }
    setSelectedTask(task);
    setIsDetailModalOpen(true);
  }

  function handleTaskUpdated(updatedTask: Task) {
    setTasks((prev) =>
      prev.map((t) => (t.id === updatedTask.id ? updatedTask : t))
    );
    setSelectedTask(updatedTask);
  }

  // Dynamically extract unique assignees from tasks in SQLite (case-insensitive deduplication)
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

  // Filter tasks by project & assignee (excluding backlog items)
  const sprintTasks = useMemo(() => {
    let list = tasks.filter((t) => t.status !== "BACKLOG");
    if (projectFilter !== "ALL") {
      list = list.filter((t) => t.projectId === projectFilter);
    }
    if (isDeveloper) {
      if (!loggedInDeveloper) return [];
      const targetDev = loggedInDeveloper.trim().toLowerCase();
      list = list.filter((t) => t.assignee?.trim().toLowerCase() === targetDev);
    } else if (assigneeFilter !== "ALL") {
      list = list.filter((t) =>
        assigneeFilter === "UNASSIGNED" ? !t.assignee : t.assignee === assigneeFilter
      );
    }
    return list;
  }, [tasks, projectFilter, assigneeFilter, isDeveloper, loggedInDeveloper]);

  if (isLoading) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center gap-3 text-zinc-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
        <p className="text-xs font-mono tracking-wide">Loading Sprint Board...</p>
      </div>
    );
  }

  // Developer Login Gate (When in developer mode and not logged in)
  if (isDeveloper && !loggedInDeveloper) {
    return <DeveloperLoginCard />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-zinc-800/80">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <Kanban className="w-6 h-6 text-indigo-400" />
              Sprint Kanban Board
            </h1>
            <button
              onClick={fetchData}
              title="Refresh"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 border border-transparent hover:border-zinc-800 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Interactive 4-column delivery board with mandatory fixed deadlines and proof-of-work verification.
          </p>
        </div>

        {/* Project Filter, Assignee Filter & New Task CTA */}
        <div className="flex flex-wrap items-center gap-2.5">
          {projects.length > 0 && (
            <div className="flex items-center gap-2 bg-[#111114]/90 border border-zinc-800 rounded-xl px-3 py-1.5">
              <Filter className="w-3.5 h-3.5 text-zinc-500" />
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="bg-transparent text-xs font-medium text-zinc-200 focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isManager && (
            <div className="flex items-center gap-2 bg-[#111114]/90 border border-zinc-800 rounded-xl px-3 py-1.5">
              <select
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
                className="bg-transparent text-xs font-medium text-zinc-200 focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Assignees</option>
                {dynamicAssignees.map((dev) => (
                  <option key={dev} value={dev}>
                    {dev}
                  </option>
                ))}
                <option value="UNASSIGNED">Unassigned</option>
              </select>
            </div>
          )}

          {isManager && (
            <button
              onClick={() => openCreateModal("TODO")}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/20 transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Task
            </button>
          )}
        </div>
      </div>

      {/* Developer Banner */}
      {isDeveloper && (
        <div className="relative overflow-hidden bg-[#111114]/85 backdrop-blur-md border border-zinc-800/80 rounded-2xl p-3.5 px-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs text-emerald-300">
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-500/60 to-transparent" />
          <div className="flex items-center gap-2.5">
            <Code2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-zinc-300">
              Developer Board — Signed in as <strong className="text-white">{loggedInDeveloper}</strong>. Drag cards across columns or submit proof-of-work links.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(true)}
              className="px-2.5 py-1 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 font-medium flex items-center gap-1 transition-all cursor-pointer text-xs"
              title="Change your developer password"
            >
              <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
              <span>Change Password</span>
            </button>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-950 border border-zinc-800 text-emerald-300 text-xs font-medium tabular-nums">
              <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {loggedInDeveloper} ({sprintTasks.length} tasks)
              </span>
            </span>
            <button
              type="button"
              onClick={logoutDeveloper}
              className="px-2.5 py-1 rounded-full bg-zinc-950 hover:bg-rose-500/15 border border-zinc-800 hover:border-rose-500/30 text-zinc-300 hover:text-rose-300 text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
              title="Sign out of developer session"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-400" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}

      {/* Kanban Columns Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-start">
        {COLUMNS.map((col, colIdx) => {
          const colTasks = sprintTasks.filter((t) => t.status === col.id);
          const colPoints = colTasks.reduce((sum, t) => sum + t.storyPoints, 0);

          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverColumn !== col.id) setDragOverColumn(col.id);
              }}
              onDragLeave={() => {
                if (dragOverColumn === col.id) setDragOverColumn(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverColumn(null);
                const droppedId = e.dataTransfer.getData("text/plain") || draggedTaskId;
                setDraggedTaskId(null);
                if (droppedId) {
                  handleMoveStatus(droppedId, col.id);
                }
              }}
              className={`rounded-2xl border backdrop-blur-md p-4 flex flex-col min-h-[580px] shadow-sm transition-all ${
                dragOverColumn === col.id
                  ? "border-indigo-400 bg-indigo-500/[0.06] ring-2 ring-indigo-500/30"
                  : col.color
              }`}
            >
              {/* Column Header with Total Points */}
              <div className="flex items-center justify-between pb-3 border-b border-zinc-800/80 mb-3.5">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${col.badge}`} />
                  <h3 className="text-xs font-bold text-white tracking-wider uppercase">
                    {col.label}
                  </h3>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 font-mono tabular-nums text-zinc-300">
                    {colTasks.length}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-mono tabular-nums font-semibold text-sky-300 bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded-full">
                    {colPoints} pts
                  </span>
                  {isManager && (
                    <button
                      onClick={() => openCreateModal(col.id)}
                      title={`Add task to ${col.label}`}
                      className="p-1 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Cards Container */}
              <div className="space-y-3 flex-1 overflow-y-auto">
                {colTasks.length === 0 ? (
                  <div className="h-32 border border-dashed border-zinc-800 rounded-xl flex flex-col items-center justify-center text-zinc-500 text-xs">
                    <span>No tasks in {col.label}</span>
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const isBusy = actionLoadingId === task.id;
                    const currentDev = loggedInDeveloper || activeDeveloper;
                    const isTaskOwner = isManager || (isDeveloper && Boolean(currentDev && task.assignee?.trim().toLowerCase() === currentDev.trim().toLowerCase()));

                    return (
                      <div
                        key={task.id}
                        draggable={isTaskOwner}
                        onDragStart={(e) => {
                          if (!isTaskOwner) return;
                          setDraggedTaskId(task.id);
                          e.dataTransfer.setData("text/plain", task.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDragOverColumn(null);
                        }}
                        className={`rounded-xl bg-[#111114]/90 backdrop-blur-md border p-4 shadow-sm transition-all hover:border-zinc-700 ${
                          isTaskOwner ? "cursor-grab active:cursor-grabbing" : ""
                        } ${
                          draggedTaskId === task.id ? "opacity-50 ring-2 ring-indigo-500/50" : ""
                        } ${
                          task.isBlocked
                            ? "border-rose-500/50 ring-1 ring-rose-500/20"
                            : "border-zinc-800/80"
                        }`}
                      >
                        {/* Top card bar: Code, Project & Priority */}
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              onClick={() => handleOpenDetail(task)}
                              className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/25 cursor-pointer hover:border-indigo-400/50 shrink-0"
                              title="View Task Process & Progress"
                            >
                              {task.code}
                            </span>
                            {task.project?.name && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-800 truncate max-w-[125px]">
                                <FolderKanban className="w-2.5 h-2.5 text-indigo-400 shrink-0" />
                                <span className="truncate">{task.project.name}</span>
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                              task.priority === "URGENT"
                                ? "bg-rose-500/15 text-rose-300 border border-rose-500/25"
                                : task.priority === "HIGH"
                                ? "bg-amber-500/15 text-amber-300 border border-amber-500/25"
                                : "bg-zinc-900 text-zinc-400 border border-zinc-800"
                            }`}
                          >
                            {task.priority}
                          </span>
                        </div>

                        {/* Blocked Alert Banner if isBlocked */}
                        {task.isBlocked && (
                          <div className="mb-2.5 p-2 rounded-lg bg-rose-500/15 border border-rose-500/25 text-rose-300 text-[11px] flex items-center gap-1.5 font-medium">
                            <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            <span>Impediment: Task is blocked</span>
                          </div>
                        )}

                        {/* Title & Description */}
                        <h4
                          onClick={() => handleOpenDetail(task)}
                          className="text-sm font-semibold tracking-tight text-white leading-snug mb-1 cursor-pointer hover:text-indigo-300 transition-colors"
                          title="Click to view SDLC Process & Standup Log"
                        >
                          {task.title}
                        </h4>
                        {task.description && (
                          <p className="text-xs text-zinc-400 line-clamp-2 mb-3">
                            {task.description}
                          </p>
                        )}

                        {(() => {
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
                          const showProofSection =
                            task.status === "DONE" ||
                            task.status === "IN_REVIEW" ||
                            Boolean(task.gitRepoLink) ||
                            Boolean(task.demoLink) ||
                            isDeveloper;
                          if (!timeStatus.hasDeadline && !showProofSection) return null;

                          return (
                            <div className="pt-2.5 mt-2 border-t border-zinc-800/80 mb-3 space-y-2">
                              {/* Row 1: Compact Deadline & Single Consolidated Countdown Pill */}
                              {timeStatus.hasDeadline && (
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <div
                                    className="flex items-center gap-1 text-[10px] text-zinc-300 whitespace-nowrap"
                                    title={
                                      timeStatus.assignedLabel
                                        ? `Assigned: ${timeStatus.assignedLabel}`
                                        : undefined
                                    }
                                  >
                                    <Calendar className="w-3 h-3 text-indigo-400 shrink-0" />
                                    <span className="text-zinc-500">Deadline:</span>
                                    <span className="font-mono tabular-nums font-medium text-zinc-100">
                                      {timeStatus.dueLabel}
                                    </span>
                                  </div>
                                  {countdownText && (
                                    <span
                                      className={`inline-flex items-center gap-1 text-[10px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${timeStatus.badgeClasses}`}
                                    >
                                      <Clock className="w-3 h-3 shrink-0" />
                                      <span>{countdownText}</span>
                                    </span>
                                  )}
                                </div>
                              )}

                              {/* Row 2: Full-width Submit Proof of Work button OR Side-by-Side GitHub & Demo links */}
                              {(task.status === "DONE" ||
                                task.status === "IN_REVIEW" ||
                                hasSubmittedLinks) ? (
                                <div className="space-y-1.5">
                                  <div className="grid grid-cols-2 gap-1.5">
                                    {task.gitRepoLink ? (
                                      <a
                                        href={task.gitRepoLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="inline-flex items-center justify-center gap-1 text-[11px] font-medium px-2 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-indigo-300 border border-zinc-800 hover:border-zinc-700 transition-colors whitespace-nowrap"
                                      >
                                        <GitBranch className="w-3 h-3 shrink-0" />
                                        <span>GitHub</span>
                                        <ExternalLink className="w-2.5 h-2.5 opacity-70 shrink-0" />
                                      </a>
                                    ) : (
                                      <span className="inline-flex items-center justify-center text-[10px] px-2 py-1.5 rounded-lg bg-zinc-950 text-zinc-500 border border-zinc-800/80 whitespace-nowrap">
                                        No GitHub
                                      </span>
                                    )}

                                    {task.demoLink ? (
                                      <a
                                        href={task.demoLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="inline-flex items-center justify-center gap-1 text-[11px] font-medium px-2 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-emerald-300 border border-zinc-800 hover:border-zinc-700 transition-colors whitespace-nowrap"
                                      >
                                        <Globe className="w-3 h-3 shrink-0" />
                                        <span>Demo</span>
                                        <ExternalLink className="w-2.5 h-2.5 opacity-70 shrink-0" />
                                      </a>
                                    ) : (
                                      <span className="inline-flex items-center justify-center text-[10px] px-2 py-1.5 rounded-lg bg-zinc-950 text-zinc-500 border border-zinc-800/80 whitespace-nowrap">
                                        No Demo
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center justify-between gap-1.5">
                                    <span
                                      className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                                        task.isVerified
                                          ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                                          : "bg-amber-500/10 text-amber-300 border-amber-500/25"
                                      }`}
                                    >
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full ${
                                          task.isVerified
                                            ? "bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.8)]"
                                            : "bg-amber-400 shadow-[0_0_6px_rgba(245,158,11,0.8)]"
                                        }`}
                                      />
                                      {task.isVerified ? "Verified by PM" : "Pending PM Verification"}
                                    </span>

                                    {isDeveloper && !task.isVerified && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openProofModal(
                                            task,
                                            task.status === "IN_REVIEW" ? "IN_REVIEW" : "DONE"
                                          );
                                        }}
                                        className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 hover:border-zinc-700 transition-colors whitespace-nowrap cursor-pointer"
                                      >
                                        Edit Links
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                isDeveloper &&
                                (task.status === "TODO" || task.status === "IN_PROGRESS") && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openProofModal(task, "DONE");
                                    }}
                                    title="Proof of Work Required: GitHub + Demo Link"
                                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Submit Proof of Work</span>
                                  </button>
                                )
                              )}

                              {isManager && task.status === "DONE" && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                  {!task.isVerified && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleVerifyTask(task.id, "APPROVE");
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                                    >
                                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                                      <span>Approve &amp; Verify</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleVerifyTask(task.id, "REJECT");
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25 text-[10px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                                  >
                                    <RotateCcw className="w-3 h-3 shrink-0" />
                                    <span>Request Revision</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Footer info: Points & Assignee (PM inline reassignable with Fixed Time modal) */}
                        <div className="flex items-center justify-between gap-2 text-xs pt-2.5 border-t border-zinc-800/80 mb-3">
                          <span className="font-mono tabular-nums text-[11px] px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 font-medium shrink-0">
                            {task.storyPoints} pts
                          </span>
                          {isManager ? (
                            <select
                              value={task.assignee || ""}
                              disabled={isBusy}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => handleAssigneeChange(task.id, e.target.value)}
                              title="Assign developer & set fixed deadline (PM only)"
                              className="text-[11px] bg-zinc-950 border border-zinc-800 hover:border-zinc-700 rounded-md px-2 py-1 text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer max-w-[140px]"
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
                            <span className="text-zinc-400 text-[11px] flex items-center gap-1.5">
                              {task.assignee ? (
                                <>
                                  <span className="font-medium text-zinc-300">{task.assignee}</span>
                                  {isDeveloper && task.assignee === activeDeveloper && (
                                    <span className="text-[9px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 px-1.5 py-0.5 rounded-full font-semibold">
                                      You
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="italic text-zinc-500">Unassigned</span>
                              )}
                            </span>
                          )}
                        </div>

                        {/* Bottom Actions: Move Left / Right & Direct Status Switch & Tools */}
                        <div className="flex items-center justify-between gap-1 pt-2 border-t border-zinc-800/60">
                          {isDeveloper && !isTaskOwner ? (
                            <div className="w-full flex items-center justify-center py-0.5">
                              <span
                                title={`Assigned to ${task.assignee || "another team member"}. Read-only.`}
                                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-400 text-[11px] font-mono select-none"
                              >
                                <Lock className="w-3 h-3 text-zinc-500" />
                                <span>Assigned to {task.assignee || "Unassigned"}</span>
                              </span>
                            </div>
                          ) : (
                            <>
                              {/* Previous Column button */}
                              {colIdx > 0 ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleMoveStatus(task.id, COLUMNS[colIdx - 1].id)}
                                  title={`Move to ${COLUMNS[colIdx - 1].label}`}
                                  className="px-2 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 hover:border-zinc-700 text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <ChevronLeft className="w-3 h-3" />
                                  {COLUMNS[colIdx - 1].label}
                                </button>
                              ) : (
                                <div />
                              )}

                              {/* Quick Standup Log, Toggle Blocked & Delete */}
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenDetail(task)}
                                  title="View SDLC Process & Standup Log"
                                  className="p-1.5 rounded-md text-zinc-500 hover:text-indigo-400 hover:bg-zinc-800/80 transition-colors cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleToggleBlocked(task)}
                                  title={task.isBlocked ? "Unblock Task" : "Mark as Blocked"}
                                  className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                                    task.isBlocked
                                      ? "text-rose-400 hover:bg-rose-500/15"
                                      : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/80"
                                  }`}
                                >
                                  {task.isBlocked ? (
                                    <ShieldAlert className="w-3.5 h-3.5" />
                                  ) : (
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                  )}
                                </button>

                                {isManager && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDeleteTask(task.id)}
                                    title="Delete Task"
                                    className="p-1.5 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>

                              {/* Next Column button */}
                              {colIdx < COLUMNS.length - 1 ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleMoveStatus(task.id, COLUMNS[colIdx + 1].id)}
                                  title={`Move to ${COLUMNS[colIdx + 1].label}`}
                                  className="px-2 py-1 rounded-md bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  {COLUMNS[colIdx + 1].label}
                                  <ChevronRight className="w-3 h-3" />
                                </button>
                              ) : (
                                <div />
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Task Creation Modal */}
      <TaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onTaskCreated={handleTaskCreated}
        projects={projects}
        defaultStatus={modalDefaultStatus}
        existingAssignees={dynamicAssignees}
      />

      {/* Task Process & Standup Log Modal */}
      <TaskDetailModal
        task={selectedTask}
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        onTaskUpdated={handleTaskUpdated}
      />

      {/* Developer Password Rotation Modal */}
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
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
