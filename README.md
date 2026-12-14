# DevPulse SEPM — Agile Project Management & Developer Accountability Suite

**DevPulse** is a full-stack Software Engineering and Project Management (SEPM) web application designed to enforce structured project governance, strict time-bound task delegation, and verifiable developer proof-of-work.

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
