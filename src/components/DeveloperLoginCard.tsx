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
    <div className="min-h-[75vh] flex items-center justify-center py-10 px-4 sm:px-6 relative bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:20px_20px] animate-in fade-in duration-300">
      <div className="w-full max-w-md bg-[#111114]/90 border border-zinc-800/90 rounded-2xl shadow-[0_0_60px_-15px_rgba(16,185,129,0.2)] p-7 sm:p-8 backdrop-blur-xl relative overflow-hidden">
        {/* Top 1px Emerald Gradient Accent */}
        <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-500/80 to-transparent" />

        {/* Header Icon & Title */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 mb-3 shadow-inner">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            DevPulse Developer Login
          </h2>
          <p className="text-xs text-zinc-400 mt-1.5 max-w-xs leading-relaxed">
            Sign in with your assigned name and password to access your dedicated workspace.
          </p>
        </div>

        {/* Inline Error Banner */}
        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="leading-relaxed font-medium">{error}</div>
          </div>
        )}

        {/* Form */}
        <form autoComplete="off" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Username
            </label>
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
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-zinc-950/90 border border-zinc-800 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 p-1 text-zinc-400 hover:text-zinc-200 transition-colors focus:outline-none cursor-pointer"
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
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
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              <span>Sign In to Developer Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>

        <div className="mt-6 pt-5 border-t border-zinc-800/80 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => logout()}
            className="text-xs text-zinc-400 hover:text-indigo-300 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Access Portal</span>
          </button>

          <div className="text-[10px] text-zinc-500 text-center flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <span>Default password format: &lt;username&gt;@DevPulse</span>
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
