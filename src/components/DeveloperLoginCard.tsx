"use client";

import React, { useState, useEffect } from "react";
import {
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  KeyRound,
} from "lucide-react";
import { useRole } from "@/context/RoleContext";
import { ForgotPasswordModal } from "@/components/ForgotPasswordModal";

interface DeveloperLoginCardProps {
  onSuccess?: () => void;
}

export function DeveloperLoginCard({ onSuccess }: DeveloperLoginCardProps) {
  const { loginDeveloper, logout } = useRole();
  const [developerName, setDeveloperName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);
  const [unlockedFields, setUnlockedFields] = useState({
    username: false,
    password: false,
  });

  // Always reset credential inputs whenever this login card mounts
  useEffect(() => {
    setDeveloperName("");
    setPassword("");
    setShowPassword(false);
    setError(null);
    setUnlockedFields({ username: false, password: false });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await loginDeveloper(developerName, password);
      if (!res.success) {
        setError(res.error || "Authentication failed.");
      } else {
        setDeveloperName("");
        setPassword("");
        if (onSuccess) onSuccess();
      }
    } catch (err: any) {
      setError(err?.message || "An unexpected error occurred during login.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center py-10 px-4 sm:px-6 animate-in fade-in duration-300">
      <div className="w-full max-w-md bg-slate-900/95 border border-slate-800 rounded-2xl shadow-2xl p-7 sm:p-8 backdrop-blur-xl relative overflow-hidden">
        {/* Subtle Ambient Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-emerald-500 via-teal-400 to-indigo-500 rounded-full blur-sm" />

        {/* Header Icon & Title */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-3 shadow-inner">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <span>DevPulse Developer Login</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1.5 max-w-xs leading-relaxed">
            Sign in with your assigned name and security password to access your dedicated sprint board.
          </p>
        </div>

        {/* Inline Error Banner */}
        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="leading-relaxed font-medium">{error}</div>
          </div>
        )}

        {/* Form */}
        <form autoComplete="off" onSubmit={handleSubmit} className="space-y-4">
          {/* Username Field */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Username
            </label>
            <div className="relative">
              <input
                type="text"
                name="devpulse_card_username"
                value={developerName}
                readOnly={!unlockedFields.username}
                onFocus={(e) => {
                  e.currentTarget.removeAttribute("readonly");
                  setUnlockedFields((prev) => ({ ...prev, username: true }));
                }}
                onChange={(e) => {
                  setDeveloperName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter your assigned username"
                autoComplete="off"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Enter the exact name assigned by your Project Manager.
            </p>
          </div>

          {/* Password Field with Show/Hide Eye Toggle */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type="text"
                name="devpulse_card_secret"
                value={password}
                readOnly={!unlockedFields.password}
                onFocus={(e) => {
                  e.currentTarget.removeAttribute("readonly");
                  setUnlockedFields((prev) => ({ ...prev, password: true }));
                }}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter your password"
                autoComplete="off"
                spellCheck={false}
                style={
                  !showPassword
                    ? ({ WebkitTextSecurity: "disc" } as React.CSSProperties)
                    : undefined
                }
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 p-1 text-slate-400 hover:text-slate-200 transition-colors focus:outline-none cursor-pointer"
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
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

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              <span>Sign In to Developer Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>

        {/* Footer: Quick Back to PM View */}
        <div className="mt-6 pt-5 border-t border-slate-800/80 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => logout()}
            className="text-xs text-slate-400 hover:text-indigo-300 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Access Portal</span>
          </button>

          <div className="text-[10px] text-slate-500 text-center flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>Assigned credentials: password is your first name lower + @DevPulse</span>
          </div>
        </div>
      </div>

      {/* Forgot Password Recovery Modal */}
      <ForgotPasswordModal
        isOpen={isForgotPasswordOpen}
        onClose={() => setIsForgotPasswordOpen(false)}
        initialUsername={developerName}
        onSuccess={(updatedUser) => {
          setDeveloperName(updatedUser);
          setPassword("");
        }}
      />
    </div>
  );
}
