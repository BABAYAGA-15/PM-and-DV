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
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-slate-400 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        <span className="text-xs font-mono tracking-wide text-slate-400">
          Loading DevPulse Secure Session...
        </span>
      </div>
    );
  }

  // 2. If already authenticated, render protected application routes
  if (authUser) {
    return <>{children}</>;
  }

  // 3. Otherwise, render Root Access Portal
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 bg-slate-950 text-slate-100 relative overflow-hidden">
      {/* Background Ambient Glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[350px] bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 w-[450px] h-[300px] bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Brand Header */}
      <div className="flex flex-col items-center text-center mb-6 z-10 space-y-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-500/20 to-emerald-500/20 border border-indigo-500/30 text-indigo-400 shadow-lg shadow-indigo-500/10">
            <Layers className="w-6 h-6" />
          </div>
          <span className="text-2xl font-extrabold tracking-tight text-white flex items-center gap-2">
            DevPulse
            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              SEPM Portal
            </span>
          </span>
        </div>
        <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
          Agile Software Engineering &amp; Project Management Suite. Please sign in to access your designated workspace.
        </p>
      </div>

      {/* Main Login Card */}
      <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl shadow-2xl p-6 sm:p-8 backdrop-blur-xl relative z-10 overflow-hidden">
        {/* Subtle Ambient Top Border */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-sky-400 to-emerald-500" />

        {/* Role Tab Selector */}
        <div className="grid grid-cols-2 p-1 bg-slate-950/80 border border-slate-800 rounded-xl mb-6 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setActiveTab("MANAGER");
              setManagerError(null);
            }}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg transition-all cursor-pointer ${
              activeTab === "MANAGER"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-bold"
                : "text-slate-400 hover:text-slate-200"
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
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30 font-bold"
                : "text-slate-400 hover:text-slate-200"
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
            <div className="p-3 rounded-xl bg-indigo-950/30 border border-indigo-500/20 text-indigo-300 text-xs flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>
                Administrative access: Full sprint planning, fixed-deadline assignment, and proof-of-work verification.
              </span>
            </div>

            {/* Inline Error Alert */}
            {managerError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed font-medium">{managerError}</div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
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
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowManagerPassword(!showManagerPassword)}
                  className="absolute right-3 top-2.5 p-1 text-slate-400 hover:text-slate-200 transition-colors focus:outline-none cursor-pointer"
                  title={showManagerPassword ? "Hide password" : "Show password"}
                >
                  {showManagerPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Format: <span className="text-indigo-400 font-mono">&lt;username&gt;@DevPulse</span>
              </p>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isManagerSubmitting}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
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
            <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-2.5">
              <KeyRound className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Developer workspace: Dedicated view strictly isolated to tasks assigned to your name.
              </span>
            </div>

            {/* Inline Error Alert */}
            {developerError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed font-medium">{developerError}</div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Enter the exact name assigned by your Project Manager.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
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
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowDeveloperPassword(!showDeveloperPassword)}
                  className="absolute right-3 top-2.5 p-1 text-slate-400 hover:text-slate-200 transition-colors focus:outline-none cursor-pointer"
                  title={showDeveloperPassword ? "Hide password" : "Show password"}
                >
                  {showDeveloperPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex items-center justify-between text-[11px] mt-1.5">
                <span className="text-slate-500">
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
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                <span>Sign In as Developer</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        {/* Footer Security Note */}
        <div className="mt-6 pt-4 border-t border-slate-800/80 text-center">
          <span className="text-[11px] text-slate-500">
            DevPulse Role-Based Access Control • Session encrypted in local storage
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
