import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { resolveOrCreateProject } from "@/lib/projects";

export async function GET() {
  try {
    const projects = await prisma.project.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { tasks: true },
        },
      },
    });
    return NextResponse.json(projects);
  } catch (error) {
    console.error("GET /api/projects error:", error);
    return NextResponse.json(
      { error: "Failed to fetch projects" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const requestRole = request.headers.get("x-devpulse-role")?.trim().toUpperCase();
    const body = await request.json();
    const effectiveRole =
      requestRole || (typeof body.role === "string" ? body.role.trim().toUpperCase() : undefined);

    if (
      effectiveRole !== undefined &&
      effectiveRole !== "MANAGER" &&
      effectiveRole !== "PROJECT_MANAGER"
    ) {
      return NextResponse.json(
        { error: "Governance Policy: Only the Project Manager can create projects." },
        { status: 400 }
      );
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json(
        { error: "Project name is required." },
        { status: 400 }
      );
    }

    const project = await resolveOrCreateProject({ projectName: name });
    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects error:", error);
    return NextResponse.json(
      { error: "Failed to create project" },
      { status: 500 }
    );
  }
}
