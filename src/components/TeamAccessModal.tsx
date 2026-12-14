"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Users,
  KeyRound,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  ShieldCheck,
  Search,
  Sparkles,
} from "lucide-react";
import { useRole } from "@/context/RoleContext";

interface TeamAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface DeveloperAccountItem {
  id: string;
  username: string;
  hasRecoveryHint: boolean;
  updatedAt: string;
  createdAt: string;
}

export function TeamAccessModal({ isOpen, onClose }: TeamAccessModalProps) {
  const { resetDeveloperPasswordAdmin } = useRole();
  const [accounts, setAccounts] = useState<DeveloperAccountItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [resettingUser, setResettingUser] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const loadAccounts = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/developer");
      if (res.ok) {
        const data = await res.json();
        setAccounts(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Failed to load developer accounts:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadAccounts();
      setToastMessage(null);
      setErrorMessage(null);
    }
  }, [isOpen, loadAccounts]);

  if (!isOpen) return null;

  const handleResetPassword = async (username: string) => {
    setResettingUser(username);
    setToastMessage(null);
    setErrorMessage(null);

    try {
      const res = await resetDeveloperPasswordAdmin(username);
      if (res.success) {
        setToastMessage(
          res.message || `Password for ${username} reset to default: ${res.defaultPassword}`
        );
        await loadAccounts();
      } else {
        setErrorMessage(res.error || "Failed to reset password.");
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "An unexpected error occurred.");
    } finally {
      setResettingUser(null);
    }
  };

  const filteredAccounts = accounts.filter((acc) =>
    acc.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#111114]/95 border border-zinc-800/90 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-6 border-b border-zinc-800/80 bg-zinc-900/50 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                Team Access & Credential Governance
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                  PM Control
                </span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Manage developer workspace credentials, recovery hint states, and emergency password resets.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toast / Notification Banners */}
        {toastMessage && (
          <div className="mx-6 mt-4 p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-xl flex items-center justify-between gap-2 text-emerald-300 text-xs animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{toastMessage}</span>
            </div>
            <button
              onClick={() => setToastMessage(null)}
              className="text-emerald-400 hover:text-emerald-200 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mx-6 mt-4 p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl flex items-center justify-between gap-2 text-rose-300 text-xs animate-in fade-in">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-rose-400 hover:text-rose-200 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Toolbar: Search */}
        <div className="px-6 py-3 border-b border-zinc-800/60 bg-zinc-950/50 flex items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search team member by name..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-zinc-900 border border-zinc-800 rounded-lg text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500/60 transition-all"
            />
          </div>
          <span className="text-[11px] text-zinc-400 shrink-0 font-mono tabular-nums">
            {filteredAccounts.length} developer{filteredAccounts.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* Developer List */}
        <div className="p-6 overflow-y-auto space-y-3 flex-1">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-zinc-400">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
              <span className="text-xs">Loading team accounts...</span>
            </div>
          ) : filteredAccounts.length === 0 ? (
            <div className="py-12 text-center text-zinc-400 text-xs">
              No developer accounts found.
            </div>
          ) : (
            filteredAccounts.map((account) => {
              const firstNameLower = account.username.trim().split(/\s+/)[0].toLowerCase();
              const defaultPass = `${firstNameLower}@DevPulse`;
              const isResetting = resettingUser === account.username;

              return (
                <div
                  key={account.id}
                  className="p-4 rounded-xl bg-zinc-950/75 border border-zinc-800/90 hover:border-zinc-700/80 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 flex items-center justify-center font-bold text-xs shrink-0">
                      {account.username[0]?.toUpperCase() || "?"}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">
                          {account.username}
                        </span>
                        {account.hasRecoveryHint ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 text-[10px] font-medium flex items-center gap-0.5">
                            <ShieldCheck className="w-3 h-3 text-emerald-400" />
                            Recovery PIN Set
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-[10px] font-medium">
                            No PIN
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-2">
                        <span>Default: <code className="text-indigo-300 font-mono">{defaultPass}</code></span>
                        <span>•</span>
                        <span>Updated: {new Date(account.updatedAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Reset Action */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                    <button
                      type="button"
                      disabled={isResetting}
                      onClick={() => handleResetPassword(account.username)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-amber-500/15 text-zinc-300 hover:text-amber-300 border border-zinc-800 hover:border-amber-500/30 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                      title={`Reset ${account.username}'s password back to ${defaultPass}`}
                    >
                      {isResetting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                          <span>Resetting...</span>
                        </>
                      ) : (
                        <>
                          <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                          <span>Reset Password</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-zinc-800/80 bg-zinc-900/50 flex items-center justify-between text-xs text-zinc-400">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Resetting sets the password to <code className="text-indigo-300 font-mono">&lt;firstname&gt;@DevPulse</code> and clears recovery hint.</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-semibold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
