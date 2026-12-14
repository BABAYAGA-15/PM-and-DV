"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

export type UserRole = "MANAGER" | "DEVELOPER";

export interface AuthUser {
  role: UserRole;
  username: string;
  hasRecoveryHint?: boolean;
  canChangePassword?: boolean;
  daysRemaining?: number;
  daysSinceChange?: number;
  passwordUpdatedAt?: string;
}

export const INITIAL_DEVELOPERS = [
  "Marcus Vance",
  "Sarah Chen",
  "Elena Rostova",
  "Alex Rivera",
];

export interface RoleContextType {
  authUser: AuthUser | null;
  isAuthLoading: boolean;
  loginManager: (username: string, password: string) => { success: boolean; error?: string };
  loginDeveloper: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  changeDeveloperPassword: (
    currentPassword: string,
    newPassword: string,
    recoveryHint?: string
  ) => Promise<{ success: boolean; error?: string; message?: string }>;
  resetDeveloperPasswordSelf: (
    username: string,
    verification: string,
    newPassword: string
  ) => Promise<{ success: boolean; error?: string; message?: string }>;
  resetDeveloperPasswordAdmin: (
    username: string
  ) => Promise<{ success: boolean; error?: string; message?: string; defaultPassword?: string }>;
  logout: () => void;
  // Role & profile convenience getters
  role: UserRole;
  isManager: boolean;
  isDeveloper: boolean;
  loggedInDeveloper: string | null;
  activeDeveloper: string;
  logoutDeveloper: () => void;
  developers: string[];
  addDeveloper: (name: string, autoSelect?: boolean) => void;
  syncDevelopersFromTasks: (tasks: Array<{ assignee?: string | null }>) => void;
  refreshDevelopers: () => Promise<void>;
  setActiveDeveloper: (developer: string) => void;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [developers, setDevelopers] = useState<string[]>(INITIAL_DEVELOPERS);

  // Synchronize developers list directly from task objects (case-insensitive deduplication)
  const syncDevelopersFromTasks = useCallback((tasks: Array<{ assignee?: string | null }>) => {
    if (!tasks || !Array.isArray(tasks)) return;
    const extracted = tasks
      .map((t) => t.assignee?.trim())
      .filter((name): name is string => Boolean(name && name.length > 0));

    setDevelopers((prev) => {
      const all = [...INITIAL_DEVELOPERS, ...prev, ...extracted];
      const seen = new Set<string>();
      const deduplicated: string[] = [];
      for (const item of all) {
        const trimmed = item.trim();
        if (!trimmed) continue;
        const lower = trimmed.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          deduplicated.push(trimmed);
        }
      }
      return deduplicated;
    });
  }, []);

  // Fetch unique assignees dynamically from SQLite tasks
  const refreshDevelopers = useCallback(async () => {
    try {
      const res = await fetch("/api/tasks");
      if (res.ok) {
        const tasks: Array<{ assignee?: string | null }> = await res.json();
        syncDevelopersFromTasks(tasks);
      }
    } catch (err) {
      console.error("Failed to fetch assignees for RoleContext:", err);
    }
  }, [syncDevelopersFromTasks]);

  // Restore stored session from localStorage
  useEffect(() => {
    refreshDevelopers();

    function restoreSession() {
      try {
        const savedAuth = localStorage.getItem("devpulse_auth_user");
        if (savedAuth) {
          const parsed: AuthUser = JSON.parse(savedAuth);
          if (
            parsed &&
            (parsed.role === "MANAGER" || parsed.role === "DEVELOPER") &&
            typeof parsed.username === "string"
          ) {
            parsed.canChangePassword = true;
            setAuthUser(parsed);
          }
        }
      } catch (err) {
        console.error("Failed to restore saved auth session:", err);
      } finally {
        setIsAuthLoading(false);
      }
    }

    restoreSession();
  }, [refreshDevelopers]);

  // Project Manager Login (Admin)
  const loginManager = useCallback(
    (usernameInput: string, passwordInput: string): { success: boolean; error?: string } => {
      const trimmedUser = usernameInput.trim();
      const trimmedPass = passwordInput.trim();

      if (!trimmedUser) {
        return { success: false, error: "Please enter your manager username." };
      }
      if (!trimmedPass) {
        return { success: false, error: "Please enter your manager password." };
      }

      const isUserValid = trimmedUser.toLowerCase() === "admin";
      const isPassValid =
        trimmedPass === "admin@DevPulse" || trimmedPass.toLowerCase() === "admin@devpulse";

      if (!isUserValid || !isPassValid) {
        return {
          success: false,
          error: "Invalid Project Manager credentials. Format: <username> / <username>@DevPulse",
        };
      }

      const user: AuthUser = { role: "MANAGER", username: "Project Manager" };
      setAuthUser(user);
      try {
        localStorage.setItem("devpulse_auth_user", JSON.stringify(user));
      } catch {}

      return { success: true };
    },
    []
  );

  // Developer Login (SQLite authentication)
  const loginDeveloper = useCallback(
    async (
      usernameInput: string,
      passwordInput: string
    ): Promise<{ success: boolean; error?: string }> => {
      const trimmedName = usernameInput.trim();
      if (!trimmedName) {
        return { success: false, error: "Please enter your assigned username." };
      }
      if (!passwordInput || !passwordInput.trim()) {
        return { success: false, error: "Please enter your password." };
      }

      try {
        const res = await fetch("/api/auth/developer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: trimmedName, password: passwordInput.trim() }),
        });

        const data = await res.json();
        if (!res.ok) {
          return { success: false, error: data.error || "Authentication failed." };
        }

        const user: AuthUser = {
          role: "DEVELOPER",
          username: data.username,
          hasRecoveryHint: Boolean(data.hasRecoveryHint),
          canChangePassword: true,
        };

        setAuthUser(user);
        try {
          localStorage.setItem("devpulse_auth_user", JSON.stringify(user));
          localStorage.setItem("devpulse_logged_in_developer", data.username);
        } catch {}

        return { success: true };
      } catch (err: any) {
        return {
          success: false,
          error: err?.message || "Failed to connect to authentication server.",
        };
      }
    },
    []
  );

  // Change Developer Password (Anytime - no 50-day lock)
  const changeDeveloperPassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string,
      recoveryHint?: string
    ): Promise<{ success: boolean; error?: string; message?: string }> => {
      if (!authUser || authUser.role !== "DEVELOPER") {
        return { success: false, error: "Unauthorized: only logged-in developers can update password." };
      }

      try {
        const res = await fetch("/api/auth/developer", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: authUser.username,
            currentPassword,
            newPassword,
            recoveryHint,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          return { success: false, error: data.error || "Failed to update password." };
        }

        const updatedUser: AuthUser = {
          ...authUser,
          canChangePassword: true,
          hasRecoveryHint: typeof recoveryHint === "string" ? Boolean(recoveryHint.trim()) : authUser.hasRecoveryHint,
        };

        setAuthUser(updatedUser);
        try {
          localStorage.setItem("devpulse_auth_user", JSON.stringify(updatedUser));
        } catch {}

        return { success: true, message: data.message };
      } catch (err: any) {
        return { success: false, error: err?.message || "Network error while updating password." };
      }
    },
    [authUser]
  );

  // Self Reset Password (Forgot Password flow with recovery hint or task ID)
  const resetDeveloperPasswordSelf = useCallback(
    async (
      username: string,
      verification: string,
      newPassword: string
    ): Promise<{ success: boolean; error?: string; message?: string }> => {
      try {
        const res = await fetch("/api/auth/developer", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "SELF_RESET",
            username,
            verification,
            newPassword,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          return { success: false, error: data.error || "Password reset failed." };
        }

        return { success: true, message: data.message };
      } catch (err: any) {
        return { success: false, error: err?.message || "Network error while resetting password." };
      }
    },
    []
  );

  // Admin Reset Password (PM resets developer password back to default)
  const resetDeveloperPasswordAdmin = useCallback(
    async (
      username: string
    ): Promise<{ success: boolean; error?: string; message?: string; defaultPassword?: string }> => {
      try {
        const res = await fetch("/api/auth/developer", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "ADMIN_RESET",
            username,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          return { success: false, error: data.error || "Admin password reset failed." };
        }

        return {
          success: true,
          message: data.message,
          defaultPassword: data.defaultPassword,
        };
      } catch (err: any) {
        return { success: false, error: err?.message || "Network error while resetting credentials." };
      }
    },
    []
  );

  // Logout from any session: clear React auth state, localStorage, sessionStorage, and auth cookies
  const logout = useCallback(() => {
    setAuthUser(null);
    try {
      const explicitKeys = [
        "devpulse_auth_user",
        "devpulse_logged_in_developer",
        "devpulse_active_developer",
        "devpulse_role",
      ];
      for (const key of explicitKeys) {
        localStorage.removeItem(key);
      }
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && key.toLowerCase().startsWith("devpulse")) {
          localStorage.removeItem(key);
        }
      }
      sessionStorage.clear();
    } catch {}

    fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    }).catch(() => {});
  }, []);

  const addDeveloper = (name: string, autoSelect = false) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setDevelopers((prev) => {
      const exists = prev.some((d) => d.trim().toLowerCase() === trimmed.toLowerCase());
      return exists ? prev : [...prev, trimmed];
    });
  };

  const role: UserRole = authUser?.role || "MANAGER";
  const isManager = authUser?.role === "MANAGER";
  const isDeveloper = authUser?.role === "DEVELOPER";
  const loggedInDeveloper = authUser?.role === "DEVELOPER" ? authUser.username : null;
  const activeDeveloper = authUser?.username || "Project Manager";

  return (
    <RoleContext.Provider
      value={{
        authUser,
        isAuthLoading,
        loginManager,
        loginDeveloper,
        changeDeveloperPassword,
        resetDeveloperPasswordSelf,
        resetDeveloperPasswordAdmin,
        logout,
        role,
        isManager,
        isDeveloper,
        loggedInDeveloper,
        activeDeveloper,
        logoutDeveloper: logout,
        developers,
        addDeveloper,
        syncDevelopersFromTasks,
        refreshDevelopers,
        setActiveDeveloper: () => {},
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error("useRole must be used within a RoleProvider");
  }
  return context;
}
