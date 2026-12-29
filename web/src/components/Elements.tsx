import { useState, type ReactNode } from 'react'
import { Check, ChevronDown, Plus, Search } from 'lucide-react'
import { initials, taskFields, useSpace, type Panel } from '../lib/workspace'
import { message } from '../lib/api'
import { dateLabel, day } from '../../../shared/dates'
import type { Task } from '../../../shared/contracts'

export function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 40 40" aria-hidden="true" width="39" height="39">
        <path d="M21 2v22H3C12 18 17 11 21 2" fill="#85dec0" />
        <path d="M24 7v17h12z" fill="currentColor" />
        <path d="M2 27c13 7 23-6 36 0-12-1-22 14-36 0" fill="#85dec0" />
      </svg>
      BriefCove
    </div>
  )
}
export function Mark({ color = 'Fern' }: { color?: string }) {
  return (
    <span className={'mark ' + color} aria-hidden="true">
      <svg viewBox="0 0 36 36" fill="currentColor">
        {color === 'Fern' ? (
          <path d="M16 30C3 28 4 13 7 8c1 8 12 7 10 19L9 16zm3-4C15 11 26 10 29 4c3 12-1 22-9 24l7-16z" />
        ) : color === 'Violet' ? (
          <g fill="none" stroke="currentColor" strokeWidth="3.6" transform="rotate(38 18 18)">
            <ellipse cx="18" cy="18" rx="8" ry="14" />
            <ellipse cx="18" cy="18" rx="14" ry="7" />
          </g>
        ) : color === 'Tangerine' ? (
          <g>
            {[0, 90, 180, 270].map((a) => (
              <path
                key={a}
                transform={'rotate(' + a + ' 18 18)'}
                d="M18 18V4A14 14 0 0 1 32 18Z"
                stroke="var(--mark)"
                strokeWidth="1.6"
              />
            ))}
          </g>
        ) : color === 'Ocean' ? (
          <g stroke="currentColor" fill="none" strokeWidth="3" strokeLinecap="round">
            {[12, 18, 24].map((y) => (
              <path
                key={y}
                transform={'translate(0 ' + y + ')'}
                d="M5 2C14 4 11-7 20-2S28 0 31-1"
              />
            ))}
          </g>
        ) : color === 'Rose' ? (
          <g>
            {[0, 60, 120].map((a) => (
              <ellipse
                key={a}
                cx="18"
                cy="18"
                rx="5"
                ry="14"
                transform={'rotate(' + a + ' 18 18)'}
              />
            ))}
          </g>
        ) : (
          <path d="M4 28V8h6l8 10 8-10h6v20h-6V17l-8 10-8-10v11z" />
        )}
      </svg>
    </span>
  )
}
export function Avatar({ name, index = 0 }: { name: string; index?: number }) {
  return (
    <span title={name} className={'avatar av' + (index % 5)}>
      {initials(name)}
    </span>
  )
}
export function Badge({ children }: { children: string }) {
  return <span className={'badge ' + children.toLowerCase().replaceAll(' ', '-')}>{children}</span>
}
export function Add({
  kind,
  children,
  parent,
  secondary = false,
}: {
  kind: Panel
  children: string
  parent?: string
  secondary?: boolean
}) {
  const { open } = useSpace()
  return (
    <button
      className={'button ' + (secondary ? 'secondary' : '')}
      onClick={() => open(kind, undefined, parent)}
    >
      <Plus size={17} />
      {children}
    </button>
  )
}
export function Blank({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>
}
export function PageTitle({
  label,
  children,
  hint,
}: {
  label: string
  children?: ReactNode
  hint: string
}) {
  return (
    <div className="pagetitle">
      <div>
        <h1>{label}</h1>
        <p>{hint}</p>
      </div>
      <div className="actions">{children}</div>
    </div>
  )
}
export function Filter({
  value,
  set,
  options,
  label,
}: {
  value: string
  set: (v: string) => void
  options: readonly string[]
  label: string
}) {
  return (
    <label className="select">
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  )
}
export function Find({
  text,
  set,
  placeholder,
}: {
  text: string
  set: (value: string) => void
  placeholder: string
}) {
  return (
    <label className="find">
      <Search size={17} />
      <input
        type="search"
        aria-label={placeholder}
        value={text}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  )
}
export function TaskLine({ t }: { t: Task }) {
  const { save, projects, open, flash, me } = useSpace(),
    [busy, setBusy] = useState(false)
  const done = t.status === 'Done'
  async function toggle() {
    setBusy(true)
    try {
      await save('tasks/' + t.id, { ...taskFields(t), status: done ? 'To do' : 'Done' }, 'PATCH')
      flash(done ? 'Task reopened' : 'Task completed')
    } catch (e) {
      flash(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={'taskline ' + (done ? 'checked' : '')}>
      <button
        className="checkbutton"
        role="checkbox"
        aria-checked={done}
        aria-label={'Complete ' + t.name}
        onClick={toggle}
        disabled={busy || (me.role !== 'Admin' && t.assigneeId !== me.id)}
      >
        {done && <Check size={13} />}
      </button>
      <button className="taskbody" onClick={() => open('tasks', t.id)}>
        <strong>{t.name}</strong>
        <small>{projects.find((p) => p.id === t.projectId)?.name}</small>
      </button>
      <span className={t.due < day() && !done ? 'due late' : 'due'}>
        {t.due === day() ? 'Today' : dateLabel(t.due)}
      </span>
    </div>
  )
}
