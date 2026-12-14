import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import {
  INITIAL_DEVELOPERS,
  ensureDeveloperAccount,
  findOrCreateDeveloperAccount,
  verifyDeveloperPassword,
} from "@/lib/auth-developer";

// POST /api/auth/developer (Developer Login with Case-Insensitive Lookup)
export async function POST(request: NextRequest) {
  try {
    const { username, password } = await request.json();
    const trimmedUser = typeof username === "string" ? username.trim() : "";
    const trimmedPass = typeof password === "string" ? password.trim() : "";

    if (!trimmedUser || !trimmedPass) {
      return NextResponse.json(
        { error: "Username and password are required." },
        { status: 400 }
      );
    }

    // Case-insensitive lookup; auto-creates DeveloperAccount if tasks exist for this assignee
    const account = await findOrCreateDeveloperAccount(trimmedUser);

    if (!account) {
      return NextResponse.json(
        {
          error: `Developer "${trimmedUser}" has no assigned tasks yet or is not in the team roster. Ask your Project Manager to assign a task to you first.`,
        },
        { status: 404 }
      );
    }

    const isPasswordValid = verifyDeveloperPassword(
      account.username,
      account.password,
      trimmedPass
    );

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "Incorrect password. Password must follow the format: <yourname>@DevPulse or your updated password." },
        { status: 401 }
      );
    }

    // Return account.username with original casing (e.g. "MANU") so session matches tasks
    return NextResponse.json({
      success: true,
      username: account.username,
      hasRecoveryHint: Boolean(account.recoveryHint),
    });
  } catch (error) {
    console.error("POST /api/auth/developer error:", error);
    return NextResponse.json({ error: "Failed to authenticate developer." }, { status: 500 });
  }
}

// PATCH /api/auth/developer (Change Password - Anytime, Case-Insensitive Lookup)
export async function PATCH(request: NextRequest) {
  try {
    const { username, currentPassword, newPassword, recoveryHint } = await request.json();
    const trimmedUser = typeof username === "string" ? username.trim() : "";
    const trimmedCurr = typeof currentPassword === "string" ? currentPassword.trim() : "";
    const trimmedNew = typeof newPassword === "string" ? newPassword.trim() : "";

    if (!trimmedUser || !trimmedCurr || !trimmedNew) {
      return NextResponse.json(
        { error: "Username, current password, and new password are required." },
        { status: 400 }
      );
    }

    const account = await findOrCreateDeveloperAccount(trimmedUser);

    if (!account) {
      return NextResponse.json({ error: "Developer account not found." }, { status: 404 });
    }

    const isCurrentValid = verifyDeveloperPassword(
      account.username,
      account.password,
      trimmedCurr
    );

    if (!isCurrentValid) {
      return NextResponse.json({ error: "Current password does not match." }, { status: 401 });
    }

    if (trimmedNew.length < 4) {
      return NextResponse.json(
        { error: "New password must be at least 4 characters long." },
        { status: 400 }
      );
    }

    const updated = await prisma.developerAccount.update({
      where: { id: account.id },
      data: {
        password: trimmedNew,
        recoveryHint: typeof recoveryHint === "string" ? recoveryHint.trim() : account.recoveryHint,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Password updated successfully.",
      username: updated.username,
      hasRecoveryHint: Boolean(updated.recoveryHint),
    });
  } catch (error) {
    console.error("PATCH /api/auth/developer error:", error);
    return NextResponse.json({ error: "Failed to update password." }, { status: 500 });
  }
}

// PUT /api/auth/developer (Forgot Password Reset: SELF_RESET or ADMIN_RESET)
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, username, verification, newPassword } = body;
    const trimmedUser = username?.trim();

    if (!trimmedUser) {
      return NextResponse.json({ error: "Username is required." }, { status: 400 });
    }

    const account = await findOrCreateDeveloperAccount(trimmedUser);
    if (!account) {
      return NextResponse.json(
        { error: `Developer "${trimmedUser}" account not found in the system.` },
        { status: 404 }
      );
    }

    const firstNameLower = account.username.trim().split(/\s+/)[0].toLowerCase();

    // 1. ADMIN_RESET: Triggered by Project Manager
    if (action === "ADMIN_RESET") {
      const defaultPassword = `${firstNameLower}@DevPulse`;
      await prisma.developerAccount.update({
        where: { id: account.id },
        data: {
          password: defaultPassword,
          recoveryHint: null,
        },
      });

      return NextResponse.json({
        success: true,
        message: `Credentials for ${account.username} have been reset to default password: ${defaultPassword}`,
        username: account.username,
        defaultPassword,
      });
    }

    // 2. SELF_RESET: Triggered by Developer on "Forgot Password?"
    if (action === "SELF_RESET" || !action) {
      const trimmedVerification = verification?.trim();
      const trimmedNewPass = newPassword?.trim();

      if (!trimmedVerification) {
        return NextResponse.json(
          { error: "Please enter your Recovery Hint or an assigned Task Code for verification." },
          { status: 400 }
        );
      }

      if (!trimmedNewPass || trimmedNewPass.length < 4) {
        return NextResponse.json(
          { error: "New password must be at least 4 characters long." },
          { status: 400 }
        );
      }

      let isVerified = false;

      // Verification check 1: Match saved recoveryHint (case-insensitive)
      if (
        account.recoveryHint &&
        account.recoveryHint.trim().toLowerCase() === trimmedVerification.toLowerCase()
      ) {
        isVerified = true;
      }

      // Verification check 2: Match any task code assigned to this developer
      // Task code compared case-insensitively (task.code.trim().toUpperCase() === verification.trim().toUpperCase())
      if (!isVerified) {
        const allTasks = await prisma.task.findMany({
          select: { code: true, assignee: true },
        });

        const targetAccountLower = account.username.trim().toLowerCase();
        const verificationUpper = trimmedVerification.toUpperCase();

        const taskMatch = allTasks.some(
          (t) =>
            t.assignee &&
            t.assignee.trim().toLowerCase() === targetAccountLower &&
            t.code.trim().toUpperCase() === verificationUpper
        );

        if (taskMatch) {
          isVerified = true;
        }
      }

      if (!isVerified) {
        return NextResponse.json(
          {
            error:
              "Verification failed. The entered code does not match your saved Recovery Hint or any Task Code assigned to you (e.g. CS-103).",
          },
          { status: 400 }
        );
      }

      // Update password
      await prisma.developerAccount.update({
        where: { id: account.id },
        data: {
          password: trimmedNewPass,
        },
      });

      return NextResponse.json({
        success: true,
        message: `Password reset successfully for ${account.username}. You can now log in with your new password.`,
        username: account.username,
      });
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch (error) {
    console.error("PUT /api/auth/developer error:", error);
    return NextResponse.json({ error: "Failed to reset password." }, { status: 500 });
  }
}

// GET /api/auth/developer (List developer accounts & hint status)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const username = searchParams.get("username")?.trim();

    if (username) {
      const account = await findOrCreateDeveloperAccount(username);
      if (!account) {
        return NextResponse.json({ error: "Account not found." }, { status: 404 });
      }

      return NextResponse.json({
        username: account.username,
        hasRecoveryHint: Boolean(account.recoveryHint),
        updatedAt: account.updatedAt,
      });
    }

    // Auto-sync any assignees from Task into accounts list
    const allTasks = await prisma.task.findMany({ select: { assignee: true } });
    const taskAssignees = allTasks
      .map((t) => t.assignee?.trim())
      .filter((name): name is string => Boolean(name && name.length > 0));

    const fullRoster = Array.from(new Set([...INITIAL_DEVELOPERS, ...taskAssignees]));
    for (const name of fullRoster) {
      await ensureDeveloperAccount(name);
    }

    const accounts = await prisma.developerAccount.findMany({
      orderBy: { username: "asc" },
      select: {
        id: true,
        username: true,
        recoveryHint: true,
        updatedAt: true,
        createdAt: true,
      },
    });

    const enriched = accounts.map((acc) => ({
      id: acc.id,
      username: acc.username,
      hasRecoveryHint: Boolean(acc.recoveryHint),
      updatedAt: acc.updatedAt,
      createdAt: acc.createdAt,
    }));

    return NextResponse.json(enriched);
  } catch (error) {
    console.error("GET /api/auth/developer error:", error);
    return NextResponse.json({ error: "Failed to fetch accounts." }, { status: 500 });
  }
}
