import { PrismaClient, TaskType, TaskStatus } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // Clean existing data
  await prisma.task.deleteMany()
  await prisma.sprint.deleteMany()
  await prisma.project.deleteMany()

  // 1. Create Project
  const project = await prisma.project.create({
    data: {
      name: 'CloudScale API',
      key: 'CS',
      description: 'High-throughput cloud-native API gateway and distributed microservices infrastructure.',
    },
  })

  console.log(`Created project: ${project.name} (${project.key})`)

  // Dates for sprints
  const now = new Date()
  const sprint1Start = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000)
  const sprint1End = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)

  const sprint2Start = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)
  const sprint2End = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000)

  const sprint3Start = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000)
  const sprint3End = new Date(now.getTime() + 12 * 24 * 60 * 60 * 1000)

  // 2. Create Sprints
  const sprint1 = await prisma.sprint.create({
    data: {
      name: 'Sprint 1 - Foundation & Core Routing',
      status: 'COMPLETED',
      startDate: sprint1Start,
      endDate: sprint1End,
      projectId: project.id,
    },
  })

  const sprint2 = await prisma.sprint.create({
    data: {
      name: 'Sprint 2 - Auth & Rate Limiting',
      status: 'COMPLETED',
      startDate: sprint2Start,
      endDate: sprint2End,
      projectId: project.id,
    },
  })

  const sprint3 = await prisma.sprint.create({
    data: {
      name: 'Sprint 3 - Observability & Multi-Region',
      status: 'ACTIVE',
      startDate: sprint3Start,
      endDate: sprint3End,
      projectId: project.id,
    },
  })

  console.log('Created 3 sprints (2 completed, 1 active)')

  // 3. Create 12 Tasks
  const tasks = [
    // Sprint 1 (Completed)
    {
      code: 'CS-101',
      title: 'Implement JWT validation middleware',
      description: 'Validate authorization headers with asymmetric key caching and revocation checks.',
      type: TaskType.FEATURE,
      status: TaskStatus.DONE,
      priority: 'HIGH',
      storyPoints: 5,
      isBlocked: false,
      assignee: 'Alex Rivera',
      projectId: project.id,
      sprintId: sprint1.id,
    },
    {
      code: 'CS-102',
      title: 'Fix connection pool exhaustion under load',
      description: 'Deadlock observed in edge proxy when worker thread pool exhausts upstream connections.',
      type: TaskType.BUG,
      status: TaskStatus.DONE,
      priority: 'URGENT',
      storyPoints: 3,
      isBlocked: false,
      assignee: 'Sarah Chen',
      projectId: project.id,
      sprintId: sprint1.id,
    },
    {
      code: 'CS-103',
      title: 'Upgrade Redis client to support cluster mode',
      description: 'Migrate single-node client to auto-discovering Redis cluster driver with pipeline support.',
      type: TaskType.TECH_DEBT,
      status: TaskStatus.DONE,
      priority: 'MEDIUM',
      storyPoints: 5,
      isBlocked: false,
      assignee: 'Marcus Vance',
      projectId: project.id,
      sprintId: sprint1.id,
    },

    // Sprint 2 (Completed)
    {
      code: 'CS-104',
      title: 'Implement token bucket rate limiter',
      description: 'Distributed rate limiting per client tier with sliding window counters in Redis.',
      type: TaskType.FEATURE,
      status: TaskStatus.DONE,
      priority: 'HIGH',
      storyPoints: 8,
      isBlocked: false,
      assignee: 'Elena Rostova',
      projectId: project.id,
      sprintId: sprint2.id,
    },
    {
      code: 'CS-105',
      title: 'Memory leak in websocket heartbeat ping',
      description: 'Unclosed ping timers accumulate in inactive client channels over 24+ hour periods.',
      type: TaskType.BUG,
      status: TaskStatus.DONE,
      priority: 'HIGH',
      storyPoints: 5,
      isBlocked: false,
      assignee: 'Alex Rivera',
      projectId: project.id,
      sprintId: sprint2.id,
    },
    {
      code: 'CS-106',
      title: 'Refactor database connection retries with exponential backoff',
      description: 'Standardize jittered exponential backoff across all downstream database connectors.',
      type: TaskType.TECH_DEBT,
      status: TaskStatus.DONE,
      priority: 'LOW',
      storyPoints: 3,
      isBlocked: false,
      assignee: 'Sarah Chen',
      projectId: project.id,
      sprintId: sprint2.id,
    },

    // Sprint 3 (Active)
    {
      code: 'CS-107',
      title: 'OpenTelemetry distributed tracing exporter',
      description: 'Propagate trace and span IDs across HTTP boundaries to Jaeger collector.',
      type: TaskType.FEATURE,
      status: TaskStatus.IN_PROGRESS,
      priority: 'HIGH',
      storyPoints: 8,
      isBlocked: false,
      assignee: 'Marcus Vance',
      projectId: project.id,
      sprintId: sprint3.id,
    },
    {
      code: 'CS-108',
      title: 'Cross-region payload replication latency',
      description: 'Payload sync exceeds 200ms target during peak replication window between us-east and eu-central.',
      type: TaskType.BUG,
      status: TaskStatus.IN_REVIEW,
      priority: 'URGENT',
      storyPoints: 5,
      isBlocked: false,
      assignee: 'Elena Rostova',
      projectId: project.id,
      sprintId: sprint3.id,
    },
    {
      code: 'CS-109',
      title: 'Database index optimization on request logs',
      description: 'Add composite index on (tenant_id, timestamp DESC) to eliminate full table scans.',
      type: TaskType.TECH_DEBT,
      status: TaskStatus.TODO,
      priority: 'MEDIUM',
      storyPoints: 3,
      isBlocked: true,
      assignee: 'Sarah Chen',
      projectId: project.id,
      sprintId: sprint3.id,
    },
    {
      code: 'CS-110',
      title: 'Health check endpoint with readiness probes',
      description: 'Expose /health/ready and /health/live endpoints reflecting database and cache connectivity.',
      type: TaskType.FEATURE,
      status: TaskStatus.DONE,
      priority: 'MEDIUM',
      storyPoints: 2,
      isBlocked: false,
      assignee: 'Alex Rivera',
      projectId: project.id,
      sprintId: sprint3.id,
    },

    // Backlog (No sprint yet)
    {
      code: 'CS-111',
      title: 'Kafka event stream partitioning for analytics',
      description: 'Partition telemetry event stream by organization ID to guarantee ordered consumer processing.',
      type: TaskType.FEATURE,
      status: TaskStatus.BACKLOG,
      priority: 'MEDIUM',
      storyPoints: 8,
      isBlocked: false,
      assignee: 'Marcus Vance',
      projectId: project.id,
      sprintId: null,
    },
    {
      code: 'CS-112',
      title: 'Automate SSL certificate rotation via ACME',
      description: 'Implement automated Let\'s Encrypt certificate challenge response and hot reload.',
      type: TaskType.TECH_DEBT,
      status: TaskStatus.BACKLOG,
      priority: 'LOW',
      storyPoints: 5,
      isBlocked: false,
      assignee: 'Elena Rostova',
      projectId: project.id,
      sprintId: null,
    },
  ]

  for (const task of tasks) {
    await prisma.task.create({ data: task })
  }

  console.log(`Created ${tasks.length} tasks successfully.`)
}

main()
  .catch((e) => {
    console.error('Seed error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
