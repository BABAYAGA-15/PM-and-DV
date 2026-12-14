"use client";

import { useState, useEffect, useId } from "react";
import { X, UserPlus, AlertCircle, Loader2, CheckCircle2, Lock, FolderKanban } from "lucide-react";
import { useRole } from "@/context/RoleContext";
import { toDateTimeLocalValue } from "@/lib/time-allocation";
import { FixedTimeAllocator } from "@/components/FixedTimeAllocator";

export interface AssignableTask {
  id: string;
  code: string;
  title: string;
  assignee: string | null;
  assignedAt?: string | null;
  dueDate?: string | null;
  allocatedHours?: number | null;
  project?: { id: string; name: string; key: string } | null;
}

interface AssignDeveloperModalProps {
  task: AssignableTask | null;
  initialDeveloper: string;
  existingAssignees: string[];
  isOpen: boolean;
  onClose: () => void;
  onAssigned: (updatedTask: any) => void;
}

export function AssignDeveloperModal({
  task,
  initialDeveloper,
  existingAssignees,
  isOpen,
  onClose,
  onAssigned,
}: AssignDeveloperModalProps) {
  const { role, isManager, addDeveloper, syncDevelopersFromTasks } = useRole();
  const datalistId = useId();

  const [selectedDeveloper, setSelectedDeveloper] = useState("");
  const [assignedAt, setAssignedAt] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [allocatedHours, setAllocatedHours] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && task) {
      setSelectedDeveloper(initialDeveloper);
      setError(null);
      setIsSubmitting(false);

      const nowLocal = toDateTimeLocalValue(new Date());
      setAssignedAt(nowLocal);

      // Pre-fill existing deadline if valid & strictly after assignedAt; otherwise require fresh input
      const existingDue = task.dueDate ? new Date(task.dueDate) : null;
      const hasFutureDue = Boolean(
        existingDue && !Number.isNaN(existingDue.getTime()) && existingDue.getTime() > Date.now()
      );
      setDueDate(hasFutureDue ? toDateTimeLocalValue(existingDue) : "");
      setAllocatedHours(
        hasFutureDue && task.allocatedHours && task.allocatedHours > 0
          ? String(task.allocatedHours)
          : ""
      );
    }
  }, [isOpen, task, initialDeveloper]);

  if (!isOpen || !task || !isManager) return null;

  const parsedAssignedObj = assignedAt ? new Date(assignedAt) : null;
  const isAssignedValid = Boolean(
    parsedAssignedObj && !Number.isNaN(parsedAssignedObj.getTime())
  );
  const parsedDueDateObj = dueDate ? new Date(dueDate) : null;
  const isDueDateValid = Boolean(
    isAssignedValid &&
      parsedDueDateObj &&
      !Number.isNaN(parsedDueDateObj.getTime()) &&
      parsedDueDateObj.getTime() > parsedAssignedObj!.getTime()
  );
  const parsedHoursNum = allocatedHours.trim() !== "" ? parseInt(allocatedHours, 10) : NaN;
  const isHoursValid = !Number.isNaN(parsedHoursNum) && parsedHoursNum > 0;
  const isDevValid = selectedDeveloper.trim().length > 0;
  const canConfirm = isDevValid && isAssignedValid && isDueDateValid && isHoursValid && !isSubmitting;

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!task || !canConfirm || !parsedDueDateObj || !parsedAssignedObj) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const trimmedDev = selectedDeveloper.trim();
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-devpulse-role": role,
        },
        body: JSON.stringify({
          assignee: trimmedDev,
          assignedAt: parsedAssignedObj.toISOString(),
          dueDate: parsedDueDateObj.toISOString(),
          allocatedHours: parsedHoursNum,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to assign developer");
      }

      addDeveloper(trimmedDev);
      syncDevelopersFromTasks([data]);
      onAssigned(data);
      onClose();
    } catch (err: any) {
      setError(err?.message || "Failed to confirm assignment.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#111114]/95 border border-zinc-800/90 shadow-2xl overflow-hidden text-zinc-100 max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-zinc-800/80 bg-zinc-900/50 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-indigo-400 flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">
                Assign Developer &amp; Set Fixed Time
              </h2>
              <p className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-1">
                <Lock className="w-3 h-3 text-indigo-400" />
                <span>Project Manager governance requires a fixed deadline</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleConfirm} className="p-5 space-y-4">
          {/* Read-Only Task Title / ID / Project */}
          <div className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Task
              </span>
              {task.project?.name && (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-300 border border-zinc-800">
                  <FolderKanban className="w-3 h-3 text-indigo-400" />
                  {task.project.name}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono font-semibold px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/25 shrink-0">
                {task.code}
              </span>
              <span className="font-semibold text-white line-clamp-1">{task.title}</span>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Selected Developer (Editable) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Selected Developer <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              list={datalistId}
              value={selectedDeveloper}
              onChange={(e) => setSelectedDeveloper(e.target.value)}
              placeholder="Enter or select developer name..."
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500/60"
            />
            <datalist id={datalistId}>
              {existingAssignees.map((dev) => (
                <option key={dev} value={dev} />
              ))}
            </datalist>
          </div>

          {/* Strict Manager-Only Fixed Time Allocation */}
          <FixedTimeAllocator
            assignedAt={assignedAt}
            dueDate={dueDate}
            allocatedHours={allocatedHours}
            onChange={({ assignedAt: nextAssigned, dueDate: nextDue, allocatedHours: nextHours }) => {
              setAssignedAt(nextAssigned);
              setDueDate(nextDue);
              setAllocatedHours(nextHours);
              setError(null);
            }}
          />

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-[0_0_20px_rgba(99,102,241,0.25)] cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Assigning...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Confirm Assignment</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
