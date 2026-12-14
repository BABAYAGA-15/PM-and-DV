import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { ensureDeveloperAccount } from "@/lib/auth-developer";
import { isValidHttpsUrl, parseDeadlineAndHours } from "@/lib/time-allocation";
import { resolveOrCreateProject } from "@/lib/projects";

export async function GET(request: NextRequest) {
  try {
    const requestRole = request.headers.get("x-devpulse-role")?.trim().toUpperCase();
    const { searchParams } = new URL(request.url);
    const sprintId = searchParams.get("sprintId");
    const status = searchParams.get("status");
    const scope = searchParams.get("scope");

    if (
      requestRole === "DEVELOPER" &&
      (status?.toUpperCase() === "BACKLOG" || scope?.toLowerCase() === "backlog")
    ) {
      return NextResponse.json(
        { error: "Access Denied: Product Backlog data is restricted to Project Managers." },
        { status: 403 }
      );
    }

    const where: any = {};
    if (sprintId) {
      where.sprintId = sprintId === "null" ? null : sprintId;
    }
    if (status) {
      where.status = status;
    } else if (requestRole === "DEVELOPER") {
      // Never expose BACKLOG tasks to Developers
      where.status = { not: "BACKLOG" };
    }

    const tasks = await prisma.task.findMany({
      where,
      include: {
        sprint: true,
        project: true,
      },
      orderBy: [{ code: "asc" }],
    });

    return NextResponse.json(tasks);
  } catch (error) {
    console.error("GET /api/tasks error:", error);
    return NextResponse.json(
      { error: "Failed to fetch tasks" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const requestRole = request.headers.get("x-devpulse-role")?.trim().toUpperCase();
    const body = await request.json();
    const effectiveRole = requestRole || (typeof body.role === "string" ? body.role.trim().toUpperCase() : undefined);

    if (
      effectiveRole !== undefined &&
      effectiveRole !== "MANAGER" &&
      effectiveRole !== "PROJECT_MANAGER"
    ) {
      return NextResponse.json(
        {
          error:
            "Governance Policy: Only the Project Manager can create assignments and set fixed deadlines.",
        },
        { status: 400 }
      );
    }

    if (!body.title || typeof body.title !== "string" || body.title.trim() === "") {
      return NextResponse.json(
        { error: "Title is required" },
        { status: 400 }
      );
    }

    const hasExplicitProjectField =
      body.projectId !== undefined || body.projectName !== undefined;
    const resolvedProject = await resolveOrCreateProject({
      projectId: body.projectId,
      projectName: body.projectName,
      fallbackToDefault: !hasExplicitProjectField,
    });

    if (!resolvedProject) {
      return NextResponse.json(
        { error: "A valid Project selection or Project Name is required." },
        { status: 400 }
      );
    }

    const projectId = resolvedProject.id;
    const projectKey = resolvedProject.key;

    // Generate unique code if not provided
    let code = body.code;
    if (!code) {
      const count = await prisma.task.count();
      let candidateNumber = 101 + count;
      while (await prisma.task.findUnique({ where: { code: `${projectKey}-${candidateNumber}` } })) {
        candidateNumber++;
      }
      code = `${projectKey}-${candidateNumber}`;
    }

    const assigneeName =
      typeof body.assignee === "string" && body.assignee.trim().length > 0
        ? body.assignee.trim()
        : null;

    if (body.assignedAt === null || body.assignedAt === "") {
      return NextResponse.json(
        { error: "Assigning Date (assignedAt) cannot be empty." },
        { status: 400 }
      );
    }

    const defaultAssignedAt = new Date();
    const parsedTime = parseDeadlineAndHours(body.dueDate, body.allocatedHours, {
      requireFutureDueDate: true,
      rawAssignedAt: body.assignedAt,
      fallbackAssignedAt: defaultAssignedAt,
    });

    if (parsedTime.error) {
      return NextResponse.json({ error: parsedTime.error }, { status: 400 });
    }

    const effectiveAssignedAt = parsedTime.assignedAt ?? defaultAssignedAt;

    if (!parsedTime.dueDate) {
      return NextResponse.json(
        { error: "A Fixed Deadline (dueDate) strictly after Assigning Date is required." },
        { status: 400 }
      );
    }

    if (parsedTime.dueDate.getTime() <= effectiveAssignedAt.getTime()) {
      return NextResponse.json(
        { error: "Deadline Date (dueDate) must be strictly after Assigning Date (assignedAt)." },
        { status: 400 }
      );
    }

    if (
      parsedTime.hasAllocatedHoursField &&
      (parsedTime.allocatedHours === null || parsedTime.allocatedHours <= 0)
    ) {
      return NextResponse.json(
        { error: "Allocated Hours must be a positive whole number (> 0)." },
        { status: 400 }
      );
    }

    const effectiveAllocatedHours =
      parsedTime.allocatedHours ??
      Math.max(
        1,
        Math.round((parsedTime.dueDate.getTime() - effectiveAssignedAt.getTime()) / (1000 * 60 * 60))
      );

    // Validate proof-of-work links if created directly as DONE or IN_REVIEW
    const status = body.status || "TODO";
    let gitRepoLink = typeof body.gitRepoLink === "string" ? body.gitRepoLink.trim() || null : null;
    let demoLink = typeof body.demoLink === "string" ? body.demoLink.trim() || null : null;
    let submittedAt: Date | null = null;

    if (status === "DONE" || status === "IN_REVIEW") {
      if (!isValidHttpsUrl(gitRepoLink) || !isValidHttpsUrl(demoLink)) {
        return NextResponse.json(
          {
            error: "GitHub Repository link and Live Demo link are mandatory",
          },
          { status: 400 }
        );
      }
      submittedAt = new Date();
    }

    // Auto-create DeveloperAccount if assigned developer doesn't have an account yet
    if (assigneeName) {
      await ensureDeveloperAccount(assigneeName);
    }

    const allowedTypes = ["FEATURE", "BUG", "TECH_DEBT"] as const;
    const rawIssueType =
      typeof (body.issueType ?? body.type) === "string"
        ? String(body.issueType ?? body.type).trim().toUpperCase()
        : "FEATURE";
    const resolvedType = (allowedTypes as readonly string[]).includes(rawIssueType)
      ? (rawIssueType as "FEATURE" | "BUG" | "TECH_DEBT")
      : "FEATURE";

    const newTask = await prisma.task.create({
      data: {
        code,
        title: body.title.trim(),
        description: body.description?.trim() || null,
        type: resolvedType,
        status,
        priority: body.priority || "MEDIUM",
        storyPoints: Math.max(0, parseInt(body.storyPoints, 10) || 0),
        isBlocked: Boolean(body.isBlocked),
        assignee: assigneeName,
        assignedAt: effectiveAssignedAt,
        dueDate: parsedTime.dueDate,
        allocatedHours: effectiveAllocatedHours,
        gitRepoLink,
        demoLink,
        submittedAt,
        isVerified: false,
        progressNotes: body.progressNotes?.trim() || null,
        projectId,
        sprintId: body.sprintId || null,
      },
      include: {
        sprint: true,
        project: true,
      },
    });

    return NextResponse.json(newTask, { status: 201 });
  } catch (error) {
    console.error("POST /api/tasks error:", error);
    return NextResponse.json(
      { error: "Failed to create task" },
      { status: 500 }
    );
  }
}
