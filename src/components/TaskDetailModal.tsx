"use client";

import { useState, useEffect } from "react";
import {
  X,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Calendar,
  User,
  Kanban,
  FileText,
  Save,
  Loader2,
  Check,
  Activity,
  Layers,
  ArrowRight,
  Lock,
  GitBranch,
  Globe,
  ExternalLink,
  RotateCcw,
  FolderKanban,
} from "lucide-react";
import { useRole } from "@/context/RoleContext";
import { ProofOfWorkModal } from "@/components/ProofOfWorkModal";
import { AssignDeveloperModal } from "@/components/AssignDeveloperModal";
import { FixedTimeAllocator } from "@/components/FixedTimeAllocator";
import {
  getDeadlineStatus,
  isValidGitHubUrl,
  isValidHttpsUrl,
  toDateTimeLocalValue,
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

interface TaskDetailModalProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  onTaskUpdated: (updatedTask: Task) => void;
}

const SDLC_STEPS = [
  { id: "BACKLOG", label: "Backlog", percentage: 0 },
  { id: "TODO", label: "To Do", percentage: 25 },
  { id: "IN_PROGRESS", label: "In Progress", percentage: 50 },
  { id: "IN_REVIEW", label: "In Review", percentage: 75 },
  { id: "DONE", label: "Done", percentage: 100 },
];

export function TaskDetailModal({
  task,
  isOpen,
  onClose,
  onTaskUpdated,
}: TaskDetailModalProps) {
  const {
    role,
    isManager,
    isDeveloper,
    loggedInDeveloper,
    activeDeveloper,
    developers,
    addDeveloper,
    syncDevelopersFromTasks,
  } = useRole();
  const [notes, setNotes] = useState("");
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [descriptionInput, setDescriptionInput] = useState("");
  const [isSavingDescription, setIsSavingDescription] = useState(false);
  const [descSaveSuccess, setDescSaveSuccess] = useState(false);
  const [managerReviewInput, setManagerReviewInput] = useState("");
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [reviewSaveSuccess, setReviewSaveSuccess] = useState(false);
  const [isStatusChanging, setIsStatusChanging] = useState(false);
  const [isEditingAssignee, setIsEditingAssignee] = useState(false);
  const [assigneeInput, setAssigneeInput] = useState("");
  const [isSavingAssignee, setIsSavingAssignee] = useState(false);
  const [allocatedHoursInput, setAllocatedHoursInput] = useState("");
  const [assignedAtInput, setAssignedAtInput] = useState("");
  const [dueDateInput, setDueDateInput] = useState("");
  const [isSavingTime, setIsSavingTime] = useState(false);
  const [timeSaveSuccess, setTimeSaveSuccess] = useState(false);
  const [isProofModalOpen, setIsProofModalOpen] = useState(false);
  const [proofTargetStatus, setProofTargetStatus] = useState<"DONE" | "IN_REVIEW">("DONE");
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  // Strict task ownership: PM has access, or authenticated developer for their own assigned task
  const currentDev = loggedInDeveloper || activeDeveloper;
  const canEditTask =
    isManager ||
    (isDeveloper &&
      Boolean(currentDev && task?.assignee) &&
      task?.assignee?.trim().toLowerCase() === currentDev.trim().toLowerCase());

  // RBAC Access Guard: if role === "DEVELOPER" and task is not assigned to logged-in developer, block and close
  useEffect(() => {
    if (isOpen && task && isDeveloper) {
      const isAssigned =
        Boolean(currentDev && task.assignee) &&
        task.assignee?.trim().toLowerCase() === currentDev.trim().toLowerCase();
      if (!isAssigned) {
        onClose();
      }
    }
  }, [isOpen, task, isDeveloper, currentDev, onClose]);

  useEffect(() => {
    if (task) {
      setNotes(task.progressNotes || "");
      setDescriptionInput(task.description || "");
      setManagerReviewInput(task.managerReview || "");
      setAssigneeInput(task.assignee || "");
      setAllocatedHoursInput(task.allocatedHours ? String(task.allocatedHours) : "");
      setAssignedAtInput(
        toDateTimeLocalValue(task.assignedAt || task.createdAt || new Date())
      );
      setDueDateInput(toDateTimeLocalValue(task.dueDate));
      setIsEditingAssignee(false);
      setSaveSuccess(false);
      setDescSaveSuccess(false);
      setReviewSaveSuccess(false);
      setTimeSaveSuccess(false);
    }
  }, [task]);

  if (!isOpen || !task) return null;

  // Strict RBAC render guard for developer mode
  if (
    isDeveloper &&
    (!currentDev || task.assignee?.trim().toLowerCase() !== currentDev.trim().toLowerCase())
  ) {
    return null;
  }

  const currentStepIndex = SDLC_STEPS.findIndex((s) => s.id === task.status);
  const activeStep = currentStepIndex >= 0 ? currentStepIndex : 0;
  const completionPercentage = SDLC_STEPS[activeStep]?.percentage ?? 0;

  // Format timestamps
  const createdDate = task.createdAt ? new Date(task.createdAt) : new Date();
  const updatedDate = task.updatedAt ? new Date(task.updatedAt) : new Date();

  // Calculate elapsed cycle time
  function getElapsedCycleTime() {
    const diffMs = Math.abs(updatedDate.getTime() - createdDate.getTime());
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);
    const remHours = diffHours % 24;

    if (diffDays > 0) {
      return `${diffDays}d ${remHours}h in cycle`;
    }
    if (diffHours > 0) {
      const remMins = Math.floor((diffMs / (1000 * 60)) % 60);
      return `${diffHours}h ${remMins}m in cycle`;
    }
    const diffMins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
    return `${diffMins} min cycle`;
  }

  // Save Task Description / Technical Requirements (PM Only)
  async function handleSaveDescription() {
    if (!task || !isManager) return;
    setIsSavingDescription(true);
    setDescSaveSuccess(false);

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-devpulse-role": role },
        body: JSON.stringify({ description: descriptionInput.trim() || null }),
      });

      if (!res.ok) throw new Error("Failed to save requirements");
      const updated = await res.json();
      onTaskUpdated(updated);
      setDescSaveSuccess(true);
      setTimeout(() => setDescSaveSuccess(false), 2500);
    } catch (err) {
      console.error("Save description error:", err);
      alert("Failed to save task requirements.");
    } finally {
      setIsSavingDescription(false);
    }
  }

  // Save Progress Notes (Developer Only)
  async function handleSaveNotes() {
    if (!task || !isDeveloper) return;
    setIsSavingNotes(true);
    setSaveSuccess(false);

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-devpulse-role": role },
        body: JSON.stringify({ progressNotes: notes }),
      });

      if (!res.ok) throw new Error("Failed to save progress notes");
      const updated = await res.json();
      onTaskUpdated(updated);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      console.error("Save progress notes error:", err);
      alert("Failed to save progress update. Please try again.");
    } finally {
      setIsSavingNotes(false);
    }
  }

  // Save Manager Review Feedback (PM Only)
  async function handleSaveReview() {
    if (!task || !isManager) return;
    setIsSavingReview(true);
    setReviewSaveSuccess(false);

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-devpulse-role": role },
        body: JSON.stringify({ managerReview: managerReviewInput.trim() || null }),
      });

      if (!res.ok) throw new Error("Failed to save review feedback");
      const updated = await res.json();
      onTaskUpdated(updated);
      setReviewSaveSuccess(true);
      setTimeout(() => setReviewSaveSuccess(false), 2500);
    } catch (err) {
      console.error("Save review error:", err);
      alert("Failed to save manager review feedback.");
    } finally {
      setIsSavingReview(false);
    }
  }

  // Save Custom Assignee (PM Only - requires fixed deadline if assigning to developer)
  async function handleSaveAssignee() {
    if (!task || !isManager) return;
    const trimmed = assigneeInput.trim();
    if (trimmed) {
      setIsAssignModalOpen(true);
      return;
    }

    setIsSavingAssignee(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-devpulse-role": role },
        body: JSON.stringify({ assignee: null }),
      });

      if (!res.ok) throw new Error("Failed to unassign task");
      const updated = await res.json();
      onTaskUpdated(updated);
      setIsEditingAssignee(false);
    } catch (err) {
      console.error("Save assignee error:", err);
      alert("Failed to update assignee.");
    } finally {
      setIsSavingAssignee(false);
    }
  }

  // Save Manager-Assigned Assigning Date, Fixed Deadline & Allocated Hours (PM Only)
  async function handleSaveFixedTime() {
    if (!task || !isManager) return;

    const parsedHours =
      allocatedHoursInput.trim() !== "" ? parseInt(allocatedHoursInput, 10) : NaN;
    const parsedAssignedObj = assignedAtInput ? new Date(assignedAtInput) : null;
    const parsedDueDateObj = dueDateInput ? new Date(dueDateInput) : null;

    if (!parsedAssignedObj || Number.isNaN(parsedAssignedObj.getTime())) {
      alert("A valid Assigning Date (Start Date & Time) is required.");
      return;
    }
    if (!parsedDueDateObj || Number.isNaN(parsedDueDateObj.getTime())) {
      alert("A valid Deadline Date (Fixed Due Date & Time) is required.");
      return;
    }
    if (parsedDueDateObj.getTime() <= parsedAssignedObj.getTime()) {
      alert("Deadline Date must be strictly after Assigning Date.");
      return;
    }
    if (Number.isNaN(parsedHours) || parsedHours <= 0) {
      alert("Allocated Hours must be greater than 0.");
      return;
    }

    setIsSavingTime(true);
    setTimeSaveSuccess(false);

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-devpulse-role": role },
        body: JSON.stringify({
          assignedAt: parsedAssignedObj.toISOString(),
          allocatedHours: parsedHours,
          dueDate: parsedDueDateObj.toISOString(),
        }),
      });

      const updated = await res.json();
      if (!res.ok) throw new Error(updated.error || "Failed to save fixed deadline");
      onTaskUpdated(updated);
      setTimeSaveSuccess(true);
      setTimeout(() => setTimeSaveSuccess(false), 2500);
    } catch (err: any) {
      console.error("Save fixed time error:", err);
      alert(err?.message || "Failed to save fixed time allocation.");
    } finally {
      setIsSavingTime(false);
    }
  }

  // PM Verification Action (Approve & Verify OR Request Revision)
  async function handleVerificationAction(action: "APPROVE" | "REJECT") {
    if (!task || !isManager) return;
    setIsVerifying(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-devpulse-role": role },
        body: JSON.stringify({
          action,
          managerReview: managerReviewInput.trim() || undefined,
        }),
      });
      const updated = await res.json();
      if (!res.ok) throw new Error(updated.error || "Failed to update verification state");
      onTaskUpdated(updated);
    } catch (err: any) {
      alert(err?.message || "Verification action failed.");
    } finally {
      setIsVerifying(false);
    }
  }

  // Quick switch status from pipeline step click
  async function handleStepClick(statusId: string) {
    if (!task || isStatusChanging || task.status === statusId) return;
    if (!canEditTask) return;

    const hasValidLinks =
      isValidGitHubUrl(task.gitRepoLink) && isValidHttpsUrl(task.demoLink);

    // Intercept moving to DONE or IN_REVIEW: Require Proof of Work modal
    if (
      (statusId === "DONE" || statusId === "IN_REVIEW") &&
      (statusId === "DONE" ? isDeveloper || !hasValidLinks : !hasValidLinks)
    ) {
      setProofTargetStatus(statusId as "DONE" | "IN_REVIEW");
      setIsProofModalOpen(true);
      return;
    }

    setIsStatusChanging(true);

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-devpulse-role": role },
        body: JSON.stringify({ status: statusId }),
      });

      const updated = await res.json();
      if (!res.ok) throw new Error(updated.error || "Failed to update status");
      onTaskUpdated(updated);
    } catch (err: any) {
      console.error("Pipeline status update error:", err);
      alert(err?.message || "Failed to update status.");
    } finally {
      setIsStatusChanging(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6 text-slate-100 relative max-h-[92vh] overflow-y-auto space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          type="button"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div>
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="font-mono text-sm font-bold px-2.5 py-1 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
              {task.code}
            </span>
            {task.project?.name && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                <FolderKanban className="w-3.5 h-3.5 text-indigo-400" />
                {task.project.name}
              </span>
            )}
            {task.isBlocked && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                Blocked
              </span>
            )}
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight leading-snug">
            {task.title}
          </h2>
        </div>

        {/* SECTION: Task Description / Requirements (Top Box) */}
        <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80 space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Task Description & Technical Requirements
              </h3>
            </div>
            {isDeveloper ? (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-slate-400" />
                Read-Only (Assigned by PM)
              </span>
            ) : (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">
                Project Manager Editable
              </span>
            )}
          </div>

          {isDeveloper ? (
            /* Developer Mode: Read-Only Description */
            <div className="text-xs text-slate-300 leading-relaxed bg-slate-900/60 p-3.5 rounded-lg border border-slate-800 min-h-[48px]">
              {task.description && task.description.trim().length > 0 ? (
                <p className="whitespace-pre-wrap">{task.description}</p>
              ) : (
                <p className="text-slate-500 italic">No technical requirements specified by Project Manager.</p>
              )}
            </div>
          ) : (
            /* Project Manager Mode: Editable Description with Save Requirements */
            <div className="space-y-2">
              <textarea
                rows={3}
                value={descriptionInput}
                onChange={(e) => setDescriptionInput(e.target.value)}
                placeholder="Specify technical requirements, acceptance criteria, architectural constraints, and deliverables..."
                className="w-full px-3.5 py-2.5 rounded-lg border bg-slate-900 border-slate-700/80 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 resize-none transition-all"
              />
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[11px] text-slate-500">
                  Update technical scope, architectural notes, or acceptance criteria.
                </span>
                <div className="flex items-center gap-2">
                  {descSaveSuccess && (
                    <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1 animate-in fade-in">
                      <Check className="w-3.5 h-3.5" />
                      Requirements Saved!
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={isSavingDescription}
                    onClick={handleSaveDescription}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 transition-all flex items-center gap-1.5 shadow-md shadow-indigo-600/20 active:scale-95"
                  >
                    {isSavingDescription ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        Save Requirements
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Metadata Details Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950/40 p-4 rounded-xl border border-slate-800/80 text-xs">
          <div>
            <span className="text-slate-500 block mb-1">Assignee</span>
            {isManager && isEditingAssignee ? (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  list="modal-detail-assignees"
                  value={assigneeInput}
                  onChange={(e) => setAssigneeInput(e.target.value)}
                  placeholder="Custom name..."
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 w-28"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveAssignee();
                    if (e.key === "Escape") setIsEditingAssignee(false);
                  }}
                />
                <datalist id="modal-detail-assignees">
                  {developers.map((dev) => (
                    <option key={dev} value={dev} />
                  ))}
                </datalist>
                <button
                  type="button"
                  disabled={isSavingAssignee}
                  onClick={handleSaveAssignee}
                  className="p-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white"
                  title="Save Assignee"
                >
                  <Check className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={isSavingAssignee}
                  onClick={() => setIsEditingAssignee(false)}
                  className="p-1 rounded text-slate-400 hover:text-white"
                  title="Cancel"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div
                onClick={() => {
                  if (isManager) {
                    setAssigneeInput(task.assignee || "");
                    setIsEditingAssignee(true);
                  }
                }}
                className={`flex items-center gap-1.5 font-medium text-slate-200 ${
                  isManager ? "cursor-pointer hover:text-indigo-300 transition-colors group" : ""
                }`}
                title={isManager ? "Click to edit assignee (PM only)" : `Assigned to ${task.assignee || "Unassigned"}`}
              >
                <User className="w-3.5 h-3.5 text-indigo-400" />
                <span>{task.assignee || "Unassigned"}</span>
                {isManager && (
                  <span className="text-[10px] text-slate-500 opacity-60 group-hover:opacity-100 group-hover:text-indigo-400 transition-all">
                    ✎
                  </span>
                )}
                {isDeveloper && task.assignee === activeDeveloper && (
                  <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-1 py-0.2 rounded font-semibold">
                    You
                  </span>
                )}
              </div>
            )}
          </div>

          <div>
            <span className="text-slate-500 block mb-1">Priority</span>
            <span
              className={`font-semibold ${
                task.priority === "URGENT"
                  ? "text-rose-400"
                  : task.priority === "HIGH"
                  ? "text-amber-400"
                  : "text-slate-300"
              }`}
            >
              {task.priority}
            </span>
          </div>

          <div>
            <span className="text-slate-500 block mb-1">Story Points</span>
            <div className="flex items-center gap-1.5 font-mono font-semibold text-sky-400">
              <Kanban className="w-3.5 h-3.5" />
              <span>{task.storyPoints} pts</span>
            </div>
          </div>

          <div>
            <span className="text-slate-500 block mb-1">Project</span>
            <span className="font-medium text-indigo-300 truncate block">
              {task.project ? task.project.name : "Unassigned Project"}
            </span>
          </div>
        </div>

        {/* SECTION: Visual 5-Step SDLC Process Pipeline */}
        <div className="bg-slate-950/50 p-5 rounded-xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                SDLC Process Pipeline
              </h3>
            </div>
            <span className="text-xs font-mono font-bold text-indigo-400">
              {completionPercentage}% Complete
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                task.isBlocked
                  ? "bg-rose-500"
                  : completionPercentage === 100
                  ? "bg-emerald-500"
                  : "bg-indigo-500"
              }`}
              style={{ width: `${completionPercentage}%` }}
            />
          </div>

          {/* 5 Pipeline Steps */}
          <div className="grid grid-cols-5 gap-2 pt-2">
            {SDLC_STEPS.map((step, idx) => {
              const isCompleted = idx < activeStep;
              const isCurrent = idx === activeStep;
              const isRemaining = idx > activeStep;

              return (
                <div
                  key={step.id}
                  onClick={() => canEditTask && handleStepClick(step.id)}
                  title={
                    canEditTask
                      ? `Click to set status to ${step.label}`
                      : `Status: ${step.label} (Read-only for other developers)`
                  }
                  className={`flex flex-col items-center p-2.5 rounded-lg border text-center transition-all select-none ${
                    canEditTask ? "cursor-pointer" : "cursor-default"
                  } ${
                    isCompleted
                      ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20"
                      : isCurrent
                      ? task.isBlocked
                        ? "bg-rose-500/20 border-rose-500 text-rose-300 ring-2 ring-rose-500/30"
                        : "bg-sky-500/20 border-sky-400 text-sky-200 ring-2 ring-sky-500/30 font-bold"
                      : "bg-slate-900 border-slate-800 text-slate-500 hover:border-slate-700 hover:text-slate-400"
                  }`}
                >
                  <div className="mb-1">
                    {isCompleted ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : isCurrent ? (
                      task.isBlocked ? (
                        <ShieldAlert className="w-4 h-4 text-rose-400" />
                      ) : (
                        <Clock className="w-4 h-4 text-sky-400 animate-pulse" />
                      )
                    ) : (
                      <span className="w-4 h-4 rounded-full border border-slate-700 flex items-center justify-center text-[9px] text-slate-500">
                        {idx + 1}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-medium tracking-tight">
                    {step.label}
                  </span>
                  <span className="text-[9px] text-slate-400 mt-0.5">
                    {isCurrent
                      ? task.isBlocked
                        ? "Blocked"
                        : "Active"
                      : isCompleted
                      ? "Done"
                      : `${step.percentage}%`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* SECTION: Execution Timestamps & Cycle Time */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-950/30 p-3.5 rounded-xl border border-slate-800 text-xs">
          <div>
            <span className="text-slate-500 block mb-0.5">Created At</span>
            <span className="text-slate-300 font-medium">
              {createdDate.toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}{" "}
              {createdDate.toLocaleTimeString(undefined, {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>

          <div>
            <span className="text-slate-500 block mb-0.5">Last Updated</span>
            <span className="text-slate-300 font-medium">
              {updatedDate.toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}{" "}
              {updatedDate.toLocaleTimeString(undefined, {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>

          <div>
            <span className="text-slate-500 block mb-0.5">Cycle Time</span>
            <span className="text-sky-400 font-semibold font-mono">
              {getElapsedCycleTime()}
            </span>
          </div>
        </div>

        {/* SECTION: Fixed Time & Deadline Allocation (Manager Editable / Developer Read-Only) */}
        {(() => {
          const timeStatus = getDeadlineStatus(
            task.allocatedHours,
            task.dueDate,
            task.submittedAt,
            task.status,
            task.assignedAt || task.createdAt
          );
          return (
            <div className="bg-slate-950/60 p-4 rounded-xl border border-indigo-500/30 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                    Assigned Fixed Deadline &amp; Allocated Hours
                  </h3>
                </div>
                {isDeveloper ? (
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1.5">
                    <Lock className="w-3 h-3 text-slate-400" />
                    Read-Only (Manager Assigned)
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">
                    Project Manager Only
                  </span>
                )}
              </div>

              {timeStatus.hasDeadline ? (
                <div className={`p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs ${timeStatus.badgeClasses}`}>
                  <div className="flex items-center gap-2 flex-wrap">
                    {timeStatus.durationLabel && (
                      <span className="font-mono font-bold">
                        Budget: {timeStatus.durationLabel}
                      </span>
                    )}
                    {timeStatus.assignedLabel && (
                      <span className="opacity-90">
                        • Assigned: <strong>{timeStatus.assignedLabel}</strong>
                      </span>
                    )}
                    {timeStatus.dueLabel && (
                      <span className="opacity-90">
                        • Deadline: <strong>{timeStatus.dueLabel}</strong>
                      </span>
                    )}
                  </div>
                  {timeStatus.remainingLabel && (
                    <span className="font-mono font-bold px-2 py-0.5 rounded bg-black/25">
                      {timeStatus.remainingLabel}
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-xs text-slate-400 italic bg-slate-900/50 p-3 rounded-lg border border-slate-800">
                  No fixed deadline assigned by the Project Manager yet.
                </div>
              )}

              {isManager && (
                <div className="space-y-3 pt-1">
                  <FixedTimeAllocator
                    showHeader={false}
                    assignedAt={assignedAtInput}
                    dueDate={dueDateInput}
                    allocatedHours={allocatedHoursInput}
                    onChange={({ assignedAt: nextAssigned, dueDate: nextDue, allocatedHours: nextHours }) => {
                      setAssignedAtInput(nextAssigned);
                      setDueDateInput(nextDue);
                      setAllocatedHoursInput(nextHours);
                    }}
                    helperText="Only Project Managers can set or adjust Assigning Date and Deadline Date."
                  />

                  <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
                    {timeSaveSuccess && (
                      <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1 animate-in fade-in">
                        <Check className="w-3.5 h-3.5" />
                        Fixed Time Saved!
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={
                        isSavingTime ||
                        !assignedAtInput ||
                        !dueDateInput ||
                        new Date(dueDateInput).getTime() <= new Date(assignedAtInput).getTime() ||
                        !(parseInt(allocatedHoursInput, 10) > 0)
                      }
                      onClick={handleSaveFixedTime}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer"
                    >
                      {isSavingTime ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5" />
                          Save Fixed Time
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* SECTION: Proof of Work Deliverables & PM Verification */}
        {(task.status === "DONE" ||
          task.status === "IN_REVIEW" ||
          task.gitRepoLink ||
          task.demoLink ||
          isDeveloper) && (
          <div className="bg-slate-950/60 p-5 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Submitted Proof of Work &amp; Verification
                </h3>
              </div>

              {(task.status === "DONE" || task.status === "IN_REVIEW") ? (
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                    task.isVerified
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                      : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                  }`}
                >
                  {task.isVerified ? "Verified by PM" : "Pending PM Verification"}
                </span>
              ) : (
                isDeveloper &&
                (!isValidHttpsUrl(task.gitRepoLink) || !isValidHttpsUrl(task.demoLink)) && (
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border bg-amber-500/10 text-amber-300 border-amber-500/25">
                    Proof of Work Required: GitHub + Demo Link
                  </span>
                )
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {task.gitRepoLink && (
                <a
                  href={task.gitRepoLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-indigo-300 transition-colors"
                >
                  <GitBranch className="w-3.5 h-3.5 text-indigo-400" />
                  <span>GitHub Repo</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
              )}
              {task.demoLink && (
                <a
                  href={task.demoLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-emerald-300 transition-colors"
                >
                  <Globe className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Live Demo</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
              )}
              {isDeveloper && !task.isVerified && (
                <button
                  type="button"
                  onClick={() => {
                    setProofTargetStatus(task.status === "IN_REVIEW" ? "IN_REVIEW" : "DONE");
                    setIsProofModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-xs font-semibold text-emerald-200 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {task.status === "DONE" || task.status === "IN_REVIEW"
                      ? "Edit Proof Links"
                      : "Submit Links & Complete"}
                  </span>
                </button>
              )}
              {task.submittedAt && (
                <span className="text-[11px] text-slate-400 font-mono">
                  Submitted:{" "}
                  {new Date(task.submittedAt).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              )}
            </div>

            {isManager && task.status === "DONE" && (
              <div className="flex items-center gap-2.5 pt-2 border-t border-slate-800/80 flex-wrap">
                {!task.isVerified && (
                  <button
                    type="button"
                    disabled={isVerifying}
                    onClick={() => handleVerificationAction("APPROVE")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve & Verify</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={isVerifying}
                  onClick={() => handleVerificationAction("REJECT")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Request Revision</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* SECTION: Work Progress & Standup Log (Bottom Box) */}
        <div className="bg-slate-950/50 p-5 rounded-xl border border-slate-800 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Work Progress & Standup Log
              </h3>
            </div>
            {isDeveloper ? (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 flex items-center gap-1">
                Developer Workspace (Editable)
              </span>
            ) : (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-slate-400" />
                Developer Work Log (Read-Only — Submitted by {task.assignee || "Assignee"})
              </span>
            )}
          </div>

          {isDeveloper ? (
            /* Developer Mode: Editable with "Save Progress Update" */
            <>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Log daily work, technical context, latest standup updates, PR links (#104), impediment root causes, or completion notes..."
                className="w-full px-3.5 py-2.5 rounded-lg border bg-slate-900 border-slate-800 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 resize-none transition-all"
              />

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-400">
                  Notes persist in SQLite and are accessible for manager inspection and reviews.
                </span>
                <div className="flex items-center gap-2">
                  {saveSuccess && (
                    <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1 animate-in fade-in">
                      <Check className="w-3.5 h-3.5" />
                      Saved Progress Update!
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={isSavingNotes}
                    onClick={handleSaveNotes}
                    className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 transition-all flex items-center gap-1.5 shadow-md shadow-emerald-600/20 active:scale-95"
                  >
                    {isSavingNotes ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        Save Progress Update
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          ) : (
            /* Project Manager Mode: Read-Only Work Log (No Save Button) */
            <div className="space-y-2">
              {task.progressNotes && task.progressNotes.trim().length > 0 ? (
                <div className="w-full px-3.5 py-2.5 rounded-lg border bg-slate-900/80 border-slate-800/90 text-xs text-slate-300 font-mono leading-relaxed whitespace-pre-wrap">
                  {task.progressNotes}
                </div>
              ) : (
                <div className="p-4 rounded-lg bg-slate-900/40 border border-dashed border-slate-800 text-xs text-slate-400 italic flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>No work progress logged by {task.assignee || "Assignee"} yet.</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* SECTION: Manager Review / Approval Feedback (PM Mode) */}
        {isManager && (
          <div
            className={`p-5 rounded-xl border space-y-3 transition-all ${
              task.status === "IN_REVIEW"
                ? "bg-amber-950/20 border-amber-500/40"
                : task.status === "DONE"
                ? "bg-emerald-950/20 border-emerald-500/40"
                : "bg-slate-950/50 border-slate-800"
            }`}
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`w-4 h-4 ${
                    task.status === "DONE"
                      ? "text-emerald-400"
                      : task.status === "IN_REVIEW"
                      ? "text-amber-400"
                      : "text-indigo-400"
                  }`}
                />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Manager Review / Approval Feedback
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {task.status === "IN_REVIEW" && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Ready for Review & Sign-Off
                  </span>
                )}
                {task.status === "DONE" && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Approved & Verified
                  </span>
                )}
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">
                  Project Manager Mode
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              Leave engineering review feedback, code review comments, QA sign-off, or acceptance notes when inspecting this task.
            </p>

            <textarea
              rows={3}
              value={managerReviewInput}
              onChange={(e) => setManagerReviewInput(e.target.value)}
              placeholder="e.g., Code reviewed and verified against requirements. PR #114 merged cleanly. Verified in staging environment. Approved for production..."
              className="w-full px-3.5 py-2.5 rounded-lg border bg-slate-900 border-slate-700/80 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 resize-none transition-all"
            />

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-500">
                Feedback persists in SQLite and is visible to the assigned developer.
              </span>
              <div className="flex items-center gap-2">
                {reviewSaveSuccess && (
                  <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1 animate-in fade-in">
                    <Check className="w-3.5 h-3.5" />
                    Review Feedback Saved!
                  </span>
                )}
                <button
                  type="button"
                  disabled={isSavingReview}
                  onClick={handleSaveReview}
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 transition-all flex items-center gap-1.5 shadow-md shadow-indigo-600/20 active:scale-95"
                >
                  {isSavingReview ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      Save Review Feedback
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SECTION: Manager Review Note (Developer View - Read-Only) */}
        {isDeveloper && task.managerReview && task.managerReview.trim().length > 0 && (
          <div className="bg-indigo-950/20 border border-indigo-500/30 p-4 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-400" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Manager Review / Approval Feedback
                </h3>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Project Manager Sign-Off
              </span>
            </div>
            <div className="text-xs text-indigo-200 font-mono leading-relaxed bg-slate-900/60 p-3 rounded-lg border border-indigo-500/20 whitespace-pre-wrap">
              {task.managerReview}
            </div>
          </div>
        )}
      </div>

      {/* Proof of Work Modal (Triggered when attempting to mark task DONE or IN_REVIEW) */}
      <ProofOfWorkModal
        task={task}
        targetStatus={proofTargetStatus}
        isOpen={isProofModalOpen}
        onClose={() => setIsProofModalOpen(false)}
        onSubmitted={(updated) => {
          onTaskUpdated(updated);
          setIsProofModalOpen(false);
        }}
      />

      {/* Assign Developer & Set Fixed Time Modal */}
      <AssignDeveloperModal
        task={task}
        initialDeveloper={assigneeInput.trim()}
        existingAssignees={developers}
        isOpen={isAssignModalOpen}
        onClose={() => {
          setIsAssignModalOpen(false);
          setAssigneeInput(task.assignee || "");
          setIsEditingAssignee(false);
        }}
        onAssigned={(updated) => {
          onTaskUpdated(updated);
          setIsAssignModalOpen(false);
          setIsEditingAssignee(false);
        }}
      />
    </div>
  );
}
