// Isolated preview adapter. Vite excludes this module from the real application.
import { sample } from '../../../shared/sample'
import { schemas, decision, type Snapshot } from '../../../shared/contracts'
const state = sample()
const files = new Map<string, string>()
const id = () => crypto.randomUUID()
const stamp = () => new Date().toISOString()
type Collection = keyof typeof schemas
function previewState() {
  const d = structuredClone(state)
  if (d.me.role !== 'Admin') {
    d.events = []
    d.expenses = []
    d.projects.forEach((p) => (p.budget = 0))
  }
  if (d.me.role === 'Member') d.invoices = []
  if (d.me.role === 'Client') {
    d.clients = d.clients.filter((c) => c.id === d.me.clientId)
    d.projects = d.projects.filter((p) => p.clientId === d.me.clientId)
    const owned = (r: { projectId: string }) => d.projects.some((p) => p.id === r.projectId)
    d.reviews = d.reviews.filter(owned)
    d.invoices = d.invoices.filter(owned)
    d.comments = d.comments.filter(owned)
    d.tasks = []
  }
  return d
}
export async function playground(path: string, method: string, data: object): Promise<unknown> {
  const [key, ref] = path.split('/')
  const d = data as Record<string, unknown>
  if (path === 'auth/session') return { userId: state.me.id, csrf: '', demoAllowed: true }
  if (path === 'preview/role') {
    const me = state.team.find((t) => t.role === d.role)!
    state.me = { ...me, email: me.email! }
    return
  }
  if (path === 'workspace' && method === 'GET') return previewState()
  if (key === 'reviews' && path.endsWith('/image')) return files.get(ref)
  if (path === 'profile' || path === 'workspace') {
    const entry = path === 'workspace' ? state.workspace : state.me
    entry.name = String(d.name)
    if (path === 'profile') state.team.find((t) => t.id === state.me.id)!.name = entry.name
    return
  }
  if (path.startsWith('auth/members/')) {
    state.team.find((t) => t.id === path.split('/')[2])!.active = Boolean(d.active)
    return
  }
  const kind = key as Collection
  if (!Object.hasOwn(schemas, kind))
    throw new Error('This action is available in the installed app.')
  const list = state[kind] as Snapshot[Collection][number][]
  const entry = list.find((r) => r.id === ref)
  let result = ref
  if (method === 'DELETE') {
    if (kind === 'clients' && state.projects.some((p) => p.clientId === ref))
      throw new Error('This client has projects.')
    if (entry) list.splice(list.indexOf(entry), 1)
  } else if (method === 'PATCH') {
    if (!entry || !('version' in entry) || entry.version !== d.version)
      throw new Error('This record has changed. Reopen it first.')
    if (kind === 'invoices') Object.assign(entry, { paidAt: stamp() })
    else if (kind === 'reviews') {
      const check = decision.safeParse(data)
      if (!check.success) throw new Error('Please explain the changes.')
      Object.assign(entry, check.data, { decidedAt: stamp(), decidedBy: state.me.name })
    } else Object.assign(entry, d)
    entry.version++
  } else {
    const { image, ...payload } = d
    const parsed = schemas[kind].safeParse(payload)
    if (!parsed.success) throw new Error(parsed.error.issues[0].message)
    result = id()
    const record = { ...parsed.data, id: result, version: 1, createdAt: stamp() }
    if (kind === 'comments') Object.assign(record, { authorId: state.me.id })
    if (kind === 'invoices')
      Object.assign(record, { paidAt: null, number: 'INV-' + result.slice(0, 6).toUpperCase() })
    if (kind === 'reviews') {
      const earlier = state.reviews.filter((r) => r.projectId === d.projectId && r.name === d.name)
      if (earlier.some((r) => r.status === 'Pending'))
        throw new Error('A version is already in review.')
      if (image) files.set(result, 'data:image/png;base64,' + String(image))
      Object.assign(record, {
        status: 'Pending',
        hasFile: !!image,
        round: earlier.length + 1,
        feedback: '',
      })
    }
    list.unshift(record as Snapshot[Collection][number])
  }
  state.events.unshift({
    id: id(),
    createdAt: stamp(),
    resourceId: result,
    actor: state.me.name,
    action:
      (method === 'DELETE' ? 'removed ' : entry ? 'updated ' : 'added ') + String(d.name || key),
  })
  return { id: result }
}
