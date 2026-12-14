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
  LogOut,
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
    <header className="sticky top-0 z-40 w-full border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand & Navigation */}
        <div className="flex items-center gap-6 lg:gap-8 shrink-0">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/25 group-hover:bg-indigo-500/20 group-hover:border-indigo-400/40 transition-all shadow-sm">
              <Layers className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-white">
                DevPulse
              </span>
              <span className="text-[10px] font-mono font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-zinc-900 text-zinc-400 border border-zinc-800">
                SEPM
              </span>
            </div>
          </Link>

          {/* Navigation Tabs with Pill + Bottom Glow Indicator */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? "bg-zinc-900/90 text-white border border-zinc-800 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/50 border border-transparent"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 transition-colors ${
                      isActive
                        ? isDeveloper
                          ? "text-emerald-400"
                          : "text-indigo-400"
                        : "text-zinc-500"
                    }`}
                  />
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      className={`absolute -bottom-[1px] inset-x-3 h-[2px] rounded-full bg-gradient-to-r ${
                        isDeveloper
                          ? "from-emerald-400 via-teal-400 to-emerald-500"
                          : "from-indigo-500 via-sky-400 to-indigo-400"
                      }`}
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Side: Unified Session Pill Bar */}
        <div className="flex items-center gap-3 shrink-0">
          {isManager && (
            <div className="flex items-center gap-1.5 bg-zinc-900/80 border border-zinc-800/90 rounded-full p-1 pl-3 backdrop-blur-md shadow-sm">
              <Briefcase className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span className="text-xs font-semibold text-zinc-100 tracking-tight">
                Project Manager
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 font-mono font-semibold">
                Admin
              </span>
              <button
                type="button"
                onClick={logout}
                className="ml-1 px-2.5 py-1 rounded-full bg-zinc-950/80 hover:bg-rose-500/15 text-zinc-300 hover:text-rose-300 border border-zinc-800 hover:border-rose-500/30 text-[11px] font-medium transition-all flex items-center gap-1.5 cursor-pointer"
                title="Sign out of Project Manager session"
              >
                <LogOut className="w-3 h-3 text-rose-400" />
                <span>Logout</span>
              </button>
            </div>
          )}

          {isDeveloper && authUser && (
            <div className="flex items-center gap-1.5 bg-zinc-900/80 border border-zinc-800/90 rounded-full p-1 pl-3 backdrop-blur-md shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.7)] shrink-0" />
              <span className="text-zinc-400 text-[11px] hidden sm:inline select-none">
                Developer
              </span>
              <span className="text-zinc-600 hidden sm:inline">/</span>
              <span className="text-xs font-semibold text-emerald-300 tracking-tight">
                {authUser.username}
              </span>

              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(true)}
                className="ml-1 px-2.5 py-1 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 text-[11px] font-medium transition-all flex items-center gap-1 cursor-pointer"
                title="Change your developer workspace password"
              >
                <KeyRound className="w-3 h-3 text-emerald-400" />
                <span className="hidden sm:inline">Change Password</span>
              </button>

              <button
                type="button"
                onClick={logout}
                className="px-2.5 py-1 rounded-full bg-zinc-950/80 hover:bg-rose-500/15 text-zinc-300 hover:text-rose-300 border border-zinc-800 hover:border-rose-500/30 text-[11px] font-medium transition-all flex items-center gap-1.5 cursor-pointer"
                title="Sign out of developer session"
              >
                <LogOut className="w-3 h-3 text-rose-400" />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile navigation row */}
      <div className="flex md:hidden border-t border-zinc-800/80 bg-zinc-950/95 px-3 py-2 gap-1 overflow-x-auto items-center justify-between">
        <div className="flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-center gap-1.5 py-1 px-2.5 rounded-md text-[11px] font-medium whitespace-nowrap ${
                  isActive
                    ? "bg-zinc-900 text-white border border-zinc-800 font-semibold"
                    : "text-zinc-400 hover:text-zinc-200"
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
          className="text-[11px] text-rose-400 hover:text-rose-300 px-2.5 py-1 rounded-md bg-rose-500/10 border border-rose-500/20 flex items-center gap-1 cursor-pointer"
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
