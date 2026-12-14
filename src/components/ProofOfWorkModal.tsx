"use client";

import { useState, useEffect } from "react";
import {
  X,
  GitBranch,
  Globe,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Clock,
} from "lucide-react";
import { useRole } from "@/context/RoleContext";
import {
  getDeadlineStatus,
  isValidGitHubUrl,
  isValidHttpsUrl,
} from "@/lib/time-allocation";

export interface ProofTask {
  id: string;
  code: string;
  title: string;
  status: string;
  assignedAt?: string | null;
  dueDate?: string | null;
  allocatedHours?: number | null;
  gitRepoLink?: string | null;
  demoLink?: string | null;
  managerReview?: string | null;
}

interface ProofOfWorkModalProps {
  task: ProofTask | null;
  isOpen: boolean;
  targetStatus?: "DONE" | "IN_REVIEW";
  onClose: () => void;
  onSubmitted: (updatedTask: any) => void;
}

export function ProofOfWorkModal({
  task,
  isOpen,
  targetStatus = "DONE",
  onClose,
  onSubmitted,
}: ProofOfWorkModalProps) {
  const { role } = useRole();
  const [gitRepoLink, setGitRepoLink] = useState("");
  const [demoLink, setDemoLink] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (task && isOpen) {
      setGitRepoLink(task.gitRepoLink || "");
      setDemoLink(task.demoLink || "");
      setError(null);
      setIsSubmitting(false);
    }
  }, [task, isOpen]);

  if (!isOpen || !task) return null;

  const isGitValid = isValidGitHubUrl(gitRepoLink);
  const isDemoValid = isValidHttpsUrl(demoLink);
  const canConfirm = isGitValid && isDemoValid && !isSubmitting;

  const deadlineStatus = getDeadlineStatus(
    task.allocatedHours,
    task.dueDate,
    null,
    task.status,
    task.assignedAt
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!task || !canConfirm) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-devpulse-role": role,
        },
        body: JSON.stringify({
          status: targetStatus,
          gitRepoLink: gitRepoLink.trim(),
          demoLink: demoLink.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit proof of work");
      }

      onSubmitted(data);
      onClose();
    } catch (err: any) {
      setError(err?.message || "An unexpected error occurred while submitting proof.");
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
        className="w-full max-w-lg rounded-2xl bg-[#111114]/95 border border-zinc-800/90 shadow-2xl overflow-hidden text-zinc-100 animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-6 border-b border-zinc-800/80 bg-zinc-900/50 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">
                Submit Proof of Work
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Mandatory GitHub Repository &amp; Live Demo links for{" "}
                <span className="font-mono font-bold text-indigo-400">{task.code}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Task Context Banner */}
        <div className="px-6 pt-5 space-y-3">
          <div className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80 space-y-2">
            <div className="text-sm font-semibold text-white line-clamp-1">
              {task.title}
            </div>
            {deadlineStatus.hasDeadline && (
              <div className="flex items-center gap-2 flex-wrap text-xs">
                {deadlineStatus.assignedLabel && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-[11px] font-mono tabular-nums font-medium bg-zinc-900 text-zinc-300 border-zinc-800">
                    Assigned: {deadlineStatus.assignedLabel}
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-mono tabular-nums font-semibold ${deadlineStatus.badgeClasses}`}
                >
                  <Clock className="w-3 h-3" />
                  {deadlineStatus.dueLabel && <span>Deadline: {deadlineStatus.dueLabel}</span>}
                  {deadlineStatus.remainingLabel && (
                    <span>• {deadlineStatus.remainingLabel}</span>
                  )}
                </span>
              </div>
            )}
            {task.managerReview && task.status === "IN_PROGRESS" && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200 text-[11px]">
                <strong className="text-amber-300">PM Revision Feedback:</strong>{" "}
                {task.managerReview}
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* 1. GitHub Repository Link */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              GitHub Repository Link <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <GitBranch className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                required
                value={gitRepoLink}
                onChange={(e) => setGitRepoLink(e.target.value)}
                placeholder="https://github.com/org/repo"
                className={`w-full pl-10 pr-9 py-2.5 rounded-xl bg-zinc-950 border text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 transition-all font-mono ${
                  gitRepoLink.trim() === ""
                    ? "border-zinc-800 focus:border-emerald-500/60 focus:ring-emerald-500/30"
                    : isGitValid
                    ? "border-emerald-500/60 focus:border-emerald-500 focus:ring-emerald-500/30"
                    : "border-rose-500/60 focus:border-rose-500 focus:ring-rose-500/30"
                }`}
              />
              {isGitValid && (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 absolute right-3 top-1/2 -translate-y-1/2" />
              )}
            </div>
            {gitRepoLink.trim() !== "" && !isGitValid ? (
              <p className="text-[11px] text-rose-400">
                Must match a valid GitHub repository URL (https://github.com/...)
              </p>
            ) : (
              <p className="text-[11px] text-zinc-500">
                Required: https://github.com/username/repository
              </p>
            )}
          </div>

          {/* 2. Live Demo / Deployment Link */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Live Demo / Deployment Link <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <Globe className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                required
                value={demoLink}
                onChange={(e) => setDemoLink(e.target.value)}
                placeholder="https://your-app.vercel.app"
                className={`w-full pl-10 pr-9 py-2.5 rounded-xl bg-zinc-950 border text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 transition-all font-mono ${
                  demoLink.trim() === ""
                    ? "border-zinc-800 focus:border-emerald-500/60 focus:ring-emerald-500/30"
                    : isDemoValid
                    ? "border-emerald-500/60 focus:border-emerald-500 focus:ring-emerald-500/30"
                    : "border-rose-500/60 focus:border-rose-500 focus:ring-rose-500/30"
                }`}
              />
              {isDemoValid && (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 absolute right-3 top-1/2 -translate-y-1/2" />
              )}
            </div>
            {demoLink.trim() !== "" && !isDemoValid ? (
              <p className="text-[11px] text-rose-400">
                Must be a valid HTTPS URL (e.g. https://...vercel.app)
              </p>
            ) : (
              <p className="text-[11px] text-zinc-500">
                Required: https://... live deployment or preview link
              </p>
            )}
          </div>

          <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-[11px] text-zinc-400">
            Submission marks this task{" "}
            <strong className="text-emerald-300">{targetStatus}</strong> with status{" "}
            <strong className="text-amber-300">Pending PM Verification</strong> until your Project Manager verifies the deliverables.
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800">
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
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-[0_0_20px_rgba(16,185,129,0.25)] cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting Proof...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {targetStatus === "IN_REVIEW"
                      ? "Submit Links for Review"
                      : "Confirm & Complete Task"}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
