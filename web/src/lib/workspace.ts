import { createContext, useContext } from 'react'
import type { Snapshot, Task } from '../../../shared/contracts'

export type Panel =
  | 'clients'
  | 'projects'
  | 'tasks'
  | 'reviews'
  | 'invoices'
  | 'expenses'
  | 'invite'
  | 'profile'
  | 'help'
  | 'search'
  | 'activity'
  | 'notice'
  | 'workspace'
  | 'password'
export type Modal = { kind: Panel; id?: string; parent?: string; stage?: string }
export type Context = Snapshot & {
  open: (kind: Panel, id?: string, parent?: string, stage?: string) => void
  save: (path: string, data: object, verb?: string) => Promise<{ id: string; url?: string }>
  flash: (text: string) => void
  fmt: (value: number) => string
  logout: () => void
}
export const Space = createContext<Context | null>(null)
export const useSpace = () => useContext(Space)!
export function percent(items: Task[]) {
  return items.length
    ? Math.round((100 * items.filter((t) => t.status === 'Done').length) / items.length)
    : 0
}
export function taskFields(t: Task) {
  const { projectId, name, due, status, priority, assigneeId, minutes, version } = t
  return { projectId, name, due, status, priority, assigneeId, minutes, version }
}
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
export function go(route: string) {
  location.hash = route
}
export function timeSince(iso: string) {
  const mins = Math.max(1, Math.floor((Date.now() - Date.parse(iso)) / 60000))
  return mins < 60
    ? mins + 'm ago'
    : mins < 1440
      ? Math.floor(mins / 60) + 'h ago'
      : Math.floor(mins / 1440) + 'd ago'
}
