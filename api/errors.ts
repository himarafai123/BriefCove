import { ZodError } from 'zod'
import type { ErrorRequestHandler } from 'express'
import { Prisma } from '../.generated/prisma/client'
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export const missing = () => new Problem(404, 'This record is unavailable.')
export const conflict = () => new Problem(409, 'This record has changed. Reopen it and try again.')
export const denied = () => new Problem(403, 'Your role cannot perform this action.')
export const invalid = () => new Problem(401, 'Please sign in again.')
export const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  let problem = new Problem(500, 'Something went wrong. Please try again.')
  if (error instanceof Problem) problem = error
  else if (error instanceof ZodError) {
    const first = error.issues[0]
    problem = new Problem(
      400,
      (first.path.length ? first.path.join('.') + ': ' : '') + first.message,
    )
  } else if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    ['P2002', 'P2003', 'P2025', 'P2034'].includes(error.code)
  )
    problem = new Problem(
      409,
      'This change conflicts with an existing or linked record. Refresh and try again.',
    )
  else if (error?.status === 413) problem = new Problem(413, 'The upload is too large.')
  else if (error?.status === 400) problem = new Problem(400, 'Invalid request body.')
  else
    console.error(
      'Unhandled request error',
      res.getHeader('X-Request-Id'),
      error?.name,
      error?.code,
    )
  res.status(problem.status).json({ error: problem.message })
}
