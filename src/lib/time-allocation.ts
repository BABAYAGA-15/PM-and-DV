export interface DeadlineStatus {
  hasDeadline: boolean;
  durationLabel: string | null;
  budgetLabel: string | null;
  assignedLabel: string | null;
  dueLabel: string | null;
  remainingLabel: string | null;
  submittedLabel: string | null;
  isOverdue: boolean;
  isSubmittedLate: boolean;
  isUrgent: boolean;
  badgeClasses: string;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Formats a Date or ISO string consistently as "DD MMM YYYY, HH:MM".
 */
export function formatTaskDateTime(dateInput: string | Date | null | undefined): string | null {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

/**
 * Validates that a string is a properly formatted HTTP or HTTPS URL.
 */
export function isValidHttpUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      Boolean(
        parsed.hostname &&
          (parsed.hostname === "localhost" || parsed.hostname.includes("."))
      )
    );
  } catch {
    return false;
  }
}

/**
 * Validates that a string is a properly formatted HTTPS URL.
 */
export function isValidHttpsUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === "https:" &&
      Boolean(parsed.hostname && parsed.hostname.includes("."))
    );
  } catch {
    return false;
  }
}

/**
 * Validates that a string is a properly formatted GitHub HTTPS repository/PR URL (https://github.com/...).
 */
export function isValidGitHubUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const isGitHubHost = host === "github.com" || host === "www.github.com";
    const pathSegments = parsed.pathname.split("/").filter(Boolean);
    return parsed.protocol === "https:" && isGitHubHost && pathSegments.length >= 1;
  } catch {
    return false;
  }
}

/**
 * Formats allocated hours into a concise human-readable duration label.
 */
export function formatDurationHours(hours: number | null | undefined): string | null {
  if (hours == null || hours <= 0) return null;
  if (hours >= 24 && hours % 24 === 0) {
    const days = hours / 24;
    return `${days}d (${hours}h)`;
  }
  return `${hours}h`;
}

/**
 * Formats a Date or ISO string into a local datetime-local input value (YYYY-MM-DDTHH:mm).
 */
export function toDateTimeLocalValue(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

/**
 * Parses and validates PM-assigned assignedAt, dueDate, and allocatedHours from API payloads.
 */
export function parseDeadlineAndHours(
  rawDueDate: unknown,
  rawAllocatedHours: unknown,
  options: { requireFutureDueDate?: boolean; rawAssignedAt?: unknown; fallbackAssignedAt?: Date } = {}
): {
  error?: string;
  hasAssignedAtField: boolean;
  assignedAt: Date | null;
  hasDueDateField: boolean;
  dueDate: Date | null;
  hasAllocatedHoursField: boolean;
  allocatedHours: number | null;
} {
  const hasAssignedAtField = options.rawAssignedAt !== undefined;
  const hasDueDateField = rawDueDate !== undefined;
  const hasAllocatedHoursField = rawAllocatedHours !== undefined;

  let assignedAt: Date | null = null;
  if (
    options.rawAssignedAt !== undefined &&
    options.rawAssignedAt !== null &&
    options.rawAssignedAt !== ""
  ) {
    const parsedAssigned = new Date(String(options.rawAssignedAt));
    if (Number.isNaN(parsedAssigned.getTime())) {
      return {
        error: "Invalid Assigning Date (assignedAt) format.",
        hasAssignedAtField,
        assignedAt: null,
        hasDueDateField,
        dueDate: null,
        hasAllocatedHoursField,
        allocatedHours: null,
      };
    }
    assignedAt = parsedAssigned;
  }

  let allocatedHours: number | null = null;
  if (rawAllocatedHours !== undefined && rawAllocatedHours !== null && rawAllocatedHours !== "") {
    const parsed = parseInt(String(rawAllocatedHours), 10);
    if (Number.isNaN(parsed) || parsed <= 0) {
      return {
        error: "Allocated hours must be a positive whole number.",
        hasAssignedAtField,
        assignedAt,
        hasDueDateField,
        dueDate: null,
        hasAllocatedHoursField,
        allocatedHours: null,
      };
    }
    allocatedHours = parsed;
  }

  let dueDate: Date | null = null;
  if (rawDueDate !== undefined && rawDueDate !== null && rawDueDate !== "") {
    const parsedDate = new Date(String(rawDueDate));
    if (Number.isNaN(parsedDate.getTime())) {
      return {
        error: "Invalid fixed deadline (dueDate) format.",
        hasAssignedAtField,
        assignedAt,
        hasDueDateField,
        dueDate: null,
        hasAllocatedHoursField,
        allocatedHours,
      };
    }
    const compareAssignedAt = assignedAt ?? options.fallbackAssignedAt;
    if (compareAssignedAt && parsedDate.getTime() <= compareAssignedAt.getTime()) {
      return {
        error: "Deadline Date (dueDate) must be strictly after Assigning Date (assignedAt).",
        hasAssignedAtField,
        assignedAt,
        hasDueDateField,
        dueDate: null,
        hasAllocatedHoursField,
        allocatedHours,
      };
    }
    if (options.requireFutureDueDate && !compareAssignedAt && parsedDate.getTime() <= Date.now()) {
      return {
        error: "Fixed deadline (dueDate) must be a valid future date and time.",
        hasAssignedAtField,
        assignedAt,
        hasDueDateField,
        dueDate: null,
        hasAllocatedHoursField,
        allocatedHours,
      };
    }
    dueDate = parsedDate;
  }

  return {
    hasAssignedAtField,
    assignedAt,
    hasDueDateField,
    dueDate,
    hasAllocatedHoursField,
    allocatedHours,
  };
}

function formatDiffDuration(absMs: number): string {
  const absHours = Math.floor(absMs / (1000 * 60 * 60));
  const absMins = Math.floor((absMs / (1000 * 60)) % 60);
  if (absHours >= 24) {
    const days = Math.floor(absHours / 24);
    return `${days}d ${absHours % 24}h`;
  }
  if (absHours > 0) {
    return `${absHours}h ${absMins}m`;
  }
  return `${Math.max(1, absMins)}m`;
}

/**
 * Computes display labels, late/overdue detection, and urgency styling for a task's deadline.
 */
export function getDeadlineStatus(
  allocatedHours: number | null | undefined,
  dueDate: string | Date | null | undefined,
  submittedAt?: string | Date | null,
  taskStatus?: string,
  assignedAt?: string | Date | null
): DeadlineStatus {
  const durationLabel = formatDurationHours(allocatedHours);
  const budgetLabel =
    allocatedHours != null && allocatedHours > 0 ? `${allocatedHours}h budget` : null;
  const assignedLabel = formatTaskDateTime(assignedAt);
  const parsedDue = dueDate ? new Date(dueDate) : null;
  const hasValidDue = Boolean(parsedDue && !Number.isNaN(parsedDue.getTime()));
  const parsedSubmitted = submittedAt ? new Date(submittedAt) : null;
  const hasValidSubmitted = Boolean(parsedSubmitted && !Number.isNaN(parsedSubmitted.getTime()));

  if (!durationLabel && !hasValidDue) {
    return {
      hasDeadline: false,
      durationLabel: null,
      budgetLabel: null,
      assignedLabel,
      dueLabel: null,
      remainingLabel: null,
      submittedLabel: null,
      isOverdue: false,
      isSubmittedLate: false,
      isUrgent: false,
      badgeClasses: "bg-slate-800/70 text-slate-400 border-slate-700/60",
    };
  }

  let dueLabel: string | null = null;
  let remainingLabel: string | null = null;
  let submittedLabel: string | null = null;
  let isOverdue = false;
  let isSubmittedLate = false;
  let isUrgent = false;

  if (parsedSubmitted && hasValidSubmitted) {
    submittedLabel = formatTaskDateTime(parsedSubmitted);
  }

  if (parsedDue && hasValidDue) {
    dueLabel = formatTaskDateTime(parsedDue);

    if (taskStatus === "DONE") {
      if (parsedSubmitted && hasValidSubmitted && parsedSubmitted.getTime() > parsedDue.getTime()) {
        isSubmittedLate = true;
        remainingLabel = `Submitted Late (+${formatDiffDuration(
          parsedSubmitted.getTime() - parsedDue.getTime()
        )})`;
      } else {
        remainingLabel = "Submitted On Time";
      }
    } else {
      const diffMs = parsedDue.getTime() - Date.now();
      if (diffMs < 0) {
        isOverdue = true;
        remainingLabel = `Overdue (${formatDiffDuration(Math.abs(diffMs))})`;
      } else {
        if (diffMs <= 6 * 60 * 60 * 1000) {
          isUrgent = true;
        }
        remainingLabel = `${formatDiffDuration(diffMs)} left`;
      }
    }
  }

  let badgeClasses = "bg-indigo-500/10 text-indigo-300 border-indigo-500/30";
  if (isSubmittedLate || isOverdue) {
    badgeClasses = "bg-rose-500/15 text-rose-300 border-rose-500/40";
  } else if (taskStatus === "DONE") {
    badgeClasses = "bg-emerald-500/10 text-emerald-300 border-emerald-500/30";
  } else if (isUrgent) {
    badgeClasses = "bg-amber-500/15 text-amber-300 border-amber-500/40";
  }

  return {
    hasDeadline: true,
    durationLabel,
    budgetLabel,
    assignedLabel,
    dueLabel,
    remainingLabel,
    submittedLabel,
    isOverdue,
    isSubmittedLate,
    isUrgent,
    badgeClasses,
  };
}
