import express from 'express'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import type { DB } from './db/connect'
import type { Config } from './config'
import { authRoutes } from './auth/routes'
import { authenticated } from './auth/session'
import { workspaceRoutes } from './routes/workspace'
import { denied, handleError, missing, Problem } from './errors'

export function createApp(db: DB, c: Config, notify: (id: string) => void = () => {}) {
  const app = express()
  app.disable('x-powered-by')
  if (c.production && process.env.TRUST_LOOPBACK_PROXY === 'true')
    app.set('trust proxy', 'loopback')
  app.disable('etag')
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          connectSrc: [
            "'self'",
            ...(c.google ? [c.google.url] : []),
            ...(!c.production ? ['ws://localhost:*', 'ws://127.0.0.1:*'] : []),
          ],
          imgSrc: ["'self'", 'blob:', 'data:'],
          frameAncestors: ["'none'"],
          formAction: ["'self'"],
          baseUri: ["'none'"],
          objectSrc: ["'none'"],
          upgradeInsecureRequests: c.production ? [] : null,
        },
      },
      strictTransportSecurity: c.production ? { maxAge: 31536000 } : false,
      referrerPolicy: { policy: 'no-referrer' },
    }),
  )
  app.use(
    '/api',
    (req, res, next) => {
      res.set({
        'Cache-Control': 'no-store',
        'X-Request-Id': crypto.randomUUID(),
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      })
      if (req.headers.host !== new URL(c.origin).host) throw denied()
      if (req.method !== 'GET') {
        if (
          req.headers.origin !== c.origin ||
          (req.get('sec-fetch-site') && req.get('sec-fetch-site') !== 'same-origin')
        )
          throw denied()
        if (!req.is('application/json')) throw new Problem(415, 'A JSON request body is required.')
      }
      next()
    },
    rateLimit({
      windowMs: 60000,
      limit: 180,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Please slow down and try again in a minute.' },
    }),
  )
  app.use('/api', (req, res, next) => {
    const image = req.path === '/reviews' && req.method === 'POST'
    express.json({ limit: image ? '4250kb' : '24kb', inflate: false })(req, res, next)
  })
  app.use('/api/auth', authRoutes(db, c))
  app.use('/api', authenticated(db, c), workspaceRoutes(db, notify), () => {
    throw missing()
  })
  app.use(handleError)
  return app
}
