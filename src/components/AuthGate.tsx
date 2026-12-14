"use client";

import React, { useState, useEffect } from "react";
import {
  Briefcase,
  Code2,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  ShieldCheck,
  Layers,
  Loader2,
  KeyRound,
} from "lucide-react";
import { useRole } from "@/context/RoleContext";
import { ForgotPasswordModal } from "@/components/ForgotPasswordModal";

interface AuthGateProps {
  children: React.ReactNode;
}

export function AuthGate({ children }: AuthGateProps) {
  const { authUser, isAuthLoading, loginManager, loginDeveloper } = useRole();

  // Active Tab: "MANAGER" | "DEVELOPER"
  const [activeTab, setActiveTab] = useState<"MANAGER" | "DEVELOPER">("MANAGER");

  // Manager credentials (always initialized blank)
  const [managerUsername, setManagerUsername] = useState("");
  const [managerPassword, setManagerPassword] = useState("");
  const [showManagerPassword, setShowManagerPassword] = useState(false);
  const [managerError, setManagerError] = useState<string | null>(null);
  const [isManagerSubmitting, setIsManagerSubmitting] = useState(false);

  // Developer credentials (always initialized blank)
  const [developerUsername, setDeveloperUsername] = useState("");
  const [developerPassword, setDeveloperPassword] = useState("");
  const [showDeveloperPassword, setShowDeveloperPassword] = useState(false);
  const [developerError, setDeveloperError] = useState<string | null>(null);
  const [isDeveloperSubmitting, setIsDeveloperSubmitting] = useState(false);
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);

  // Prevent browser password managers from autofilling cached inputs on mount/logout
  const [unlockedFields, setUnlockedFields] = useState({
    managerUser: false,
    managerPass: false,
    devUser: false,
    devPass: false,
  });

  function clearAllFormFields() {
    setManagerUsername("");
    setManagerPassword("");
    setShowManagerPassword(false);
    setManagerError(null);
    setDeveloperUsername("");
    setDeveloperPassword("");
    setShowDeveloperPassword(false);
    setDeveloperError(null);
    setUnlockedFields({
      managerUser: false,
      managerPass: false,
      devUser: false,
      devPass: false,
    });
  }

  // Clear all credential inputs whenever the login portal mounts or authUser resets (logout)
  useEffect(() => {
    if (!authUser) {
      clearAllFormFields();
    }
  }, [authUser]);

  // Handle Manager Submit
  function handleManagerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setManagerError(null);
    setIsManagerSubmitting(true);

    try {
      const res = loginManager(managerUsername, managerPassword);
      if (!res.success) {
        setManagerError(res.error || "Authentication failed.");
      } else {
        clearAllFormFields();
      }
    } catch (err: any) {
      setManagerError(err?.message || "An error occurred during authentication.");
    } finally {
      setIsManagerSubmitting(false);
    }
  }

  // Handle Developer Submit
  async function handleDeveloperSubmit(e: React.FormEvent) {
    e.preventDefault();
    setDeveloperError(null);
    setIsDeveloperSubmitting(true);

    try {
      const res = await loginDeveloper(developerUsername, developerPassword);
      if (!res.success) {
        setDeveloperError(res.error || "Authentication failed.");
      } else {
        clearAllFormFields();
      }
    } catch (err: any) {
      setDeveloperError(err?.message || "An error occurred during authentication.");
    } finally {
      setIsDeveloperSubmitting(false);
    }
  }

  // 1. Session Restoration Loading Screen
  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#09090B] text-zinc-400 gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
        <span className="text-xs font-mono tracking-wide text-zinc-400">
          Restoring DevPulse Session...
        </span>
      </div>
    );
  }

  // 2. If authenticated, render Obsidian canvas with role-based subtle top radial ambient glow
  if (authUser) {
    const ambientStyle =
      authUser.role === "DEVELOPER"
        ? {
            backgroundImage:
              "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(16, 185, 129, 0.06), transparent 70%)",
          }
        : {
            backgroundImage:
              "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(99, 102, 241, 0.08), transparent 70%)",
          };

    return (
      <div className="min-h-screen flex flex-col bg-[#09090B] relative" style={ambientStyle}>
        {children}
      </div>
    );
  }

  // 3. Otherwise, render Linear/Vercel-inspired Root Access Portal over subtle dot-grid background
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 bg-[#09090B] text-zinc-100 relative overflow-hidden">
      {/* Subtle Dot-Grid Background */}
      <div className="absolute inset-0 bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:20px_20px] opacity-70 pointer-events-none" />

      {/* Role-Aware Top Ambient Radial Glow */}
      <div
        className={`absolute -top-24 left-1/2 -translate-x-1/2 w-[640px] h-[360px] rounded-full blur-3xl pointer-events-none transition-colors duration-500 ${
          activeTab === "DEVELOPER" ? "bg-emerald-500/[0.07]" : "bg-indigo-500/[0.09]"
        }`}
      />

      {/* Brand Header */}
      <div className="flex flex-col items-center text-center mb-7 z-10 space-y-2.5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800 text-indigo-400 shadow-lg shadow-black/40">
            <Layers className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold tracking-tight text-white">
              DevPulse
            </span>
            <span className="text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-400 border border-zinc-800">
              SEPM Portal
            </span>
          </div>
        </div>
        <p className="text-xs text-zinc-400 max-w-sm leading-relaxed">
          Agile Software Engineering &amp; Project Management workspace. Sign in to access your role-scoped environment.
        </p>
      </div>

      {/* Glowing Glassmorphic Login Card */}
      <div
        className={`w-full max-w-md bg-[#111114]/90 border border-zinc-800/90 rounded-2xl p-6 sm:p-8 backdrop-blur-xl relative z-10 overflow-hidden transition-shadow duration-500 ${
          activeTab === "DEVELOPER"
            ? "shadow-[0_0_60px_-15px_rgba(16,185,129,0.22)]"
            : "shadow-[0_0_60px_-15px_rgba(99,102,241,0.25)]"
        }`}
      >
        {/* Top 1px Gradient Accent Hairline */}
        <div
          className={`absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r transition-all duration-300 ${
            activeTab === "DEVELOPER"
              ? "from-transparent via-emerald-500/80 to-transparent"
              : "from-transparent via-indigo-500/80 to-transparent"
          }`}
        />

        {/* Smooth Segmented Role Control */}
        <div className="grid grid-cols-2 p-1 bg-zinc-950/90 border border-zinc-800/80 rounded-xl mb-6 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setActiveTab("MANAGER");
              setManagerError(null);
            }}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg transition-all cursor-pointer ${
              activeTab === "MANAGER"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/25 font-semibold"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 shrink-0" />
            <span>Project Manager</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("DEVELOPER");
              setDeveloperError(null);
            }}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg transition-all cursor-pointer ${
              activeTab === "DEVELOPER"
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/25 font-semibold"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Code2 className="w-3.5 h-3.5 shrink-0" />
            <span>Developer</span>
          </button>
        </div>

        {/* TAB 1: PROJECT MANAGER LOGIN */}
        {activeTab === "MANAGER" && (
          <form
            autoComplete="off"
            onSubmit={handleManagerSubmit}
            className="space-y-4 animate-in fade-in duration-200"
          >
            <div className="p-3 rounded-xl bg-indigo-500/[0.06] border border-indigo-500/20 text-indigo-300/90 text-xs flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>
                Administrative governance: project allocation, fixed deadlines, and proof-of-work verification.
              </span>
            </div>

            {managerError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed font-medium">{managerError}</div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                Username
              </label>
              <input
                type="text"
                name="devpulse_mgr_username"
                value={managerUsername}
                readOnly={!unlockedFields.managerUser}
                onFocus={(e) => {
                  e.currentTarget.removeAttribute("readonly");
                  setUnlockedFields((prev) => ({ ...prev, managerUser: true }));
                }}
                onChange={(e) => {
                  setManagerUsername(e.target.value);
                  if (managerError) setManagerError(null);
                }}
                placeholder="Enter manager username"
                autoComplete="off"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950/90 border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type="text"
                  name="devpulse_mgr_secret"
                  value={managerPassword}
                  readOnly={!unlockedFields.managerPass}
                  onFocus={(e) => {
                    e.currentTarget.removeAttribute("readonly");
                    setUnlockedFields((prev) => ({ ...prev, managerPass: true }));
                  }}
                  onChange={(e) => {
                    setManagerPassword(e.target.value);
                    if (managerError) setManagerError(null);
                  }}
                  placeholder="Enter manager password"
                  autoComplete="off"
                  spellCheck={false}
                  style={
                    !showManagerPassword
                      ? ({ WebkitTextSecurity: "disc" } as React.CSSProperties)
                      : undefined
                  }
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-zinc-950/90 border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowManagerPassword(!showManagerPassword)}
                  className="absolute right-3 top-2.5 p-1 text-zinc-400 hover:text-zinc-200 transition-colors focus:outline-none cursor-pointer"
                  title={showManagerPassword ? "Hide password" : "Show password"}
                >
                  {showManagerPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-zinc-500 mt-1.5">
                Format: <span className="text-indigo-400 font-mono">&lt;username&gt;@DevPulse</span>
              </p>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isManagerSubmitting}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                <span>Sign In as Project Manager</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: DEVELOPER LOGIN */}
        {activeTab === "DEVELOPER" && (
          <form
            autoComplete="off"
            onSubmit={handleDeveloperSubmit}
            className="space-y-4 animate-in fade-in duration-200"
          >
            <div className="p-3 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20 text-emerald-300/90 text-xs flex items-center gap-2.5">
              <KeyRound className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Developer workspace: strictly isolated to your assigned tasks and proof-of-work deliverables.
              </span>
            </div>

            {developerError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed font-medium">{developerError}</div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                Username
              </label>
              <input
                type="text"
                name="devpulse_dev_username"
                value={developerUsername}
                readOnly={!unlockedFields.devUser}
                onFocus={(e) => {
                  e.currentTarget.removeAttribute("readonly");
                  setUnlockedFields((prev) => ({ ...prev, devUser: true }));
                }}
                onChange={(e) => {
                  setDeveloperUsername(e.target.value);
                  if (developerError) setDeveloperError(null);
                }}
                placeholder="Enter your assigned username"
                autoComplete="off"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950/90 border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all"
              />
              <p className="text-[11px] text-zinc-500 mt-1">
                Enter the exact name assigned by your Project Manager.
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type="text"
                  name="devpulse_dev_secret"
                  value={developerPassword}
                  readOnly={!unlockedFields.devPass}
                  onFocus={(e) => {
                    e.currentTarget.removeAttribute("readonly");
                    setUnlockedFields((prev) => ({ ...prev, devPass: true }));
                  }}
                  onChange={(e) => {
                    setDeveloperPassword(e.target.value);
                    if (developerError) setDeveloperError(null);
                  }}
                  placeholder="Enter your password"
                  autoComplete="off"
                  spellCheck={false}
                  style={
                    !showDeveloperPassword
                      ? ({ WebkitTextSecurity: "disc" } as React.CSSProperties)
                      : undefined
                  }
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-zinc-950/90 border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowDeveloperPassword(!showDeveloperPassword)}
                  className="absolute right-3 top-2.5 p-1 text-zinc-400 hover:text-zinc-200 transition-colors focus:outline-none cursor-pointer"
                  title={showDeveloperPassword ? "Hide password" : "Show password"}
                >
                  {showDeveloperPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex items-center justify-between text-[11px] mt-1.5">
                <span className="text-zinc-500">
                  Format: <span className="text-emerald-400 font-mono">&lt;yourname&gt;@DevPulse</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsForgotPasswordOpen(true)}
                  className="text-amber-400 hover:text-amber-300 font-medium transition-colors cursor-pointer hover:underline"
                >
                  Forgot Password?
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isDeveloperSubmitting}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                <span>Sign In as Developer</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* Footer Security Note */}
        <div className="mt-6 pt-4 border-t border-zinc-800/80 text-center">
          <span className="text-[11px] text-zinc-500">
            DevPulse Role-Based Access Control • Strict Session Isolation
          </span>
        </div>
      </div>

      {/* Forgot Password Recovery Modal */}
      <ForgotPasswordModal
        isOpen={isForgotPasswordOpen}
        onClose={() => setIsForgotPasswordOpen(false)}
        initialUsername={developerUsername}
        onSuccess={(updatedUser) => {
          setDeveloperUsername(updatedUser);
          setDeveloperPassword("");
        }}
      />
    </div>
  );
}
