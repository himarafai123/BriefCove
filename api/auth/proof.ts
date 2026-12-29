import nodemailer from 'nodemailer'
import { z } from 'zod'
import type { Prisma } from '../../.generated/prisma/client'
import { email } from '../../shared/contracts'
import { Problem } from '../errors'
import { newToken, digest } from './session'
import type { DB } from '../db/connect'

export type Deliver = (email: string, code: string, purpose: string) => Promise<void>
export function configureMail(): Deliver | undefined {
  const { SMTP_URL, MAIL_FROM } = process.env
  if (!SMTP_URL && !MAIL_FROM) return
  if (!SMTP_URL?.startsWith('smtps://') || !MAIL_FROM)
    throw Error('Set SMTP_URL with smtps:// and MAIL_FROM together.')
  const sender = email.parse(MAIL_FROM)
  const endpoint = new URL(SMTP_URL)
  if (endpoint.search || endpoint.hash) throw Error('SMTP query parameters are not supported.')
  const mail = nodemailer.createTransport({
    host: endpoint.hostname,
    port: Number(endpoint.port) || 465,
    secure: true,
    auth: {
      user: decodeURIComponent(endpoint.username),
      pass: decodeURIComponent(endpoint.password),
    },
    tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
    connectionTimeout: 8000,
    socketTimeout: 10000,
    disableFileAccess: true,
    disableUrlAccess: true,
  })
  return async (to, code, purpose) => {
    const intent =
      purpose === 'reset'
        ? 'reset your password'
        : purpose === 'accept'
          ? 'join your team'
          : 'create a workspace'
    await mail.sendMail({
      to,
      from: sender,
      subject: 'Your BriefCove confirmation code',
      text:
        'Enter this code in BriefCove to ' +
        intent +
        '. It expires in 15 minutes.\n\n' +
        code +
        '\n\nIf you did not request a code, you can ignore this message. Never share it.',
    })
  }
}
const challenge = z.strictObject({ email, purpose: z.enum(['register', 'reset', 'accept']) })
export async function requestProof(db: DB, input: unknown, deliver: Deliver) {
  const { email, purpose } = challenge.parse(input)
  const code = newToken()
  await db.emailProof.deleteMany({ where: { expires: { lt: new Date() } } })
  if ((await db.emailProof.count({ where: { email, purpose } })) >= 4)
    throw new Problem(429, 'Please wait before requesting another code.')
  const proof = await db.emailProof.create({
    data: { digest: digest(code), purpose, email, expires: new Date(Date.now() + 900000) },
  })
  // Send the same message whether or not this address has an account.
  try {
    await deliver(email, code, purpose)
  } catch {
    await db.emailProof.deleteMany({ where: { digest: proof.digest } })
    throw new Problem(503, 'Unable to deliver the code. Please try later.')
  }
}
export const codeField = z.string().trim().max(64).optional()
export async function consumeProof(
  tx: Prisma.TransactionClient,
  email: string,
  purpose: string,
  code?: string,
) {
  const where = { digest: digest(code || ''), email, purpose, expires: { gt: new Date() } }
  if ((await tx.emailProof.deleteMany({ where })).count !== 1)
    throw new Problem(400, 'Invalid or expired confirmation code.')
  await tx.emailProof.deleteMany({ where: { email, purpose } })
}
