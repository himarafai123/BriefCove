import { z } from 'zod'

export const stages = ['Backlog', 'To do', 'In progress', 'In review', 'Done'] as const
export const projectStages = ['In progress', 'In review', 'On hold', 'Completed'] as const
export const colors = ['Fern', 'Violet', 'Tangerine', 'Ocean', 'Rose', 'Ink'] as const
export const currencies = ['USD', 'LKR', 'GBP', 'EUR', 'AUD', 'CAD', 'INR'] as const
export const name = z
  .string()
  .trim()
  .min(1)
  .max(90)
  .regex(/^[^\p{Cc}\p{Cf}]+$/u, 'Use a single line of text')
export const email = z.string().trim().toLowerCase().pipe(z.email().max(254))
const notes = z.string().trim().max(1500)
const cents = z.int().min(1).max(2000000000)
const due = z.iso
  .date()
  .refine((d) => d >= '1900-01-01' && d <= '2200-12-31', 'Select a valid date')
const projectId = z.uuid()
const version = z.int().positive()
const password = z.string().min(15, 'Use at least 15 characters').max(128)
const client = z.strictObject({ name, email, contact: name, color: z.enum(colors) })
const project = z.strictObject({
  clientId: z.uuid(),
  name,
  description: notes,
  due,
  budget: cents.or(z.literal(0)),
  status: z.enum(projectStages),
})
const task = z.strictObject({
  projectId,
  name,
  due,
  status: z.enum(stages),
  priority: z.enum(['Low', 'Medium', 'High']),
  assigneeId: z.uuid(),
  minutes: z.int().min(0).max(600000),
})
const review = z.strictObject({
  projectId,
  name,
  description: notes.min(1),
  url: z.union([
    z.literal(''),
    z
      .url({ protocol: /^https$/ })
      .max(1200)
      .refine((value) => !new URL(value).username && !new URL(value).password),
  ]),
})
const invoice = z.strictObject({ projectId, name, due, amount: cents })
const expense = z.strictObject({ projectId, name, amount: cents })
const comment = z.strictObject({ projectId, body: notes.min(1) })
export const schemas = {
  clients: client,
  projects: project,
  tasks: task,
  reviews: review,
  invoices: invoice,
  expenses: expense,
  comments: comment,
}
export const decision = z
  .strictObject({ version, status: z.enum(['Approved', 'Changes requested']), feedback: notes })
  .refine(
    (r) => r.status === 'Approved' || r.feedback.length > 0,
    'Please explain the requested changes',
  )
export const mutation = z.strictObject({ version })
export const credentials = z.strictObject({ email, password })
export const signup = credentials.extend({ name, workspace: name, currency: z.enum(currencies) })
export const invite = z
  .strictObject({ email, role: z.enum(['Client', 'Member']), clientId: z.uuid().nullable() })
  .refine(
    (i) => (i.role === 'Client') === (i.clientId !== null),
    'Select a client for client access only',
  )
export const join = z.strictObject({
  token: z.string().regex(/^[a-zA-Z0-9_-]{43}$/),
  name,
  password,
  email,
})
export const profile = z.strictObject({ name })
export const changePassword = z.strictObject({ current: password, password })
export const workspace = z.strictObject({ name })
export type Base = { id: string; createdAt: string; version: number }
export type Client = z.infer<typeof client> & Base
export type Project = z.infer<typeof project> & Base
export type Task = z.infer<typeof task> & Base
export type Review = z.infer<typeof review> &
  Base & {
    status: string
    round: number
    feedback: string
    decidedBy: string | null
    decidedAt: string | null
    hasFile: boolean
  }
export type Invoice = z.infer<typeof invoice> & Base & { paidAt: string | null; number: string }
export type Expense = z.infer<typeof expense> & Base
export type Comment = z.infer<typeof comment> & { id: string; authorId: string; createdAt: string }
export type Person = {
  id: string
  name: string
  role: string
  clientId: string | null
  active: boolean
  email?: string
}
export type Activity = {
  id: string
  actor: string
  action: string
  createdAt: string
  resourceId: string
}
export type Snapshot = {
  workspace: { name: string; currency: string; demo: boolean; id: string }
  me: Person & { email: string; external?: boolean }
  clients: Client[]
  projects: Project[]
  tasks: Task[]
  reviews: Review[]
  invoices: Invoice[]
  expenses: Expense[]
  comments: Comment[]
  team: Person[]
  events: Activity[]
}
export type Session = {
  mail?: boolean
  csrf: string
  userId: string
  demoAllowed: boolean
  google?: { url: string; key: string }
}
