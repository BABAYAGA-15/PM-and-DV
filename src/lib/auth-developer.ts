import prisma from "@/lib/prisma";

export const INITIAL_DEVELOPERS = [
  "Marcus Vance",
  "Sarah Chen",
  "Elena Rostova",
  "Alex Rivera",
];

export function normalizeNameForMatch(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Verifies a submitted developer password against the stored password.
 * - Trims leading/trailing whitespace on submitted password.
 * - If the account still uses its default password (<firstName>@DevPulse or <username>@DevPulse),
 *   accepts <username>@DevPulse (and <firstName>@DevPulse) matching the username
 *   case-insensitively while preserving the exact "@DevPulse" suffix.
 * - If a custom password has been set, requires an exact match against the stored password.
 */
export function verifyDeveloperPassword(
  accountUsername: string,
  storedPassword: string,
  submittedPassword: string
): boolean {
  const trimmedPass = submittedPassword.trim();
  if (!trimmedPass) return false;

  if (trimmedPass === storedPassword) {
    return true;
  }

  const normalizedFullUser = normalizeNameForMatch(accountUsername);
  const firstNameLower = normalizedFullUser.split(" ")[0];
  const suffix = "@DevPulse";

  const storedUsesDefault =
    storedPassword === `${firstNameLower}${suffix}` ||
    storedPassword === `${normalizedFullUser}${suffix}` ||
    (storedPassword.endsWith(suffix) &&
      (normalizeNameForMatch(storedPassword.slice(0, -suffix.length)) === normalizedFullUser ||
        normalizeNameForMatch(storedPassword.slice(0, -suffix.length)) === firstNameLower));

  if (!storedUsesDefault) {
    return false;
  }

  if (!trimmedPass.endsWith(suffix)) {
    return false;
  }

  const submittedPrefix = normalizeNameForMatch(trimmedPass.slice(0, -suffix.length));
  return submittedPrefix === normalizedFullUser || submittedPrefix === firstNameLower;
}

/**
 * Ensures a DeveloperAccount exists for a given assignee name.
 * Performs a case-insensitive check. If missing, automatically creates one with:
 * - username: assigneeName (retains original casing, e.g. "MANU")
 * - password: <firstNameLower>@DevPulse (e.g. "manu@DevPulse")
 */
export async function ensureDeveloperAccount(assigneeName: string) {
  const trimmed = assigneeName.trim();
  if (!trimmed) return null;

  const targetNorm = normalizeNameForMatch(trimmed);
  const allAccounts = await prisma.developerAccount.findMany();
  const existing = allAccounts.find(
    (acc) => normalizeNameForMatch(acc.username) === targetNorm
  );

  if (existing) {
    return existing;
  }

  const firstNameLower = trimmed.split(/\s+/)[0].toLowerCase();
  const defaultPassword = `${firstNameLower}@DevPulse`;

  const newAccount = await prisma.developerAccount.create({
    data: {
      username: trimmed,
      password: defaultPassword,
    },
  });

  return newAccount;
}

/**
 * Finds a DeveloperAccount case-insensitively.
 * If no DeveloperAccount row exists yet, checks all Task records (case-insensitively)
 * and INITIAL_DEVELOPERS. If at least one task is assigned to them or they are in the
 * initial roster, auto-creates their DeveloperAccount on the fly with default password
 * <firstNameLower>@DevPulse BEFORE validating login or reset!
 */
export async function findOrCreateDeveloperAccount(usernameInput: string) {
  const trimmed = usernameInput.trim();
  if (!trimmed) return null;

  const targetNorm = normalizeNameForMatch(trimmed);

  // 1. Check existing DeveloperAccount case-insensitively
  const allAccounts = await prisma.developerAccount.findMany();
  const existing = allAccounts.find(
    (acc) => normalizeNameForMatch(acc.username) === targetNorm
  );

  if (existing) {
    return existing;
  }

  // 2. Check all tasks in SQLite for any task with this assignee (case-insensitive)
  const allTasks = await prisma.task.findMany({ select: { assignee: true } });
  const matchingTask = allTasks.find(
    (t) => t.assignee && normalizeNameForMatch(t.assignee) === targetNorm
  );

  let targetUsername = matchingTask?.assignee?.trim();

  // 3. Check initial roster if not found in tasks
  if (!targetUsername) {
    const matchedRoster = INITIAL_DEVELOPERS.find(
      (name) => normalizeNameForMatch(name) === targetNorm
    );
    if (matchedRoster) {
      targetUsername = matchedRoster;
    }
  }

  if (targetUsername) {
    return ensureDeveloperAccount(targetUsername);
  }

  return null;
}
