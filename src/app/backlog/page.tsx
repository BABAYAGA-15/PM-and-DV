"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  ShieldAlert,
  ShieldCheck,
  ListTodo,
  ArrowRight,
  Loader2,
  RefreshCw,
  Search,
  Calendar,
  ChevronDown,
  ChevronUp,
  FileText,
  Clock,
  FolderKanban,
} from "lucide-react";
import { TaskModal, ProjectOption } from "@/components/TaskModal";
import { TaskDetailModal } from "@/components/TaskDetailModal";
import { useRole } from "@/context/RoleContext";
import { getDeadlineStatus } from "@/lib/time-allocation";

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

interface Sprint {
  id: string;
  name: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  tasks?: Task[];
}

export default function BacklogPage() {
  const router = useRouter();
  const {
    role,
    isManager,
    isDeveloper,
    isAuthLoading,
    developers,
    addDeveloper,
    syncDevelopersFromTasks,
  } = useRole();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");
  const [collapsedSprints, setCollapsedSprints] = useState<Record<string, boolean>>({});
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Strict Route Protection: Redirect Developers immediately away from /backlog
  useEffect(() => {
    if (!isAuthLoading && isDeveloper) {
      router.replace("/");
    }
  }, [isAuthLoading, isDeveloper, router]);

  async function fetchData() {
    if (!isManager) return;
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
      console.error("Failed to load backlog:", err);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (!isAuthLoading && isManager) {
      fetchData();
    }
  }, [isAuthLoading, isManager]);

  const activeSprint = sprints.find((s) => s.status === "ACTIVE") || sprints[sprints.length - 1];

  // Move task to active sprint TODO (Project Manager only)
  async function handleMoveToActiveSprint(taskId: string) {
    if (!isManager || !activeSprint) return;
    setActionLoadingId(taskId);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, status: "TODO", sprintId: activeSprint.id } : t
      )
    );

    try {
      const res = await fetch("/api/backlog", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-devpulse-role": role },
        body: JSON.stringify({
          taskId,
          sprintId: activeSprint.id,
        }),
      });
      if (!res.ok) throw new Error("Failed to assign to active sprint");
      const updated = await res.json();
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    } catch (err) {
      console.error("Error assigning to sprint:", err);
      fetchData();
    } finally {
      setActionLoadingId(null);
    }
  }

  // Toggle blocked
  async function handleToggleBlocked(task: Task) {
    if (!isManager) return;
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
      if (!res.ok) throw new Error("Failed to toggle blocked");
    } catch (err) {
      console.error(err);
      fetchData();
    } finally {
      setActionLoadingId(null);
    }
  }

  // Delete task
  async function handleDeleteTask(taskId: string) {
    if (!isManager) return;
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
      console.error(err);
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

  function toggleSprintCollapse(sprintId: string) {
    setCollapsedSprints((prev) => ({ ...prev, [sprintId]: !prev[sprintId] }));
  }

  function handleOpenDetail(task: Task) {
    setSelectedTask(task);
    setIsDetailModalOpen(true);
  }

  function handleTaskUpdated(updatedTask: Task) {
    setTasks((prev) =>
      prev.map((t) => (t.id === updatedTask.id ? updatedTask : t))
    );
    setSelectedTask(updatedTask);
  }

  // Dynamically extract unique assignees from tasks in SQLite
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

  // Filter tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchesSearch =
        searchQuery === "" ||
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.project?.name && t.project.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (t.assignee && t.assignee.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesProject = projectFilter === "ALL" || t.projectId === projectFilter;
      const matchesPriority = priorityFilter === "ALL" || t.priority === priorityFilter;
      const matchesAssignee =
        assigneeFilter === "ALL"
          ? true
          : assigneeFilter === "UNASSIGNED"
          ? !t.assignee
          : t.assignee === assigneeFilter;

      return matchesSearch && matchesProject && matchesPriority && matchesAssignee;
    });
  }, [tasks, searchQuery, projectFilter, priorityFilter, assigneeFilter]);

  // Group tasks by Unassigned Backlog vs Sprints
  const unassignedBacklogTasks = useMemo(() => {
    return filteredTasks.filter((t) => !t.sprintId || t.status === "BACKLOG");
  }, [filteredTasks]);

  const sprintGroups = useMemo(() => {
    const sortedSprints = [...sprints].sort((a, b) => {
      if (a.status === "ACTIVE") return -1;
      if (b.status === "ACTIVE") return 1;
      return 0;
    });

    return sortedSprints.map((sprint) => {
      const sprintTasks = filteredTasks.filter(
        (t) => t.sprintId === sprint.id && t.status !== "BACKLOG"
      );
      const totalPoints = sprintTasks.reduce((sum, t) => sum + t.storyPoints, 0);
      const donePoints = sprintTasks
        .filter((t) => t.status === "DONE")
        .reduce((sum, t) => sum + t.storyPoints, 0);

      return {
        sprint,
        tasks: sprintTasks,
        totalPoints,
        donePoints,
      };
    });
  }, [sprints, filteredTasks]);

  const totalBacklogPoints = unassignedBacklogTasks.reduce((sum, t) => sum + t.storyPoints, 0);

  // Prevent rendering Backlog UI for non-managers / during redirect
  if (isAuthLoading || !isManager) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center gap-3 text-zinc-400">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
        <p className="text-sm">Loading Agile Backlog...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-800/80">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <ListTodo className="w-6 h-6 text-indigo-400" />
              Agile Product Backlog & Sprint Planning
            </h1>
            <button
              onClick={fetchData}
              title="Refresh"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-transparent hover:border-zinc-800 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-zinc-400 mt-1.5">
            Project Manager exclusive workspace: prioritize backlog stories, assign fixed deadlines, and plan sprint iterations.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 shadow-[0_0_20px_rgba(99,102,241,0.25)] transition-all hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Task
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#111114]/90 backdrop-blur-md border border-zinc-800/80 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search backlog items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500/60 w-52 sm:w-64 transition-all"
            />
          </div>

          {/* Project Filter */}
          {projects.length > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <span>Project:</span>
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-xs text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer"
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

          {/* Priority Filter */}
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <span>Priority:</span>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-xs text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer"
            >
              <option value="ALL">All Priorities</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>

          {/* Dynamic Assignee Filter */}
          <div className="flex items-center gap-1.5 text-xs text-zinc-400">
            <span>Assignee:</span>
            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-xs text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 cursor-pointer"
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
        </div>

        {/* Quick summary badge */}
        <div className="flex items-center gap-3 text-xs text-zinc-400">
          <span>Active Sprint: <strong className="text-emerald-400 font-semibold">{activeSprint ? activeSprint.name : "None"}</strong></span>
          <span className="text-zinc-700">•</span>
          <span>Backlog: <strong className="text-indigo-400 font-mono tabular-nums">{unassignedBacklogTasks.length} tasks ({totalBacklogPoints} pts)</strong></span>
        </div>
      </div>

      {/* SECTION 1: Unassigned Product Backlog */}
      <div className="bg-[#111114]/90 backdrop-blur-md border border-zinc-800/80 rounded-xl overflow-hidden shadow-lg">
        <div className="p-4 bg-zinc-950/70 border-b border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-indigo-400 shadow-[0_0_8px_rgba(99,102,241,0.8)]" />
            <h2 className="text-base font-bold text-white tracking-tight">
              Unassigned Product Backlog
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/25 font-mono tabular-nums">
              {unassignedBacklogTasks.length} tasks
            </span>
            <span className="text-xs text-zinc-400 font-mono tabular-nums">
              ({totalBacklogPoints} pts)
            </span>
          </div>

          <div className="text-xs text-zinc-400">
            Click <span className="text-indigo-300 font-medium">&quot;Move to Active Sprint&quot;</span> to promote to {activeSprint?.name.split(" - ")[0] || "Active Sprint"}
          </div>
        </div>

        <div className="divide-y divide-zinc-800/60">
          {unassignedBacklogTasks.length === 0 ? (
            <div className="py-12 text-center text-zinc-500 text-xs">
              No unassigned backlog tasks matching filters. Click &quot;+ New Task&quot; to create one.
            </div>
          ) : (
            unassignedBacklogTasks.map((task) => {
              const isBusy = actionLoadingId === task.id;

              return (
                <div
                  key={task.id}
                  className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between hover:bg-zinc-900/70 transition-colors gap-4 ${
                    task.isBlocked ? "bg-rose-950/15" : ""
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <span
                      onClick={() => handleOpenDetail(task)}
                      className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-indigo-400 shrink-0 cursor-pointer hover:border-indigo-500/40 transition-colors"
                      title="View Task Process & Standup Log"
                    >
                      {task.code}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          onClick={() => handleOpenDetail(task)}
                          className="text-sm font-semibold text-zinc-100 cursor-pointer hover:text-indigo-300 transition-colors"
                          title="View Task Process & Standup Log"
                        >
                          {task.title}
                        </span>
                        {task.project?.name && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md bg-zinc-900 text-indigo-300 border border-zinc-800">
                            <FolderKanban className="w-3 h-3 text-indigo-400 shrink-0" />
                            {task.project.name}
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            task.priority === "URGENT"
                              ? "bg-rose-500/10 text-rose-300 border-rose-500/25"
                              : task.priority === "HIGH"
                              ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                              : "bg-zinc-900 text-zinc-400 border-zinc-800"
                          }`}
                        >
                          {task.priority}
                        </span>
                        {task.isBlocked && (
                          <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/25 font-medium">
                            <ShieldAlert className="w-3 h-3 text-rose-400" /> Blocked
                          </span>
                        )}
                      </div>
                      {task.description && (
                        <p className="text-xs text-zinc-400 line-clamp-1 mt-1">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center flex-wrap">
                    {(() => {
                      const timeStatus = getDeadlineStatus(
                        task.allocatedHours,
                        task.dueDate,
                        task.submittedAt,
                        task.status,
                        task.assignedAt || task.createdAt
                      );
                      if (!timeStatus.hasDeadline) return null;
                      return (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {timeStatus.assignedLabel && (
                            <span className="text-[10px] font-mono tabular-nums font-medium px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-800 whitespace-nowrap">
                              Assigned: {timeStatus.assignedLabel}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-mono tabular-nums font-semibold px-2.5 py-0.5 rounded-full border whitespace-nowrap ${timeStatus.badgeClasses}`}
                            title={timeStatus.dueLabel ? `Fixed Deadline: ${timeStatus.dueLabel}` : "Manager-assigned deadline"}
                          >
                            <Clock className="w-3 h-3 shrink-0" />
                            {timeStatus.dueLabel && <span>Deadline: {timeStatus.dueLabel}</span>}
                            {timeStatus.durationLabel && <span>• {timeStatus.durationLabel}</span>}
                            {timeStatus.remainingLabel && <span>• {timeStatus.remainingLabel}</span>}
                          </span>
                        </div>
                      );
                    })()}
                    <span className="font-mono tabular-nums text-xs px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 font-medium whitespace-nowrap">
                      {task.storyPoints} pts
                    </span>

                    <span className="text-xs text-zinc-300 whitespace-nowrap">
                      {task.assignee ? task.assignee : <span className="italic text-zinc-500">Unassigned</span>}
                    </span>

                    {/* Move to Active Sprint Button */}
                    {activeSprint && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleMoveToActiveSprint(task.id)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer"
                      >
                        <span>Move to Active Sprint (TODO)</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* Open Process & Standup Modal */}
                    <button
                      type="button"
                      onClick={() => handleOpenDetail(task)}
                      title="View SDLC Process & Standup Log"
                      className="p-1.5 rounded-md text-xs text-zinc-500 hover:text-indigo-400 hover:bg-zinc-800/80 transition-colors cursor-pointer"
                    >
                      <FileText className="w-4 h-4" />
                    </button>

                    {/* Toggle Blocked */}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleBlocked(task)}
                      title={task.isBlocked ? "Unblock Task" : "Block Task"}
                      className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                        task.isBlocked
                          ? "text-rose-400 bg-rose-500/10 border border-rose-500/25"
                          : "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/80"
                      }`}
                    >
                      {task.isBlocked ? (
                        <ShieldAlert className="w-4 h-4" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" />
                      )}
                    </button>

                    {/* Delete */}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteTask(task.id)}
                      title="Delete task"
                      className="p-1.5 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* SECTION 2: Sprints Groups */}
      <div className="space-y-4 pt-2">
        <h2 className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
          <Calendar className="w-5 h-5 text-indigo-400" />
          Sprint Iterations
        </h2>

        {sprintGroups.map(({ sprint, tasks: sTasks, totalPoints, donePoints }) => {
          const isActive = sprint.status === "ACTIVE";
          const isCollapsed = collapsedSprints[sprint.id] ?? (!isActive && sprint.status === "COMPLETED");

          return (
            <div
              key={sprint.id}
              className={`rounded-xl border overflow-hidden transition-all backdrop-blur-md ${
                isActive
                  ? "bg-[#111114]/90 border-indigo-500/35"
                  : "bg-[#111114]/60 border-zinc-800/80"
              }`}
            >
              {/* Sprint Header */}
              <div
                onClick={() => toggleSprintCollapse(sprint.id)}
                className="p-4 bg-zinc-950/60 cursor-pointer flex items-center justify-between select-none hover:bg-zinc-950/90 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider border ${
                      isActive
                        ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                        : "bg-zinc-900 text-zinc-400 border-zinc-800"
                    }`}
                  >
                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
                    )}
                    {sprint.status}
                  </span>
                  <h3 className="text-sm font-semibold text-white tracking-tight">
                    {sprint.name}
                  </h3>
                  <span className="text-xs text-zinc-400 font-mono tabular-nums">
                    ({sTasks.length} tasks • {donePoints}/{totalPoints} pts done)
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {/* Mini Progress Bar */}
                  <div className="hidden sm:block w-32 bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isActive ? "bg-indigo-500" : "bg-emerald-500"
                      }`}
                      style={{
                        width: totalPoints > 0 ? `${(donePoints / totalPoints) * 100}%` : "0%",
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    className="p-1 rounded text-zinc-400 hover:text-white"
                  >
                    {isCollapsed ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronUp className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Sprint Tasks List */}
              {!isCollapsed && (
                <div className="divide-y divide-zinc-800/60 bg-zinc-950/20">
                  {sTasks.length === 0 ? (
                    <div className="py-6 text-center text-zinc-500 text-xs">
                      No tasks assigned to this sprint matching current filters.
                    </div>
                  ) : (
                    sTasks.map((task) => (
                      <div
                        key={task.id}
                        onClick={() => handleOpenDetail(task)}
                        className="p-4 px-5 flex flex-col sm:flex-row sm:items-center justify-between hover:bg-zinc-900/60 transition-colors gap-3 cursor-pointer group"
                      >
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-indigo-400 font-medium group-hover:border-indigo-500/40 transition-colors">
                            {task.code}
                          </span>
                          <span className="text-sm text-zinc-100 font-medium group-hover:text-indigo-200 transition-colors">
                            {task.title}
                          </span>
                          {task.project?.name && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md bg-zinc-900 text-indigo-300 border border-zinc-800">
                              <FolderKanban className="w-2.5 h-2.5 text-indigo-400 shrink-0" />
                              {task.project.name}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1.5 text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                              task.status === "DONE"
                                ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                                : task.status === "IN_PROGRESS"
                                ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/25"
                                : task.status === "IN_REVIEW"
                                ? "bg-amber-500/10 text-amber-300 border-amber-500/25"
                                : "bg-zinc-900 text-zinc-300 border-zinc-800"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                task.status === "DONE"
                                  ? "bg-emerald-400"
                                  : task.status === "IN_PROGRESS"
                                  ? "bg-indigo-400"
                                  : task.status === "IN_REVIEW"
                                  ? "bg-amber-400"
                                  : "bg-zinc-400"
                              }`}
                            />
                            {task.status}
                          </span>
                          {task.isBlocked && (
                            <span className="text-[10px] text-rose-300 bg-rose-500/10 border border-rose-500/25 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <ShieldAlert className="w-2.5 h-2.5" /> Blocked
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs self-end sm:self-center flex-wrap">
                          {(() => {
                            const timeStatus = getDeadlineStatus(
                              task.allocatedHours,
                              task.dueDate,
                              task.submittedAt,
                              task.status,
                              task.assignedAt || task.createdAt
                            );
                            if (!timeStatus.hasDeadline) return null;
                            return (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {timeStatus.assignedLabel && (
                                  <span className="text-[10px] font-mono tabular-nums font-medium px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-800 whitespace-nowrap">
                                    Assigned: {timeStatus.assignedLabel}
                                  </span>
                                )}
                                <span
                                  className={`inline-flex items-center gap-1 text-[10px] font-mono tabular-nums font-semibold px-2.5 py-0.5 rounded-full border whitespace-nowrap ${timeStatus.badgeClasses}`}
                                  title={timeStatus.dueLabel ? `Fixed Deadline: ${timeStatus.dueLabel}` : "Manager-assigned deadline"}
                                >
                                  <Clock className="w-3 h-3 shrink-0" />
                                  {timeStatus.dueLabel && <span>Deadline: {timeStatus.dueLabel}</span>}
                                  {timeStatus.durationLabel && <span>• {timeStatus.durationLabel}</span>}
                                  {timeStatus.remainingLabel && <span>• {timeStatus.remainingLabel}</span>}
                                </span>
                              </div>
                            );
                          })()}
                          <span className="font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                            {task.storyPoints} pts
                          </span>
                          <span className="text-zinc-400 whitespace-nowrap">
                            {task.assignee ?? "—"}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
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
        defaultStatus="BACKLOG"
        existingAssignees={dynamicAssignees}
      />

      {/* Task Process & Standup Log Modal */}
      <TaskDetailModal
        task={selectedTask}
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        onTaskUpdated={handleTaskUpdated}
      />
    </div>
  );
}
