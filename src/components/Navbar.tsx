"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Kanban,
  Layers,
  ListTodo,
  Briefcase,
  Code2,
  LogOut,
  ShieldCheck,
  KeyRound,
} from "lucide-react";
import { useRole } from "@/context/RoleContext";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";

export function Navbar() {
  const pathname = usePathname();
  const { authUser, isManager, isDeveloper, logout } = useRole();
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  const navItems = isDeveloper
    ? [
        { label: "Dashboard", href: "/", icon: Activity },
        { label: "Sprint Board", href: "/board", icon: Kanban },
      ]
    : [
        { label: "Dashboard", href: "/", icon: Activity },
        { label: "Sprint Board", href: "/board", icon: Kanban },
        { label: "Backlog", href: "/backlog", icon: ListTodo },
      ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800 bg-slate-950/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand & Project Info */}
        <div className="flex items-center gap-6 lg:gap-8 shrink-0">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="p-2 rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 group-hover:bg-indigo-600/30 transition-colors">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white flex items-center gap-2">
                DevPulse
                <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  SEPM
                </span>
              </span>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? "bg-slate-800 text-white shadow-sm border border-slate-700/60"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? "text-indigo-400" : "text-slate-400"}`} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right side: Authenticated User Badge & Logout */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Project Manager Badge */}
          {isManager && (
            <div className="flex items-center gap-2 bg-indigo-950/60 border border-indigo-500/40 rounded-full px-3.5 py-1 text-xs shadow-inner animate-in fade-in">
              <Briefcase className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span className="font-semibold text-indigo-200">Project Manager</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-mono font-bold">
                Admin
              </span>
              <button
                type="button"
                onClick={logout}
                className="ml-2 px-2.5 py-0.5 rounded-full bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-slate-700/60 hover:border-rose-500/30 text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer"
                title="Sign out of Project Manager session"
              >
                <LogOut className="w-3 h-3 text-rose-400" />
                <span>Logout</span>
              </button>
            </div>
          )}

          {/* Developer Badge */}
          {isDeveloper && authUser && (
            <div className="flex items-center gap-2 bg-slate-900/90 border border-emerald-500/40 rounded-full px-3.5 py-1 text-xs shadow-inner animate-in fade-in">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="text-slate-400 text-[11px] hidden sm:inline select-none">Developer:</span>
              <span className="font-bold text-emerald-300">{authUser.username}</span>

              {/* Developer Password Change Button */}
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(true)}
                className="ml-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer"
                title="Change your developer workspace password"
              >
                <KeyRound className="w-3 h-3 text-emerald-400" />
                <span>Change Password</span>
              </button>

              <button
                type="button"
                onClick={logout}
                className="ml-2 px-2.5 py-0.5 rounded-full bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-slate-700/60 hover:border-rose-500/30 text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer"
                title="Sign out of developer session"
              >
                <LogOut className="w-3 h-3 text-rose-400" />
                <span>Logout</span>
              </button>
            </div>
          )}

          {/* Project Indicator (Compact) */}
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-800 text-[11px]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-slate-400">CS</span>
          </div>
        </div>
      </div>

      {/* Mobile navigation row */}
      <div className="flex md:hidden border-t border-slate-800/80 bg-slate-950 px-3 py-2 gap-1 overflow-x-auto items-center justify-between">
        <div className="flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-center gap-1 py-1 px-2.5 rounded-md text-[11px] font-medium whitespace-nowrap ${
                  isActive
                    ? "bg-slate-800 text-white font-semibold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="w-3 h-3" />
                {item.label}
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={logout}
          className="text-[11px] text-rose-400 hover:text-rose-300 px-2 py-1 rounded bg-rose-500/10 border border-rose-500/20 flex items-center gap-1 cursor-pointer"
        >
          <LogOut className="w-3 h-3" />
          <span>Exit</span>
        </button>
      </div>

      {/* Developer Password Rotation Modal */}
      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </header>
  );
}
