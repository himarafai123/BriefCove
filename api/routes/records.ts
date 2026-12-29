import { Router } from 'express'
import { z } from 'zod'
import type { DB } from '../db/connect'
import { actor, requireRole } from '../auth/session'
import { missing } from '../errors'
import { projectsFor } from '../services/read'

const paging = z.strictObject({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
})
const resources = z.enum([
  'clients',
  'projects',
  'tasks',
  'reviews',
  'invoices',
  'expenses',
  'comments',
])
export function records(db: DB) {
  const router = Router()
  router.get(['/:resource', '/:resource/:id'], async (req, res, next) => {
    const resource = resources.safeParse(req.params.resource)
    if (!resource.success) return next()
    const me = actor(res)
    const { workspaceId } = me
    const id = req.params.id ? z.uuid().parse(req.params.id) : undefined
    const { page, limit } = paging.parse(req.query)
    const pagingOptions = {
      skip: id ? 0 : (page - 1) * limit,
      take: id ? 1 : limit + 1,
      orderBy: [{ createdAt: 'desc' as const }, { id: 'asc' as const }],
    }
    const scoped = { workspaceId, id }
    const project = projectsFor(me)
    function send<T>(rows: T[]) {
      if (id) {
        if (!rows.length) throw missing()
        return res.json(rows[0])
      }
      return res.json({ data: rows.slice(0, limit), page, limit, hasMore: rows.length > limit })
    }
    switch (resource.data) {
      case 'clients':
        if (me.role === 'Client' && id && id !== me.clientId) throw missing()
        return send(
          await db.client.findMany({
            ...pagingOptions,
            where: { ...scoped, ...(me.role === 'Client' ? { id: me.clientId! } : {}) },
          }),
        )
      case 'projects': {
        const rows = await db.project.findMany({ ...pagingOptions, where: { ...project, id } })
        return send(rows.map((p) => (me.role === 'Admin' ? p : { ...p, budget: 0 })))
      }
      case 'tasks':
        requireRole(me, 'Admin', 'Member')
        return send(await db.task.findMany({ ...pagingOptions, where: scoped }))
      case 'reviews':
        return send(await db.review.findMany({ ...pagingOptions, where: { ...scoped, project } }))
      case 'invoices':
        requireRole(me, 'Admin', 'Client')
        return send(await db.invoice.findMany({ ...pagingOptions, where: { ...scoped, project } }))
      case 'expenses':
        requireRole(me, 'Admin')
        return send(await db.expense.findMany({ ...pagingOptions, where: scoped }))
      case 'comments':
        return send(await db.comment.findMany({ ...pagingOptions, where: { ...scoped, project } }))
    }
  })
  return router
}
