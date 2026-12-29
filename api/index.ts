import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { Server } from 'socket.io'
import express from 'express'
import { connect } from './db/connect'
import { config } from './config'
import { createApp } from './app'
import { identity, readToken } from './auth/session'

if (existsSync('.env')) process.loadEnvFile()
const cfg = config()
const port = Number(process.env.PORT || new URL(cfg.origin).port || 5173)
const { db, close } = await connect(
  process.env.DATABASE_URL,
  process.env.BRIEFCOVE_TEST === '1' && !cfg.production,
)
const server = createServer()
const app = createApp(db, cfg, (id) => io.to(id).emit('refresh'))
server.on('request', app)
const io = new Server(server, {
  serveClient: false,
  transports: ['websocket'],
  maxHttpBufferSize: 1024,
  allowRequest: (req, cb) => cb(null, req.headers.origin === cfg.origin),
})
// No client-selected rooms or data payloads. Clients refetch via the authenticated API.
io.use(async (socket, next) => {
  try {
    const me = await identity(db, readToken(socket.request.headers.cookie, cfg))
    if (!me) return next(new Error('Unauthorized'))
    socket.data.workspaceId = me.workspaceId
    next()
  } catch {
    next(new Error('Unauthorized'))
  }
})
io.on('connection', (socket) => {
  socket.join(socket.data.workspaceId)
  const timer = setInterval(async () => {
    const user = await identity(db, readToken(socket.request.headers.cookie, cfg)).catch(() => null)
    if (!user) socket.disconnect(true)
  }, 60000)
  socket.on('disconnect', () => clearInterval(timer))
})
if (cfg.production) {
  app.use('/assets', express.static('dist/assets', { immutable: true, maxAge: '1y' }))
  app.use(express.static('dist', { index: false }))
  app.get('/', (_req, res) => {
    res.sendFile(path.resolve('dist/index.html'))
  })
} else {
  const vite = await import('vite')
  const dev = await vite.createServer({
    server: { middlewareMode: true, hmr: false },
    appType: 'spa',
  })
  app.use(dev.middlewares)
}
server.listen(port, process.env.BIND_HOST || '127.0.0.1', () =>
  console.log('BriefCove listening at ' + cfg.origin),
)
async function stop() {
  io.close()
  server.close()
  await close()
  process.exit(0)
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
