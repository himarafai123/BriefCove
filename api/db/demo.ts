import { sample } from '../../shared/sample'
import type { DB } from './connect'
export async function makeDemo(db: DB) {
  const data = sample()
  const workspaceId = data.workspace.id
  const scope = <T>(r: T) => ({ ...r, workspaceId })
  return db.$transaction(async (tx) => {
    await tx.workspace.create({ data: data.workspace })
    await tx.client.createMany({ data: data.clients.map(scope) })
    await tx.user.createMany({ data: data.team.map((u) => ({ ...scope(u), email: u.email! })) })
    await tx.project.createMany({ data: data.projects.map(scope) })
    await tx.task.createMany({ data: data.tasks.map(scope) })
    await tx.review.createMany({ data: data.reviews.map(({ hasFile: _file, ...r }) => scope(r)) })
    await tx.invoice.createMany({ data: data.invoices.map(scope) })
    await tx.expense.createMany({ data: data.expenses.map(scope) })
    await tx.comment.createMany({ data: data.comments.map(scope) })
    await tx.event.createMany({ data: data.events.map(scope) })
    return tx.user.findUniqueOrThrow({ where: { id: data.me.id } })
  })
}
