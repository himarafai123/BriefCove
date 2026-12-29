import { configureMail, type Deliver } from './auth/proof'
export type Config = {
  deliver?: Deliver
  origin: string
  production: boolean
  demo: boolean
  google?: { url: string; key: string }
}
export function config(): Config {
  const production = process.argv.includes('--production') || process.env.NODE_ENV === 'production'
  const origin = process.env.APP_ORIGIN || 'http://localhost:5173'
  const address = new URL(origin)
  if (address.origin !== origin)
    throw Error('APP_ORIGIN must be a single origin with no trailing slash.')
  const deliver = configureMail()
  if (production) {
    if (address.protocol !== 'https:' || !process.env.DATABASE_URL)
      throw Error('Production requires HTTPS APP_ORIGIN and DATABASE_URL.')
    if (!deliver) throw Error('Set SMTP_URL and MAIL_FROM for production email confirmation.')
    const db = new URL(process.env.DATABASE_URL)
    if (
      !['localhost', '127.0.0.1', '[::1]'].includes(db.hostname) &&
      db.searchParams.get('sslmode') !== 'verify-full'
    )
      throw Error('Use sslmode=verify-full for remote production connections.')
  }
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY
  if (
    (url || key) &&
    (!url ||
      !key?.startsWith('sb_publishable_') ||
      new URL(url).protocol !== 'https:' ||
      new URL(url).origin !== url)
  )
    throw Error('Configure an HTTPS Supabase origin and a publishable key together.')
  return {
    deliver,
    production,
    origin,
    demo: !production && !process.env.DATABASE_URL,
    ...(url && key ? { google: { url, key } } : {}),
  }
}
