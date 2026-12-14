import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

/**
 * POST /api/tasks/[id]/verify
 * Project Manager-only endpoint to approve & verify a DONE submission,
 * or reject it back to IN_PROGRESS for revision.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const requestRole = request.headers.get("x-devpulse-role")?.trim().toUpperCase();
    const body = await request.json();
    const effectiveRole =
      requestRole || (typeof body.role === "string" ? body.role.trim().toUpperCase() : undefined);

    if (effectiveRole === "DEVELOPER") {
      return NextResponse.json(
        { error: "Governance Policy: Only the Project Manager can verify or reject task submissions." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const action = typeof body.action === "string" ? body.action.trim().toUpperCase() : "";

    const existingTask = await prisma.task.findUnique({ where: { id } });
    if (!existingTask) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    if (action === "APPROVE") {
      if (existingTask.status !== "DONE") {
        return NextResponse.json(
          { error: "Task must be in DONE status with proof of work before verification." },
          { status: 400 }
        );
      }

      const updated = await prisma.task.update({
        where: { id },
        data: {
          isVerified: true,
          ...(typeof body.managerReview === "string" && body.managerReview.trim().length > 0
            ? { managerReview: body.managerReview.trim() }
            : {}),
        },
        include: {
          sprint: true,
          project: true,
        },
      });

      return NextResponse.json(updated);
    }

    if (action === "REJECT") {
      const updated = await prisma.task.update({
        where: { id },
        data: {
          status: "IN_PROGRESS",
          isVerified: false,
          ...(typeof body.managerReview === "string"
            ? { managerReview: body.managerReview.trim() || null }
            : {}),
        },
        include: {
          sprint: true,
          project: true,
        },
      });

      return NextResponse.json(updated);
    }

    return NextResponse.json(
      { error: "Invalid verification action. Must be APPROVE or REJECT." },
      { status: 400 }
    );
  } catch (error) {
    console.error("POST /api/tasks/[id]/verify error:", error);
    return NextResponse.json(
      { error: "Failed to process verification action" },
      { status: 500 }
    );
  }
}
