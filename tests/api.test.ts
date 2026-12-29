import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import sharp from 'sharp'
import { connect } from '../api/db/connect'
import { createApp } from '../api/app'
import { digest } from '../api/auth/session'
import { config } from '../api/config'
import type { Snapshot } from '../shared/contracts'

const origin = 'http://localhost:5173',
  host = 'localhost:5173'
const pass = crypto.randomUUID()
const database = await connect(process.env.TEST_DATABASE_URL, true)
const app = createApp(database.db, { origin, production: false, demo: true })
const call = (path: string, verb: 'post' | 'patch' | 'get' | 'delete' = 'post') =>
  request(app)[verb]('/api/' + path).set('Host', host).set('Origin', origin)
function browser() {
  let cookie = '',
    csrf = ''
  const save = (res: request.Response) => {
    cookie = res.headers['set-cookie'][0].split(';')[0]
    csrf = res.body.csrf
  }
  const get = (path: string) => call(path, 'get').set('Cookie', cookie)
  const send = (path: string, data: object, method: 'post' | 'patch' | 'delete' = 'post') =>
    call(path, method).set('Cookie', cookie).set('X-CSRF-Token', csrf).send(data)
  const state = async () => (await get('workspace').expect(200)).body as Snapshot
  const register = async (name: string) =>
    save(
      await send('auth/register', {
        email: name + '@example.test',
        name,
        workspace: name + ' Studio',
        password: pass,
        currency: 'LKR',
      }).expect(200),
    )
  return { get, send, state, register, save, cookie: () => cookie }
}
const a = browser(),
  b = browser(),
  member = browser(),
  portal = browser()
const record = { name: 'Lime', email: 'client@example.test', contact: 'Taylor', color: 'Fern' }
const due = '2027-04-10'
let clientId: string, projectId: string, userId: string, otherClient: string
before(async () => {
  await a.register('ada')
  await b.register('bob')
  clientId = (await a.send('clients', record).expect(201)).body.id
  otherClient = (
    await a.send('clients', { ...record, email: 'second@example.test', name: 'Other' }).expect(201)
  ).body.id
  userId = (await a.state()).me.id
  projectId = (
    await a
      .send('projects', {
        name: 'Site',
        clientId,
        status: 'In progress',
        budget: 50500,
        description: 'Work',
        due,
      })
      .expect(201)
  ).body.id
})
after(() => database.close())
test('production rejects insecure configuration and hides demo routes', async () => {
  const previous = process.env.NODE_ENV,
    old = process.env.APP_ORIGIN
  process.env.NODE_ENV = 'production'
  process.env.APP_ORIGIN = 'http://localhost:5173'
  assert.throws(() => config())
  if (previous === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = previous
  if (old === undefined) delete process.env.APP_ORIGIN
  else process.env.APP_ORIGIN = old
  const prod = createApp(database.db, {
    origin: 'https://example.test',
    production: true,
    demo: false,
  })
  await request(prod)
    .post('/api/auth/demo')
    .set('Host', 'example.test')
    .set('Origin', 'https://example.test')
    .send({})
    .expect(401)
})
test('requests require authentication, valid host, JSON, origin and CSRF', async () => {
  await call('workspace', 'get').expect(401)
  await a.get('workspace').set('Host', 'bad.test').expect(403)
  await a.send('clients', record).set('Origin', 'https://bad.test').expect(403)
  await call('clients').set('Cookie', a.cookie()).send(record).expect(403)
  await call('clients').send('bad').expect(415)
  await a.send('clients', { ...record, workspaceId: crypto.randomUUID() }).expect(400)
  await a.send('clients', { ...record, name: 'x'.repeat(25000) }).expect(413)
})
test('sensitive fields never leave the authenticated endpoint', async () => {
  const state = await a.get('workspace').expect('Cache-Control', 'no-store').expect(200)
  assert.match(state.headers['content-security-policy'], /frame-ancestors 'none'/)
  assert.doesNotMatch(state.text, /passwordHash|digest|externalId/)
  const u = await database.db.user.findUniqueOrThrow({ where: { id: userId } })
  assert.match(u.passwordHash!, /^\$argon2id\$/)
  assert.equal(
    await database.db.session.count({ where: { digest: digest(a.cookie().split('=')[1]) } }),
    1,
  )
})
test('workspace isolation applies to writes and linked records', async () => {
  assert.equal((await b.state()).clients.length, 0)
  await b.send('clients/' + clientId, { ...record, version: 1 }, 'patch').expect(409)
  await b.send('comments', { projectId, body: 'Hidden' }).expect(404)
  await b.send('invoices', { projectId, name: 'Money', amount: 500, due }).expect(404)
  await b.send('auth/invites', { role: 'Client', email: record.email, clientId }).expect(404)
  await a
    .send(
      'projects/' + projectId,
      {
        name: 'New',
        clientId: otherClient,
        status: 'On hold',
        budget: 0,
        description: '',
        due,
        version: 1,
      },
      'patch',
    )
    .expect(409)
})
test('task uses optimistic version checks and validates the assignee', async () => {
  const data = {
    projectId,
    assigneeId: userId,
    name: 'Mockup',
    status: 'To do',
    priority: 'Medium',
    due,
    minutes: 0,
  }
  await a.send('tasks', { ...data, assigneeId: (await b.state()).me.id }).expect(400)
  const {
    body: { id },
  } = await a.send('tasks', data).expect(201)
  const update = { ...data, version: 1, status: 'Done' }
  await a.send('tasks/' + id, update, 'patch').expect(200)
  await a.send('tasks/' + id, update, 'patch').expect(409)
  assert.equal((await a.state()).tasks[0].version, 2)
})
test('an invitation is tied to its email and can only be used once', async () => {
  for (const [role, actor] of [
    ['Member', member],
    ['Client', portal],
  ] as const) {
    const email = role.toLowerCase() + '@example.test'
    const { body } = await a
      .send('auth/invites', { email, role, clientId: role === 'Client' ? clientId : null })
      .expect(201)
    const payload = { email, token: body.url.split('/').pop(), name: 'Reese', password: pass }
    await actor.send('auth/accept', { ...payload, email: 'wrong@example.test' }).expect(400)
    actor.save(await actor.send('auth/accept', payload).expect(200))
    await actor.send('auth/accept', payload).expect(400)
  }
})
test('client visibility and staff financial controls', async () => {
  const state = await portal.state()
  assert.equal(state.clients.length, 1)
  assert.equal(state.projects[0].budget, 0)
  assert.equal(state.tasks.length + state.events.length, 0)
  await portal.send('clients', record).expect(403)
  await member.send('invoices', { projectId, name: 'Charge', amount: 20, due }).expect(403)
  await a.send('invoices', { projectId, name: 'Charge', amount: 1.3, due }).expect(400)
  const {
    body: { id },
  } = await a.send('invoices', { projectId, name: 'Charge', amount: 200, due }).expect(201)
  await portal.send('invoices/' + id, { version: 1 }, 'patch').expect(403)
  await a.send('invoices/' + id, { version: 1 }, 'patch').expect(200)
  await a.send('invoices/' + id, { version: 2 }, 'patch').expect(409)
  assert.equal((await member.state()).invoices.length, 0)
  assert.ok((await portal.state()).invoices[0].paidAt)
})
test('review files are private and client decisions are final per version', async () => {
  const data = { projectId, name: 'Proof', description: 'Check before publishing', url: '' }
  await a.send('reviews', { ...data, url: 'javascript:alert(1)' }).expect(400)
  await a.send('reviews', { ...data, image: 'invalid' }).expect(400)
  const image = (
    await sharp({ create: { width: 5, height: 5, channels: 3, background: 'red' } })
      .png()
      .toBuffer()
  ).toString('base64')
  const {
    body: { id },
  } = await member.send('reviews', { ...data, image }).expect(201)
  await b.get('reviews/' + id + '/image').expect(404)
  await portal
    .get('reviews/' + id + '/image')
    .expect('Content-Type', /webp/)
    .expect(200)
  await a.send('reviews', data).expect(409)
  const response = { version: 1, status: 'Changes requested', feedback: 'Please brighten' }
  await a.send('reviews/' + id, response, 'patch').expect(403)
  await portal.send('reviews/' + id, response, 'patch').expect(200)
  await portal.send('reviews/' + id, { ...response, version: 2 }, 'patch').expect(409)
  await a.send('reviews', data).expect(201)
  assert.equal((await portal.state()).reviews[0].round, 2)
})
test('access revocation invalidates active sessions', async () => {
  const id = (await member.state()).me.id
  await a.send('auth/members/' + id, { active: false }, 'patch').expect(204)
  await member.get('workspace').expect(401)
})
test('sign in, secure cookie flags and server-side sign out', async () => {
  const login = await call('auth/login')
    .send({ email: 'bob@example.test', password: pass })
    .expect(200)
  assert.match(login.headers['set-cookie'][0], /HttpOnly; SameSite=Strict/)
  b.save(login)
  await b.send('auth/logout', {}).expect(204)
  await b.get('workspace').expect(401)
})
test('the demo has its own separate dataset', async () => {
  const demo = browser()
  demo.save(await demo.send('auth/demo', {}).expect(200))
  const data = await demo.state()
  assert.equal(data.projects.length, 6)
  assert.equal(data.workspace.demo, true)
  assert.notEqual(data.workspace.id, (await a.state()).workspace.id)
})
test('verified signup, password reset, replay and session expiry', async () => {
  const inbox = new Map<string, string>()
  const secure = createApp(database.db, {
    origin,
    production: false,
    demo: false,
    deliver: async (email, code, purpose) => {
      inbox.set(email + purpose, code)
    },
  })
  const post = (path: string, data: object) =>
    request(secure)
      .post('/api/auth/' + path)
      .set('Host', host)
      .set('Origin', origin)
      .send(data)
  const email = 'verify@example.test',
    user = { name: 'Em', workspace: 'Verification', currency: 'GBP', email, password: pass }
  await post('register', user).expect(400)
  await post('code', { email, purpose: 'register' }).expect(204)
  const code = inbox.get(email + 'register')
  await post('register', { ...user, email: 'different@example.test', code }).expect(400)
  const account = await post('register', { ...user, code }).expect(200)
  const oldCookie = account.headers['set-cookie'][0].split(';')[0]
  await post('code', { email, purpose: 'reset' }).expect(204)
  const next = { email, password: crypto.randomUUID(), code: inbox.get(email + 'reset') }
  await post('reset', { ...next, code }).expect(400)
  await post('reset', next).expect(204)
  await post('reset', next).expect(400)
  await call('workspace', 'get').set('Cookie', oldCookie).expect(401)
  await post('login', { email, password: pass }).expect(401)
  const fresh = await post('login', { email, password: next.password }).expect(200)
  await database.db.session.updateMany({
    where: { userId: fresh.body.userId },
    data: { lastSeen: new Date(Date.now() - 31 * 60000) },
  })
  await call('workspace', 'get')
    .set('Cookie', fresh.headers['set-cookie'][0].split(';')[0])
    .expect(401)
})
test('two clients in one workspace have separate portals and attachments', async () => {
  const data = {
    name: 'Isolated',
    clientId: otherClient,
    status: 'In progress',
    budget: 1000,
    due,
    description: 'Only for the second client',
  }
  const other = (await a.send('projects', data).expect(201)).body.id
  const file = (
    await sharp({ create: { width: 8, height: 8, channels: 3, background: 'blue' } })
      .png()
      .toBuffer()
  ).toString('base64')
  const proof = (
    await a
      .send('reviews', {
        projectId: other,
        name: 'Private',
        description: 'Draft',
        url: '',
        image: file,
      })
      .expect(201)
  ).body.id
  await a.send('invoices', { projectId: other, name: 'Private', amount: 200, due }).expect(201)
  await a.send('comments', { projectId: other, body: 'Private' }).expect(201)
  const visible = await portal.state()
  assert.equal(
    visible.projects.some((p) => p.id === other),
    false,
  )
  assert.equal(
    visible.reviews.some((r) => r.id === proof),
    false,
  )
  assert.equal(
    visible.invoices.some((i) => i.projectId === other),
    false,
  )
  assert.equal(
    visible.comments.some((c) => c.projectId === other),
    false,
  )
  await portal.get('reviews/' + proof + '/image').expect(404)
  await portal
    .send('reviews/' + proof, { version: 1, status: 'Approved', feedback: '' }, 'patch')
    .expect(409)
  await portal.send('comments', { projectId: other, body: 'Wrong portal' }).expect(404)
})

test('record endpoints paginate, redact and enforce ownership consistently', async () => {
  const list = await a.get('projects?page=1&limit=1').expect(200)
  assert.equal(list.body.hasMore, true)
  assert.equal(list.body.data.length, 1)
  await a.get('clients?limit=5000').expect(400)
  await portal.get('tasks').expect(403)
  await portal.get('expenses').expect(403)
  await portal.get('clients/' + otherClient).expect(404)
  const owned = await portal.get('projects/' + projectId).expect(200)
  assert.equal(owned.body.budget, 0)
  await portal.get('projects/' + list.body.data[0].id).expect(404)
})
