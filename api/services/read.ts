import type { Actor } from '../auth/session'
import type { DB } from '../db/connect'

export const projectsFor = (me: Actor) => ({
  workspaceId: me.workspaceId,
  ...(me.role === 'Client' ? { clientId: me.clientId! } : {}),
})

// Scope each query independently. Never serialize user or session model objects.
export async function snapshot(db: DB, me: Actor) {
  const { workspaceId } = me,
    admin = me.role === 'Admin',
    client = me.role === 'Client'
  const project = projectsFor(me)
  const byDate = { createdAt: 'desc' as const }
  const [workspace, clients, projects, tasks, reviews, invoices, expenses, comments, team, events] =
    await Promise.all([
      db.workspace.findUniqueOrThrow({ where: { id: workspaceId } }),
      db.client.findMany({
        where: { workspaceId, ...(client ? { id: me.clientId! } : {}) },
        orderBy: byDate,
      }),
      db.project.findMany({ where: project, orderBy: byDate }),
      client ? [] : db.task.findMany({ where: { workspaceId }, orderBy: byDate }),
      db.review.findMany({
        where: { workspaceId, project },
        orderBy: byDate,
        include: { attachment: { select: { id: true } } },
      }),
      admin || client
        ? db.invoice.findMany({ where: { workspaceId, project }, orderBy: byDate })
        : [],
      admin ? db.expense.findMany({ where: { workspaceId }, orderBy: byDate }) : [],
      db.comment.findMany({ where: { workspaceId, project }, orderBy: byDate, take: 300 }),
      db.user.findMany({
        where: {
          workspaceId,
          ...(client ? { OR: [{ clientId: me.clientId }, { role: { not: 'Client' } }] } : {}),
        },
        select: { id: true, role: true, name: true, clientId: true, active: true, email: admin },
      }),
      admin ? db.event.findMany({ where: { workspaceId }, orderBy: byDate, take: 100 }) : [],
    ])
  return {
    workspace,
    me: { ...me, active: true },
    team,
    clients,
    tasks,
    invoices,
    expenses,
    comments,
    events,
    projects: admin ? projects : projects.map((p) => ({ ...p, budget: 0 })),
    reviews: reviews.map(({ attachment, ...r }) => ({ ...r, hasFile: !!attachment })),
  }
}
