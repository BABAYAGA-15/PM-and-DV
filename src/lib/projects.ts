import prisma from "@/lib/prisma";

/**
 * Generates a short unique uppercase project key from a project name.
 */
async function generateUniqueProjectKey(projectName: string): Promise<string> {
  const words = projectName
    .trim()
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);

  let baseKey = "";
  if (words.length >= 2) {
    baseKey = words
      .slice(0, 4)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  } else if (words.length === 1) {
    baseKey = words[0].slice(0, 3).toUpperCase();
  }

  if (baseKey.length < 2) {
    baseKey = (baseKey + "PRJ").slice(0, 3);
  }

  let candidate = baseKey;
  let suffix = 2;
  while (await prisma.project.findUnique({ where: { key: candidate } })) {
    candidate = `${baseKey}${suffix}`;
    suffix++;
  }
  return candidate;
}

/**
 * Resolves an existing Project by ID or name (case-insensitive), or creates a new Project if a new name is provided.
 */
export async function resolveOrCreateProject(options: {
  projectId?: unknown;
  projectName?: unknown;
  fallbackToDefault?: boolean;
}) {
  const rawId = typeof options.projectId === "string" ? options.projectId.trim() : "";
  const rawName = typeof options.projectName === "string" ? options.projectName.trim() : "";

  if (rawId) {
    const foundById = await prisma.project.findUnique({ where: { id: rawId } });
    if (foundById) return foundById;
  }

  if (rawName) {
    const allProjects = await prisma.project.findMany();
    const existingByName = allProjects.find(
      (p) => p.name.trim().toLowerCase() === rawName.toLowerCase()
    );
    if (existingByName) return existingByName;

    const key = await generateUniqueProjectKey(rawName);
    return prisma.project.create({
      data: {
        name: rawName,
        key,
      },
    });
  }

  if (options.fallbackToDefault) {
    return prisma.project.findFirst({ orderBy: { createdAt: "asc" } });
  }

  return null;
}
