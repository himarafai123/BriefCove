import { requestProof, consumeProof, codeField } from './proof'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { verify, hash, Algorithm } from '@node-rs/argon2'
import { z } from 'zod'
import { createClient } from '@supabase/supabase-js'
import type { DB } from '../db/connect'
import type { Config } from '../config'
import { denied, Problem, missing } from '../errors'
import { makeDemo } from '../db/demo'
import * as schema from '../../shared/contracts'
import {
  actor,
  authenticated,
  digest,
  identity,
  issue,
  readToken,
  sendSession,
  cookieName,
  newToken,
  requireRole,
} from './session'
const options = { algorithm: Algorithm.Argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 }
const dummy = hash(newToken(), options)
const wrong = () => new Problem(401, 'The email or password was not accepted.')
export function authRoutes(db: DB, c: Config) {
  const r = Router()
  const throttle = rateLimit({
    windowMs: 15 * 60000,
    limit: 15,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests. Wait 15 minutes and retry.' },
  })
  r.get('/session', async (req, res) => {
    const t = readToken(req.headers.cookie, c),
      u = await identity(db, t)
    sendSession(c, res, u ? t : '', u?.id)
  })
  if (c.deliver) {
    const deliver = c.deliver
    r.post('/code', throttle, async (req, res) => {
      await requestProof(db, req.body, deliver)
      res.sendStatus(204)
    })
    r.post('/reset', throttle, async (req, res) => {
      const { email, password, code } = schema.credentials
        .extend({ code: codeField })
        .parse(req.body)
      const passwordHash = await hash(password, options)
      await db.$transaction(async (tx) => {
        await consumeProof(tx, email, 'reset', code)
        const user = await tx.user.findUnique({ where: { email } })
        if (!user?.active || !user.passwordHash)
          throw new Problem(400, 'Use the original sign-in method or contact your administrator.')
        await tx.user.update({ where: { id: user.id }, data: { passwordHash } })
        await tx.session.deleteMany({ where: { userId: user.id } })
      })
      res.sendStatus(204)
    })
  }
  r.post('/register', throttle, async (req, res) => {
    const { email, password, name, workspace, currency, code } = schema.signup
      .extend({ code: codeField })
      .parse(req.body)
    const passwordHash = await hash(password, options)
    const user = await db.$transaction(async (tx) => {
      if (c.deliver) await consumeProof(tx, email, 'register', code)
      return tx.user.create({
        data: {
          email,
          name,
          passwordHash,
          role: 'Admin',
          workspace: { create: { name: workspace, currency } },
        },
      })
    })
    await issue(db, c, req, res, user.id)
  })
  r.post('/login', throttle, async (req, res) => {
    const { email, password } = schema.credentials.parse(req.body)
    const user = await db.user.findUnique({ where: { email } })
    const ok = await verify(user?.passwordHash ?? (await dummy), password)
    if (!ok || !user?.passwordHash || !user.active) throw wrong()
    await issue(db, c, req, res, user.id)
  })
  if (c.demo)
    r.post('/demo', throttle, async (req, res) => {
      const user = await makeDemo(db)
      await issue(db, c, req, res, user.id)
    })
  const provider =
    c.google &&
    createClient(c.google.url, c.google.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  if (provider)
    r.post('/google', throttle, async (req, res) => {
      const token = z.string().max(8192).parse(req.body.token)
      const {
        data: { user },
        error,
      } = await provider.auth.getUser(token)
      if (error || !user?.email_confirmed_at || user.app_metadata.provider !== 'google')
        throw denied()
      const email = schema.email.parse(user.email)
      const name = schema.name.safeParse(user.user_metadata.full_name).data || 'Studio owner'
      const account = await db.user.upsert({
        where: { externalId: user.id },
        create: {
          externalId: user.id,
          name,
          email,
          role: 'Admin',
          workspace: { create: { name: 'My studio', currency: 'USD' } },
        },
        update: {},
      })
      if (!account.active) throw denied()
      await issue(db, c, req, res, account.id)
    })
  r.post('/accept', throttle, async (req, res) => {
    const { email, password, name, token, code } = schema.join
      .extend({ code: codeField })
      .parse(req.body)
    const where = { digest: digest(token), email, expires: { gt: new Date() } }
    const passwordHash = await hash(password, options)
    const user = await db.$transaction(async (tx) => {
      if (c.deliver) await consumeProof(tx, email, 'accept', code)
      const invite = await tx.invite.findFirst({ where })
      if (!invite || !(await tx.invite.deleteMany({ where })).count)
        throw new Problem(400, 'The invite or email is invalid, expired or already used.')
      const { workspaceId, clientId, role } = invite
      return tx.user.create({ data: { workspaceId, clientId, role, passwordHash, email, name } })
    })
    await issue(db, c, req, res, user.id)
  })
  r.use(authenticated(db, c))
  r.post('/logout', async (req, res) => {
    await db.session.deleteMany({ where: { digest: digest(readToken(req.headers.cookie, c)) } })
    res
      .clearCookie(cookieName(c), {
        path: '/',
        secure: c.production,
        httpOnly: true,
        sameSite: 'strict',
      })
      .sendStatus(204)
  })
  r.patch('/password', throttle, async (req, res) => {
    const me = actor(res),
      { current, password } = schema.changePassword.parse(req.body)
    const account = await db.user.findUniqueOrThrow({ where: { id: me.id } })
    if (!account.passwordHash || !(await verify(account.passwordHash, current))) throw wrong()
    if (password === current) throw new Problem(400, 'Choose a different password.')
    await db.$transaction([
      db.user.update({
        where: { id: me.id, passwordHash: account.passwordHash },
        data: { passwordHash: await hash(password, options) },
      }),
      db.session.deleteMany({ where: { userId: me.id } }),
    ])
    await issue(db, c, req, res, me.id)
  })
  r.post('/invites', throttle, async (req, res) => {
    const me = actor(res)
    requireRole(me, 'Admin')
    const { workspaceId } = me
    const { email, role, clientId } = schema.invite.parse(req.body)
    if (clientId && !(await db.client.findFirst({ where: { workspaceId, id: clientId } })))
      throw missing()
    const token = newToken(),
      data = {
        workspaceId,
        email,
        clientId,
        role,
        digest: digest(token),
        expires: new Date(Date.now() + 48 * 3600000),
      }
    await db.$transaction([
      db.invite.upsert({
        where: { workspaceId_email: { workspaceId, email } },
        create: data,
        update: data,
      }),
      db.event.create({
        data: {
          actor: me.name,
          workspaceId,
          action: 'invited a ' + role.toLowerCase(),
          resourceId: workspaceId,
        },
      }),
    ])
    res.status(201).json({ url: c.origin + '/#join/' + token })
  })
  r.patch('/members/:id', async (req, res) => {
    const me = actor(res)
    requireRole(me, 'Admin')
    const id = z.uuid().parse(req.params.id),
      workspaceId = me.workspaceId
    const { active } = z.strictObject({ active: z.boolean() }).parse(req.body)
    if (id === me.id) throw denied()
    await db.$transaction(async (tx) => {
      const u = await tx.user.findFirst({ where: { id, workspaceId, role: { not: 'Admin' } } })
      if (!u) throw missing()
      await tx.user.update({ where: { id, workspaceId }, data: { active } })
      await tx.session.deleteMany({ where: { userId: id } })
      await tx.event.create({
        data: {
          workspaceId,
          actor: me.name,
          resourceId: id,
          action: (active ? 'restored access for ' : 'revoked access for ') + u.name,
        },
      })
    })
    res.sendStatus(204)
  })
  return r
}
