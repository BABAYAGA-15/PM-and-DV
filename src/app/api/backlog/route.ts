import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

function isDeveloperRequest(request: NextRequest): boolean {
  const role = request.headers.get("x-devpulse-role")?.trim().toUpperCase();
  return role === "DEVELOPER";
}

/**
 * GET /api/backlog
 * Project Manager-only endpoint for Product Backlog & Sprint Planning data.
 */
export async function GET(request: NextRequest) {
  if (isDeveloperRequest(request)) {
    return NextResponse.json(
      { error: "Access Denied: Agile Product Backlog is accessible exclusively to Project Managers." },
      { status: 403 }
    );
  }

  try {
    const backlogTasks = await prisma.task.findMany({
      where: {
        OR: [{ status: "BACKLOG" }, { sprintId: null }],
      },
      include: {
        sprint: true,
        project: true,
      },
      orderBy: [{ code: "asc" }],
    });

    return NextResponse.json(backlogTasks);
  } catch (error) {
    console.error("GET /api/backlog error:", error);
    return NextResponse.json({ error: "Failed to fetch backlog tasks" }, { status: 500 });
  }
}

/**
 * POST /api/backlog
 * Project Manager-only endpoint to promote a backlog item into an active sprint.
 */
export async function POST(request: NextRequest) {
  if (isDeveloperRequest(request)) {
    return NextResponse.json(
      { error: "Access Denied: Only Project Managers can promote backlog items into sprints." },
      { status: 403 }
    );
  }

  try {
    const { taskId, sprintId } = await request.json();
    if (!taskId || !sprintId) {
      return NextResponse.json(
        { error: "taskId and sprintId are required." },
        { status: 400 }
      );
    }

    const updated = await prisma.task.update({
      where: { id: taskId },
      data: {
        sprintId,
        status: "TODO",
      },
      include: {
        sprint: true,
        project: true,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("POST /api/backlog error:", error);
    return NextResponse.json({ error: "Failed to promote backlog task" }, { status: 500 });
  }
}
