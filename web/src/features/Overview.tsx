import { useState } from 'react'
import {
  CalendarDays,
  FolderKanban,
  Wallet,
  SquareCheckBig,
  ReceiptText,
  Users,
  Files,
} from 'lucide-react'
import { day, dateLabel } from '../../../shared/dates'
import { Add, Blank, TaskLine, Badge, Mark, Avatar } from '../components/Elements'
import { go, percent, useSpace, timeSince } from '../lib/workspace'
import type { Project } from '../../../shared/contracts'

function Spark({ values }: { values: number[] }) {
  const max = Math.max(...values, 1),
    min = Math.min(...values)
  const xy = values.map((v, i) => [
    (i * 94) / (values.length - 1) + 1,
    32 - ((v - min) / (max - min || 1)) * 26,
  ])
  const coords = xy
    .map(([x, y], i) => {
      if (!i) return 'M' + x + ' ' + y
      const [px, py] = xy[i - 1],
        mx = (px + x) / 2
      return ' C' + mx + ' ' + py + ' ' + mx + ' ' + y + ' ' + x + ' ' + y
    })
    .join('')
  const id = 'fill' + String(values.join('')).slice(0, 48)
  return (
    <svg className="spark" viewBox="0 0 97 41" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity=".2" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={coords + ' L95 41 H1Z'} fill={'url(#' + id + ')'} />
      <path
        className="trace"
        d={coords}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2.1"
        pathLength="100"
      />
    </svg>
  )
}
function Metrics() {
  const { me, projects, tasks, invoices, clients, fmt, reviews } = useSpace()
  const open = projects.filter((p) => p.status !== 'Completed')
  const paid = invoices.filter((i) => i.paidAt)
  const unpaid = invoices.filter((i) => !i.paidAt)
  const done = tasks.filter((t) => t.status === 'Done')
  const pending = reviews.filter((r) => r.status === 'Pending')
  const sum = (arr: { amount: number }[]) => arr.reduce((v, i) => v + i.amount, 0)
  const series = (values: { date: string; amount?: number }[], step: number, running = false) =>
    Array.from({ length: 12 }, (_, i) => {
      const end = day(-(11 - i) * step),
        start = day(-(12 - i) * step)
      return values.reduce(
        (n, p) =>
          n +
          (p.date.slice(0, 10) <= end && (running || p.date.slice(0, 10) > start)
            ? (p.amount ?? 1)
            : 0),
        0,
      )
    })
  const project = {
    label: 'Active projects',
    value: open.length,
    icon: FolderKanban,
    tone: 'green',
    route: 'projects',
    values: series(
      open.map((p) => ({ date: p.createdAt })),
      7,
      true,
    ),
    title: 'Active projects by creation date',
  }
  const task = {
    label: 'Tasks completed',
    value: done.length,
    icon: SquareCheckBig,
    tone: 'blue',
    route: 'tasks',
    values: series(
      done.map((t) => ({ date: t.due })),
      2,
      true,
    ),
    title: 'Completed tasks by due date',
  }
  const revenue = {
    label: 'Total revenue',
    value: fmt(sum(paid)),
    icon: Wallet,
    tone: 'violet',
    route: 'invoices',
    values: series(
      paid.map((p) => ({ date: p.paidAt!, amount: p.amount })),
      7,
    ),
    title: 'Payments per week over 12 weeks',
  }
  const balance = {
    label: 'Outstanding',
    value: fmt(sum(unpaid)),
    icon: ReceiptText,
    tone: 'amber',
    route: 'invoices',
    values: series(
      invoices.map((p) => ({ date: p.createdAt, amount: p.amount })),
      7,
    ),
    title: 'Amounts billed per week over 12 weeks',
  }
  const review = {
    label: 'Pending approvals',
    value: pending.length,
    icon: Files,
    tone: 'violet',
    route: 'reviews',
    values: series(
      pending.map((p) => ({ date: p.createdAt })),
      1,
      true,
    ),
    title: 'Pending submissions by date',
  }
  const people = {
    label: 'Clients',
    value: clients.length,
    icon: Users,
    tone: 'amber',
    route: 'clients',
    values: series(
      clients.map((p) => ({ date: p.createdAt })),
      14,
      true,
    ),
    title: 'Clients by creation date',
  }
  const cards =
    me.role === 'Admin'
      ? [project, task, revenue, balance]
      : me.role === 'Member'
        ? [project, task, review, people]
        : [project, review, { ...revenue, label: 'Payments made', tone: 'blue' }, balance]
  return (
    <div className="metrics">
      {cards.map(({ icon: Icon, label, tone, route, value, values, title }) => (
        <button
          className={'card metric ' + tone}
          key={label}
          onClick={() => go(route)}
          title={title}
        >
          <div>
            <span className="miniicon">
              <Icon size={18} />
            </span>
            {label}
          </div>
          <div>
            <b className={String(value).length > 9 ? 'long' : ''}>{value}</b>
            <Spark values={values} />
          </div>
        </button>
      ))}
    </div>
  )
}
export function ProjectRows({ items }: { items: Project[] }) {
  const { tasks, clients, me, team } = useSpace()
  const client = me.role === 'Client'
  if (!items.length) return <Blank>No projects to display yet.</Blank>
  return (
    <div className={'projectrows ' + (client ? 'portal' : '')}>
      <div className="projectrow tablehead">
        <span>Project name</span>
        <span>{client ? 'Status' : 'Progress'}</span>
        <span>Due date</span>
        {!client && <span>Team</span>}
      </div>
      {items.map((p) => {
        const c = clients.find((c) => c.id === p.clientId)
        const work = tasks.filter((t) => t.projectId === p.id),
          done = percent(work)
        const members = team.filter((u) => work.some((t) => t.assigneeId === u.id))
        return (
          <button className="projectrow" key={p.id} onClick={() => go('projects/' + p.id)}>
            <span className="identity">
              <Mark color={c?.color} />
              <span>
                <strong>{p.name}</strong>
                <small>{c?.name}</small>
              </span>
            </span>
            {client ? (
              <Badge>{p.status}</Badge>
            ) : (
              <span className="pct">
                <span className="meter">
                  <i style={{ width: done + '%' }} />
                </span>
                {done}%
              </span>
            )}
            <span className={p.due < day() && p.status !== 'Completed' ? 'late' : ''}>
              {dateLabel(p.due)}
            </span>
            {!client && (
              <span className="stack">
                {members.slice(0, 3).map((m) => (
                  <Avatar key={m.id} index={team.indexOf(m)} name={m.name} />
                ))}
                {members.length > 3 && <span className="avatar extra">+{members.length - 3}</span>}
                {!members.length && <small>Unassigned</small>}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
export function Activity() {
  const { events } = useSpace()
  return (
    <div className="feed">
      {!events.length && <Blank>Updates will appear here as the team works.</Blank>}
      {events.map((e, i) => (
        <div className="line" key={e.id}>
          <Avatar name={e.actor} index={i + 1} />
          <span className="grow">
            <strong>{e.actor}</strong> {e.action}
          </span>
          <small>{timeSince(e.createdAt)}</small>
        </div>
      ))}
    </div>
  )
}
export function ReviewList({ limit = 100000, projectId }: { limit?: number; projectId?: string }) {
  const { projects, reviews, open } = useSpace()
  const items = reviews.filter((r) => !projectId || r.projectId === projectId).slice(0, limit)
  return (
    <>
      {!items.length && <Blank>No submissions to review yet.</Blank>}
      {items.map((r) => (
        <button className="line" key={r.id} onClick={() => open('reviews', r.id)}>
          <span className="grow">
            <strong>{r.name}</strong>
            <small>
              {projects.find((p) => p.id === r.projectId)?.name}, version {r.round}
            </small>
          </span>
          <Badge>{r.status}</Badge>
        </button>
      ))}
    </>
  )
}
export function Overview() {
  const { me, tasks, projects, open, events } = useSpace()
  const [scope, setScope] = useState('Open')
  const isClient = me.role === 'Client'
  const mine = tasks
    .filter(
      (t) =>
        t.assigneeId === me.id && (scope === 'Open' ? t.status !== 'Done' : t.status === 'Done'),
    )
    .sort((a, b) => a.due.localeCompare(b.due))
  const hour = new Date().getHours()
  const upcoming = projects
    .filter((p) => p.status !== 'Completed')
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 5)
  return (
    <>
      <section className="hero">
        <div className="herotext">
          <div className="herodate">
            <CalendarDays size={16} />
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </div>
          <h1>
            Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'},{' '}
            {me.name.split(' ')[0]}
          </h1>
          <div className="actions">
            {me.role === 'Admin' ? (
              <>
                <Add kind="projects">New project</Add>
                <Add kind="tasks" secondary>
                  New task
                </Add>
              </>
            ) : isClient ? (
              <button className="button" onClick={() => go('reviews')}>
                View approvals
              </button>
            ) : (
              <Add kind="tasks">New task</Add>
            )}
          </div>
        </div>
      </section>
      <Metrics />
      <div className="dashgrid">
        <section className="card block">
          <div className="blockhead">
            <h2>Active projects</h2>
            <a href="#projects">View all</a>
          </div>
          <ProjectRows items={upcoming} />
        </section>
        {isClient ? (
          <section className="card block">
            <div className="blockhead">
              <h2>Approvals</h2>
              <a href="#reviews">View all</a>
            </div>
            <ReviewList limit={5} />
          </section>
        ) : (
          <section className="card block">
            <div className="blockhead">
              <h2>My tasks</h2>
              <a href="#tasks">View all</a>
            </div>
            <div className="tabs">
              {['Open', 'Completed'].map((t) => (
                <button key={t} className={t === scope ? 'active' : ''} onClick={() => setScope(t)}>
                  {t}
                  {scope === t && <span>{mine.length}</span>}
                </button>
              ))}
            </div>
            {mine.slice(0, 5).map((t) => (
              <TaskLine t={t} key={t.id} />
            ))}
            {!mine.length && (
              <Blank>
                {scope === 'Open' ? 'You are all caught up.' : 'No completed tasks yet.'}
              </Blank>
            )}
          </section>
        )}
      </div>
      {!isClient && (
        <div className="dashgrid lower">
          <section className="card block">
            <div className="blockhead">
              <h2>Latest approvals</h2>
              <a href="#reviews">View all</a>
            </div>
            <ReviewList limit={4} />
          </section>
          {me.role === 'Admin' && (
            <section className="card block">
              <div className="blockhead">
                <h2>Recent activity</h2>
                {events.length > 0 && (
                  <button className="textlink" onClick={() => open('activity')}>
                    View all
                  </button>
                )}
              </div>
              <Activity />
            </section>
          )}
        </div>
      )}
    </>
  )
}
