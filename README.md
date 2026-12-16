# DevPulse SEPM — Agile Project Management & Developer Accountability Suite

**DevPulse** is a full-stack Software Engineering and Project Management (SEPM) web application designed to enforce structured project governance, strict time-bound task delegation, and verifiable developer proof of work.

---

## Why We Built This

Traditional task trackers often suffer from three major real-world execution gaps in academic and engineering teams:

1. **Blurred Role Boundaries:** Developers and managers frequently share unrestricted access to backlog planning and deadline editing, leading to unapproved scope changes and shifting due dates.
2. **Unverified Task Completion:** Team members can drag a task to **Done** without providing concrete evidence that the code was pushed or deployed.
3. **Lack of Time-Bound Accountability:** Without fixed start timestamps, hard deadlines, and allocated hour budgets, schedule slippage goes unnoticed until final reviews.

**DevPulse** solves these problems by enforcing strict separation of duties—giving Project Managers exclusive control over project delegation, fixed timelines, and final verification, while giving Developers a focused workspace where every completed task requires validated GitHub and live deployment links.

---

## How It Works (End-to-End Workflow)

1. **Role-Based Sign-In:**
   * Users select either the **Project Manager** or **Developer** workspace at login.
   * Sessions are strictly isolated so Developers only see tasks assigned to their name, while Project Managers oversee all projects, assignments, and backlog items.
2. **Project & Fixed-Time Delegation (Manager Phase):**
   * The Project Manager selects or creates a **Project**, assigns a **Developer**, and locks in an **Assigning Date** (`assignedAt`), **Deadline Date** (`dueDate`), and **Allocated Hours** (`allocatedHours`).
   * Developers view these dates and real-time countdown timers as read-only constraints.
3. **Execution & Proof-of-Work Submission (Developer Phase):**
   * Developers track their tasks via their personal **Dashboard** and interactive **Sprint Board**.
   * When moving a task to **Done**, the system intercepts the action and requires two valid URLs: a **GitHub Repository Link** and a **Live Demo Link**.
4. **Audit & Verification (Manager Review Phase):**
   * Completed tasks enter a **Pending PM Review** state with clickable `GitHub Repo` and `Live Demo` badges.
   * The Project Manager inspects the live deployment and source code, then clicks **Approve & Verify** (marking `isVerified: true`) or **Request Revision** (returning the task to `IN_PROGRESS`).

---

## Implementation Architecture

### 1. Database Schema (`Prisma ORM`)
The core `Task` model in `prisma/schema.prisma` enforces accountability at the data layer:
* **Governance & Scheduling:** `assignedAt`, `dueDate`, `allocatedHours`, and project linkage (`projectId` / `projectName`).
* **Proof-of-Work & Audit:** `gitRepoLink`, `demoLink`, `submittedAt`, and `isVerified` (boolean flag controlled exclusively by Project Managers).

### 2. Frontend & Role-Based UI (`Next.js App Router + Tailwind CSS`)
* **Conditional Navigation & Route Guards:** Hides the **Agile Product Backlog & Sprint Planning** tab from all `DEVELOPER` sessions and redirects unauthorized URL access back to `/dashboard`.
* **Synchronized Date & Hour Calculator:** Automatically computes `allocatedHours` from the exact duration between `assignedAt` and `dueDate`, supporting both quick presets and custom Day/Month/Year/Time inputs.
* **Proof-of-Work Interception Modal:** Validates URL formatting client-side before enabling task completion and displays clickable link pills directly on task rows and Kanban cards.

### 3. Backend API Validation (`Next.js Route Handlers`)
* **`POST /api/tasks` & `PATCH /api/tasks/[id]`:** Enforces server-side role checks (`PROJECT_MANAGER` vs. `DEVELOPER`), rejects missing or invalid deadlines (`dueDate <= assignedAt`), and blocks `DONE` transitions unless both `gitRepoLink` and `demoLink` are present.
* **Session & Auth Hygiene:** Validates case-insensitive developer credentials (`<yourname>@DevPulse` or updated custom passwords) and clears all storage/form states upon logout.

---

## Key Features

### 1. Role-Based Access Control (RBAC)
* **Project Manager Workspace:**
  * Create and assign projects and tasks directly to developers.
  * Exclusive access to the **Agile Product Backlog & Sprint Planning** view (completely restricted from Developer accounts).
  * Audit completed submissions, inspect live deployments and source code, and **Approve & Verify** or **Request Revision**.
* **Developer Workspace:**
  * Isolated, personal dashboard and Kanban **Sprint Board** filtered strictly to tasks assigned to the logged-in developer.
  * Real-time countdown timers and read-only visibility into manager-assigned deadlines and allocated hours.
  * Self-service password management and clean session teardown on logout.

### 2. Manager-Only Fixed Time Allocation
* Only **Project Managers** can define or modify the **Assigning Date** (`assignedAt`), **Deadline Date** (`dueDate`), and **Allocated Hours** (`allocatedHours`).
* Supports quick duration presets (`4h`, `8h`, `24h`, `48h`, `1 Week`, `+2 Weeks`, `+1 Month`, `+3 Months`) as well as custom **Day, Month, Year, and Time** controls with automatic hour calculation.
* Automatically flags overdue or late submissions when `submittedAt > dueDate`.

### 3. Mandatory Proof-of-Work Verification
* Developers cannot mark any task as **Done** without submitting two mandatory, validated URLs:
  1. **GitHub Repository / PR Link** (`https://github.com/...`)
  2. **Live Demo / Deployment Link** (`https://...`)
* Submitted links are displayed directly on both the Developer and Project Manager portals with **Pending PM Review** / **Verified** status indicators.

---

## Tech Stack

* **Framework:** Next.js (App Router), React, TypeScript
* **Styling & UI:** Tailwind CSS, Lucide Icons
* **Database & ORM:** Prisma ORM, SQLite (Local Development) / PostgreSQL (Production)
* **Authentication:** Role-based credential & session validation
