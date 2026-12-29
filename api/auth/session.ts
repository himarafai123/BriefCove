import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { parseCookie } from 'cookie'
import type { Request, RequestHandler, Response } from 'express'
import type { User } from '../../.generated/prisma/client'
import type { DB } from '../db/connect'
import type { Config } from '../config'
import { denied, invalid } from '../errors'

export type Actor = Pick<User, 'id' | 'name' | 'workspaceId' | 'clientId' | 'role' | 'email'> & {
  external: boolean
}
export const digest = (token: string) => createHash('sha256').update(token).digest('hex')
export const newToken = () => randomBytes(32).toString('base64url')
const maxAge = 8 * 3600000
const inactivity = 30 * 60000
const csrf = (token: string) => digest('csrf:' + token)
export const cookieName = (c: Config) => (c.production ? '__Host-briefcove' : 'briefcove')
export function readToken(cookie: string | undefined, c: Config) {
  return parseCookie(cookie || '')[cookieName(c)] || ''
}
export function matches(a: string, b: string) {
  const first = Buffer.from(a),
    second = Buffer.from(b)
  return first.length === second.length && timingSafeEqual(first, second)
}
export async function identity(db: DB, token: string, touch = false) {
  if (!/^[\w-]{43}$/.test(token)) return null
  const row = await db.session.findUnique({
    where: { digest: digest(token) },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          role: true,
          workspaceId: true,
          clientId: true,
          email: true,
          active: true,
          externalId: true,
        },
      },
    },
  })
  if (
    !row ||
    !row.user.active ||
    row.expires.getTime() <= Date.now() ||
    row.lastSeen.getTime() < Date.now() - inactivity
  )
    return null
  if (touch && row.lastSeen.getTime() < Date.now() - 60000)
    await db.session.updateMany({ where: { digest: row.digest }, data: { lastSeen: new Date() } })
  const { externalId, active: _active, ...actor } = row.user
  return { ...actor, external: Boolean(externalId) }
}
export function sendSession(c: Config, res: Response, token = '', userId = '') {
  res.json({
    csrf: token ? csrf(token) : '',
    userId,
    mail: !!c.deliver,
    demoAllowed: c.demo,
    google: c.google,
  })
}
export async function issue(db: DB, c: Config, req: Request, res: Response, userId: string) {
  const token = newToken()
  await db.$transaction([
    db.session.deleteMany({
      where: {
        OR: [{ digest: digest(readToken(req.headers.cookie, c)) }, { expires: { lt: new Date() } }],
      },
    }),
    db.session.create({
      data: { digest: digest(token), userId, expires: new Date(Date.now() + maxAge) },
    }),
  ])
  res.cookie(cookieName(c), token, {
    secure: c.production,
    path: '/',
    httpOnly: true,
    sameSite: 'strict',
    maxAge,
  })
  sendSession(c, res, token, userId)
}
export function authenticated(db: DB, c: Config): RequestHandler {
  return async (req, res, next) => {
    const token = readToken(req.headers.cookie, c)
    const me = await identity(db, token, true)
    if (!me) throw invalid()
    if (req.method !== 'GET' && !matches(req.get('x-csrf-token') || '', csrf(token))) throw denied()
    res.locals.actor = me
    next()
  }
}
export const actor = (res: Response): Actor => res.locals.actor
export function requireRole(me: Actor, ...roles: string[]) {
  if (!roles.includes(me.role)) throw denied()
}
