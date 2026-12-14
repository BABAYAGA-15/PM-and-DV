import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { ensureDeveloperAccount } from "@/lib/auth-developer";
import { isValidHttpsUrl, parseDeadlineAndHours } from "@/lib/time-allocation";
import { resolveOrCreateProject } from "@/lib/projects";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const requestRole = request.headers.get("x-devpulse-role")?.trim().toUpperCase();
    const effectiveRole =
      requestRole || (typeof body.role === "string" ? body.role.trim().toUpperCase() : undefined);

    const existingTask = await prisma.task.findUnique({ where: { id } });
    if (!existingTask) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    // Strict RBAC: Only PROJECT_MANAGER / MANAGER can modify assignee, dueDate, allocatedHours, etc.
    const isManagerCaller =
      effectiveRole === undefined ||
      effectiveRole === "PROJECT_MANAGER" ||
      effectiveRole === "MANAGER";

    if (!isManagerCaller) {
      if (
        body.assignedAt !== undefined ||
        body.dueDate !== undefined ||
        body.allocatedHours !== undefined
      ) {
        return NextResponse.json(
          {
            error:
              "Governance Policy: Only the Project Manager can set or modify assigning dates, fixed deadlines, or allocated hours.",
          },
          { status: 400 }
        );
      }
      if (
        body.assignee !== undefined ||
        body.assigneeId !== undefined ||
        body.projectId !== undefined ||
        body.projectName !== undefined ||
        body.description !== undefined ||
        body.managerReview !== undefined ||
        body.isVerified !== undefined ||
        body.verificationAction !== undefined ||
        body.sprintId !== undefined ||
        body.status === "BACKLOG" ||
        existingTask.status === "BACKLOG"
      ) {
        return NextResponse.json(
          {
            error:
              "Governance Policy: Only the Project Manager can modify assignment, project, requirements, backlog/sprint promotion, or verification status.",
          },
          { status: 403 }
        );
      }
    }

    const dataToUpdate: any = {};

    if (body.title !== undefined) dataToUpdate.title = body.title.trim();
    if (body.description !== undefined) dataToUpdate.description = body.description?.trim() || null;
    if (body.type !== undefined || body.issueType !== undefined) {
      const allowedTypes = ["FEATURE", "BUG", "TECH_DEBT"];
      const rawType = String(body.issueType ?? body.type ?? "FEATURE").trim().toUpperCase();
      if (allowedTypes.includes(rawType)) {
        dataToUpdate.type = rawType;
      }
    }
    if (body.priority !== undefined) dataToUpdate.priority = body.priority;
    if (body.storyPoints !== undefined) {
      dataToUpdate.storyPoints = Math.max(0, parseInt(body.storyPoints, 10) || 0);
    }
    if (body.isBlocked !== undefined) dataToUpdate.isBlocked = Boolean(body.isBlocked);

    // Optional Project reassignment (PM Only)
    if (body.projectId !== undefined || body.projectName !== undefined) {
      const resolvedProject = await resolveOrCreateProject({
        projectId: body.projectId,
        projectName: body.projectName,
        fallbackToDefault: false,
      });
      if (!resolvedProject) {
        return NextResponse.json(
          { error: "A valid Project selection or Project Name is required." },
          { status: 400 }
        );
      }
      dataToUpdate.projectId = resolvedProject.id;
    }

    // Handle Assignee / AssigneeId + Auto-Create DeveloperAccount
    const hasAssigneeUpdate = body.assignee !== undefined || body.assigneeId !== undefined;
    const rawAssigneeInput = body.assignee !== undefined ? body.assignee : body.assigneeId;
    let nextAssignee = existingTask.assignee;
    if (hasAssigneeUpdate) {
      const trimmedAssignee =
        typeof rawAssigneeInput === "string" ? rawAssigneeInput.trim() : "";
      const assigneeName =
        trimmedAssignee.length > 0 && trimmedAssignee.toLowerCase() !== "unassigned"
          ? trimmedAssignee
          : null;
      dataToUpdate.assignee = assigneeName;
      nextAssignee = assigneeName;

      if (assigneeName) {
        await ensureDeveloperAccount(assigneeName);
      }
    }

    // Validate assignedAt, dueDate & allocatedHours (PM Only)
    if (body.assignedAt !== undefined && (body.assignedAt === null || body.assignedAt === "")) {
      return NextResponse.json(
        { error: "Assigning Date (assignedAt) cannot be empty." },
        { status: 400 }
      );
    }
    if (body.dueDate !== undefined && (body.dueDate === null || body.dueDate === "")) {
      return NextResponse.json(
        { error: "Fixed Deadline (dueDate) is required and cannot be empty." },
        { status: 400 }
      );
    }
    if (
      body.allocatedHours !== undefined &&
      (body.allocatedHours === null ||
        body.allocatedHours === "" ||
        Number(body.allocatedHours) <= 0)
    ) {
      return NextResponse.json(
        { error: "Allocated Hours (> 0) is required and cannot be empty." },
        { status: 400 }
      );
    }

    const autoAssignmentTimestamp =
      body.assignedAt === undefined && hasAssigneeUpdate && nextAssignee ? new Date() : null;
    const fallbackAssignedAt =
      autoAssignmentTimestamp ?? existingTask.assignedAt ?? existingTask.createdAt ?? new Date();

    const parsedTime = parseDeadlineAndHours(body.dueDate, body.allocatedHours, {
      requireFutureDueDate: false,
      rawAssignedAt: body.assignedAt,
      fallbackAssignedAt,
    });
    if (parsedTime.error) {
      return NextResponse.json({ error: parsedTime.error }, { status: 400 });
    }

    const effectiveAssignedAt =
      parsedTime.assignedAt ?? autoAssignmentTimestamp ?? existingTask.assignedAt ?? existingTask.createdAt ?? new Date();

    if (parsedTime.hasAssignedAtField && parsedTime.assignedAt) {
      dataToUpdate.assignedAt = parsedTime.assignedAt;
    } else if (autoAssignmentTimestamp) {
      dataToUpdate.assignedAt = autoAssignmentTimestamp;
    }

    if (parsedTime.hasDueDateField) {
      dataToUpdate.dueDate = parsedTime.dueDate;
    }
    if (parsedTime.hasAllocatedHoursField) {
      dataToUpdate.allocatedHours = parsedTime.allocatedHours;
    }

    const effectiveDueDate = parsedTime.hasDueDateField ? parsedTime.dueDate : existingTask.dueDate;
    if (
      effectiveDueDate &&
      (parsedTime.hasDueDateField || parsedTime.hasAssignedAtField || Boolean(autoAssignmentTimestamp)) &&
      new Date(effectiveDueDate).getTime() <= effectiveAssignedAt.getTime()
    ) {
      return NextResponse.json(
        {
          error:
            "Deadline Date (dueDate) must be strictly after Assigning Date (assignedAt).",
        },
        { status: 400 }
      );
    }

    const effectiveAllocatedHours = parsedTime.hasAllocatedHoursField
      ? parsedTime.allocatedHours
      : existingTask.allocatedHours;
    if (
      hasAssigneeUpdate &&
      nextAssignee &&
      (!effectiveDueDate ||
        Number.isNaN(new Date(effectiveDueDate).getTime()) ||
        new Date(effectiveDueDate).getTime() <= effectiveAssignedAt.getTime() ||
        !effectiveAllocatedHours ||
        effectiveAllocatedHours <= 0)
    ) {
      return NextResponse.json(
        {
          error:
            "A valid Deadline Date strictly after Assigning Date and positive Allocated Hours (> 0) are required when assigning a task to a developer.",
        },
        { status: 400 }
      );
    }

    // Proof of Work Links (must be valid https:// URLs when provided)
    if (body.gitRepoLink !== undefined) {
      const trimmedGit = typeof body.gitRepoLink === "string" ? body.gitRepoLink.trim() : "";
      if (trimmedGit && !isValidHttpsUrl(trimmedGit)) {
        return NextResponse.json(
          { error: "GitHub Repository link must be a valid https:// URL (e.g. https://github.com/...)." },
          { status: 400 }
        );
      }
      dataToUpdate.gitRepoLink = trimmedGit || null;
    }

    if (body.demoLink !== undefined) {
      const trimmedDemo = typeof body.demoLink === "string" ? body.demoLink.trim() : "";
      if (trimmedDemo && !isValidHttpsUrl(trimmedDemo)) {
        return NextResponse.json(
          { error: "Live Demo link must be a valid https:// URL (e.g. https://...vercel.app)." },
          { status: 400 }
        );
      }
      dataToUpdate.demoLink = trimmedDemo || null;
    }

    // Status update & DONE / IN_REVIEW proof-of-work enforcement
    if (body.status !== undefined) {
      if (body.status === "DONE" || body.status === "IN_REVIEW") {
        const effectiveGit =
          dataToUpdate.gitRepoLink !== undefined
            ? dataToUpdate.gitRepoLink
            : existingTask.gitRepoLink;
        const effectiveDemo =
          dataToUpdate.demoLink !== undefined
            ? dataToUpdate.demoLink
            : existingTask.demoLink;

        if (!isValidHttpsUrl(effectiveGit) || !isValidHttpsUrl(effectiveDemo)) {
          return NextResponse.json(
            {
              error: "GitHub Repository link and Live Demo link are mandatory",
            },
            { status: 400 }
          );
        }

        dataToUpdate.status = body.status;
        if (
          existingTask.status !== body.status ||
          !existingTask.submittedAt ||
          body.gitRepoLink ||
          body.demoLink
        ) {
          dataToUpdate.submittedAt = new Date();
          dataToUpdate.isVerified = false;
        }
      } else {
        dataToUpdate.status = body.status;
        if (existingTask.status === "DONE") {
          dataToUpdate.isVerified = false;
        }
      }
    }

    // PM-Only Verification Action (APPROVE or REJECT)
    if (body.verificationAction === "APPROVE") {
      if (existingTask.status !== "DONE" && dataToUpdate.status !== "DONE") {
        return NextResponse.json(
          { error: "Only tasks in DONE status can be verified." },
          { status: 400 }
        );
      }
      dataToUpdate.isVerified = true;
    } else if (body.verificationAction === "REJECT") {
      dataToUpdate.status = "IN_PROGRESS";
      dataToUpdate.isVerified = false;
    } else if (body.isVerified !== undefined) {
      dataToUpdate.isVerified = Boolean(body.isVerified);
    }

    if (body.progressNotes !== undefined) {
      dataToUpdate.progressNotes = body.progressNotes === null ? null : String(body.progressNotes);
    }
    if (body.managerReview !== undefined) {
      dataToUpdate.managerReview = body.managerReview === null ? null : String(body.managerReview);
    }
    if (body.sprintId !== undefined) {
      dataToUpdate.sprintId = body.sprintId === "" || body.sprintId === null ? null : body.sprintId;
    }

    const updatedTask = await prisma.task.update({
      where: { id },
      data: dataToUpdate,
      include: {
        sprint: true,
        project: true,
      },
    });

    return NextResponse.json(updatedTask);
  } catch (error) {
    console.error("PATCH /api/tasks/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update task" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const requestRole = request.headers.get("x-devpulse-role")?.trim().toUpperCase();
    if (requestRole === "DEVELOPER") {
      return NextResponse.json(
        { error: "Governance Policy: Only the Project Manager can delete tasks." },
        { status: 403 }
      );
    }

    const { id } = await params;

    await prisma.task.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("DELETE /api/tasks/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete task" },
      { status: 500 }
    );
  }
}
