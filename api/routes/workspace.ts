import { records } from './records'
import { Router, type Request, type Response } from 'express'
import { z } from 'zod'
import type { Prisma } from '../../.generated/prisma/client'
import type { DB } from '../db/connect'
import { actor, requireRole, type Actor } from '../auth/session'
import { conflict, denied, missing, Problem } from '../errors'
import { projectsFor, snapshot } from '../services/read'
import { normalizeImage } from '../services/images'
import { decision, mutation, profile, schemas, workspace } from '../../shared/contracts'

type Tx = Prisma.TransactionClient
type Outcome = { id: string; action: string }
type Change = (tx: Tx, me: Actor, req: Request) => Promise<Outcome>
const idOf = (req: Request) => z.uuid().parse(req.params.id)
const staff = (me: Actor) => requireRole(me, 'Member', 'Admin')

async function projectFor(tx: Tx, me: Actor, id: string) {
  const project = await tx.project.findFirst({ where: { ...projectsFor(me), id } })
  if (!project) throw missing()
  return project
}
async function assignee(tx: Tx, me: Actor, id: string) {
  const found = await tx.user.findFirst({
    where: { id, workspaceId: me.workspaceId, role: { not: 'Client' }, active: true },
    select: { id: true },
  })
  if (!found) throw new Problem(400, 'Assign this task to an active team member.')
}
function changed(result: { count: number }) {
  if (result.count !== 1) throw conflict()
}
export function workspaceRoutes(db: DB, notify: (workspaceId: string) => void) {
  const r = Router()
  const change = (fn: Change) => async (req: Request, res: Response) => {
    const me = actor(res)
    const result = await db.$transaction(async (tx) => {
      const outcome = await fn(tx, me, req)
      await tx.event.create({
        data: {
          actor: me.name,
          workspaceId: me.workspaceId,
          action: outcome.action,
          resourceId: outcome.id,
        },
      })
      return outcome
    })
    notify(me.workspaceId)
    res.status(req.method === 'POST' ? 201 : 200).json({ id: result.id })
  }
  r.get('/workspace', async (_req, res) => {
    res.json(await snapshot(db, actor(res)))
  })
  r.get('/reviews/:id/image', async (req, res) => {
    const me = actor(res)
    const image = await db.attachment.findFirst({
      where: {
        workspaceId: me.workspaceId,
        reviewId: idOf(req),
        review: { project: projectsFor(me) },
      },
    })
    if (!image) throw missing()
    res.type('image/webp').send(Buffer.from(image.content))
  })
  r.patch(
    '/profile',
    change(async (tx, me, req) => {
      await tx.user.update({
        where: { id: me.id, workspaceId: me.workspaceId },
        data: profile.parse(req.body),
      })
      return { id: me.id, action: 'updated their profile' }
    }),
  )
  r.patch(
    '/workspace',
    change(async (tx, me, req) => {
      requireRole(me, 'Admin')
      await tx.workspace.update({ where: { id: me.workspaceId }, data: workspace.parse(req.body) })
      return { id: me.workspaceId, action: 'renamed the workspace' }
    }),
  )
  r.post(
    '/clients',
    change(async (tx, me, req) => {
      requireRole(me, 'Admin')
      const item = await tx.client.create({
        data: { ...schemas.clients.parse(req.body), workspaceId: me.workspaceId },
      })
      return { id: item.id, action: 'added ' + item.name }
    }),
  )
  r.patch(
    '/clients/:id',
    change(async (tx, me, req) => {
      requireRole(me, 'Admin')
      const id = idOf(req),
        { version, ...values } = schemas.clients.extend(mutation.shape).parse(req.body)
      changed(
        await tx.client.updateMany({
          where: { workspaceId: me.workspaceId, id, version },
          data: { ...values, version: { increment: 1 } },
        }),
      )
      return { id, action: 'updated ' + values.name }
    }),
  )
  r.delete(
    '/clients/:id',
    change(async (tx, me, req) => {
      requireRole(me, 'Admin')
      const id = idOf(req),
        { version } = mutation.parse(req.body)
      changed(await tx.client.deleteMany({ where: { id, workspaceId: me.workspaceId, version } }))
      return { id, action: 'removed a client' }
    }),
  )
  r.post(
    '/projects',
    change(async (tx, me, req) => {
      requireRole(me, 'Admin')
      const data = schemas.projects.parse(req.body)
      if (
        !(await tx.client.findFirst({ where: { workspaceId: me.workspaceId, id: data.clientId } }))
      )
        throw missing()
      const item = await tx.project.create({ data: { workspaceId: me.workspaceId, ...data } })
      return { id: item.id, action: 'created ' + item.name }
    }),
  )
  r.patch(
    '/projects/:id',
    change(async (tx, me, req) => {
      requireRole(me, 'Admin')
      const id = idOf(req),
        { version, clientId, ...values } = schemas.projects.extend(mutation.shape).parse(req.body)
      // Moving a project to a different client would leak existing discussions and files.
      changed(
        await tx.project.updateMany({
          where: { workspaceId: me.workspaceId, id, clientId, version },
          data: { ...values, version: { increment: 1 } },
        }),
      )
      return { id, action: 'updated ' + values.name }
    }),
  )
  r.post(
    '/tasks',
    change(async (tx, me, req) => {
      staff(me)
      const data = schemas.tasks.parse(req.body)
      await projectFor(tx, me, data.projectId)
      if (me.role === 'Member' && me.id !== data.assigneeId) throw denied()
      await assignee(tx, me, data.assigneeId)
      const item = await tx.task.create({ data: { workspaceId: me.workspaceId, ...data } })
      return { id: item.id, action: 'added ' + item.name }
    }),
  )
  r.patch(
    '/tasks/:id',
    change(async (tx, me, req) => {
      staff(me)
      const id = idOf(req),
        { version, projectId, ...data } = schemas.tasks.extend(mutation.shape).parse(req.body)
      if (me.role === 'Member' && me.id !== data.assigneeId) throw denied()
      await assignee(tx, me, data.assigneeId)
      const where = {
        id,
        workspaceId: me.workspaceId,
        projectId,
        version,
        ...(me.role === 'Member' ? { assigneeId: me.id } : {}),
      }
      changed(await tx.task.updateMany({ where, data: { ...data, version: { increment: 1 } } }))
      return { id, action: (data.status === 'Done' ? 'completed ' : 'updated ') + data.name }
    }),
  )
  r.delete(
    '/tasks/:id',
    change(async (tx, me, req) => {
      requireRole(me, 'Admin')
      const id = idOf(req),
        { version } = mutation.parse(req.body)
      changed(await tx.task.deleteMany({ where: { id, workspaceId: me.workspaceId, version } }))
      return { id, action: 'removed a task' }
    }),
  )
  r.post('/reviews', async (req, res) => {
    staff(actor(res))
    const { image, ...rest } = z
      .object({ image: z.string().optional() })
      .passthrough()
      .parse(req.body)
    const values = schemas.reviews.parse(rest)
    const content = await normalizeImage(image)
    await change(async (tx, me) => {
      const { workspaceId } = me
      await projectFor(tx, me, values.projectId)
      const latest = await tx.review.findFirst({
        where: { workspaceId, name: values.name, projectId: values.projectId },
        orderBy: { round: 'desc' },
      })
      if (latest?.status === 'Pending')
        throw new Problem(409, 'Wait for the client to respond to the previous version.')
      const row = await tx.review.create({
        data: { ...values, workspaceId, round: (latest?.round ?? 0) + 1 },
      })
      if (content) await tx.attachment.create({ data: { workspaceId, reviewId: row.id, content } })
      return { id: row.id, action: 'submitted ' + row.name + ' for review' }
    })(req, res)
  })
  r.patch(
    '/reviews/:id',
    change(async (tx, me, req) => {
      requireRole(me, 'Client')
      const id = idOf(req),
        { version, ...values } = decision.parse(req.body)
      const where = {
        id,
        workspaceId: me.workspaceId,
        project: projectsFor(me),
        version,
        status: 'Pending',
      }
      changed(
        await tx.review.updateMany({
          where,
          data: { ...values, decidedAt: new Date(), decidedBy: me.name, version: { increment: 1 } },
        }),
      )
      return {
        id,
        action: values.status === 'Approved' ? 'approved a deliverable' : 'requested revisions',
      }
    }),
  )
  r.post(
    '/invoices',
    change(async (tx, me, req) => {
      requireRole(me, 'Admin')
      const values = schemas.invoices.parse(req.body)
      await projectFor(tx, me, values.projectId)
      const number = 'INV-' + crypto.randomUUID().slice(0, 8).toUpperCase()
      const row = await tx.invoice.create({
        data: { ...values, number, workspaceId: me.workspaceId },
      })
      return { id: row.id, action: 'issued invoice ' + number }
    }),
  )
  r.patch(
    '/invoices/:id',
    change(async (tx, me, req) => {
      requireRole(me, 'Admin')
      const id = idOf(req),
        { version } = mutation.parse(req.body)
      changed(
        await tx.invoice.updateMany({
          where: { id, workspaceId: me.workspaceId, version, paidAt: null },
          data: { paidAt: new Date(), version: { increment: 1 } },
        }),
      )
      return { id, action: 'recorded full payment for an invoice' }
    }),
  )
  r.post(
    '/expenses',
    change(async (tx, me, req) => {
      requireRole(me, 'Admin')
      const values = schemas.expenses.parse(req.body)
      await projectFor(tx, me, values.projectId)
      const row = await tx.expense.create({ data: { ...values, workspaceId: me.workspaceId } })
      return { id: row.id, action: 'logged an expense for ' + row.name }
    }),
  )
  r.post(
    '/comments',
    change(async (tx, me, req) => {
      const values = schemas.comments.parse(req.body)
      const project = await projectFor(tx, me, values.projectId)
      const row = await tx.comment.create({
        data: { ...values, workspaceId: me.workspaceId, authorId: me.id },
      })
      return { id: row.id, action: 'commented on ' + project.name }
    }),
  )
  r.use(records(db))
  return r
}
