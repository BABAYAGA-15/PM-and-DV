import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const sprints = await prisma.sprint.findMany({
      include: {
        tasks: true,
      },
      orderBy: {
        startDate: "asc",
      },
    });

    return NextResponse.json(sprints);
  } catch (error) {
    console.error("GET /api/sprints error:", error);
    return NextResponse.json(
      { error: "Failed to fetch sprints" },
      { status: 500 }
    );
  }
}
