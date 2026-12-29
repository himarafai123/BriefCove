import { useState, type FormEvent } from 'react'
import { CalendarDays, MessageSquare, Clock3 } from 'lucide-react'
import type { Project } from '../../../shared/contracts'
import { dateLabel } from '../../../shared/dates'
import { Add, Blank, Badge, Mark, PageTitle, TaskLine } from '../components/Elements'
import { percent, useSpace } from '../lib/workspace'
import { message } from '../lib/api'
import { ReviewList } from './Overview'

function Discussion({ projectId }: { projectId: string }) {
  const { comments, me, team, save, flash } = useSpace()
  const [posting, busy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    busy(true)
    try {
      await save('comments', { body: new FormData(form).get('body'), projectId })
      form.reset()
    } catch (e) {
      flash(message(e))
    } finally {
      busy(false)
    }
  }
  return (
    <section className="card block">
      <div className="blockhead">
        <h2 className="inline">
          <MessageSquare size={19} /> Discussion
        </h2>
      </div>
      <div className="pad">
        <p>Visible to the team and this client.</p>
        <form onSubmit={submit} className="discussion">
          <textarea
            aria-label="Message"
            name="body"
            rows={3}
            maxLength={1500}
            required
            placeholder="Write a message"
          />
          <button className="button" disabled={posting}>
            Post message
          </button>
        </form>
        {comments
          .filter((c) => c.projectId === projectId)
          .map((c) => (
            <div className="note" key={c.id}>
              <strong>
                {c.authorId === me.id ? 'You' : team.find((u) => u.id === c.authorId)?.name}
              </strong>
              <small> {dateLabel(c.createdAt)}</small>
              <p>{c.body}</p>
            </div>
          ))}
      </div>
    </section>
  )
}
export function ProjectDetail({ p }: { p: Project }) {
  const { me, tasks, clients, open, fmt, invoices, expenses } = useSpace()
  const work = tasks.filter((t) => t.projectId === p.id),
    c = clients.find((c) => c.id === p.clientId)!
  const paid = invoices
    .filter((i) => i.projectId === p.id && i.paidAt)
    .reduce((n, i) => n + i.amount, 0)
  const cost = expenses.filter((i) => i.projectId === p.id).reduce((n, i) => n + i.amount, 0)
  return (
    <>
      <PageTitle label={p.name} hint={c.name}>
        {me.role === 'Admin' && (
          <button className="button secondary" onClick={() => open('projects', p.id)}>
            Edit project
          </button>
        )}
        <a className="button secondary" href="#projects">
          All projects
        </a>
      </PageTitle>
      <div className="card pad projectinfo">
        <div className="actions">
          <Mark color={c.color} />
          <Badge>{p.status}</Badge>
          <span className="inline">
            <CalendarDays size={16} /> Due {dateLabel(p.due, true)}
          </span>
        </div>
        {p.description && <p>{p.description}</p>}
        {me.role !== 'Client' && (
          <div className="facts">
            <span>{percent(work)}% of tasks complete</span>
            <span className="inline">
              <Clock3 size={16} />
              {(work.reduce((n, t) => n + t.minutes, 0) / 60).toFixed(1)} hours
            </span>
            {me.role === 'Admin' && (
              <>
                <span>Budget {fmt(p.budget)}</span>
                <span>Received less expenses {fmt(paid - cost)}</span>
              </>
            )}
          </div>
        )}
      </div>
      <div className="dashgrid">
        <div className="sections">
          <section className="card block">
            <div className="blockhead">
              <h2>Approvals</h2>
              {me.role !== 'Client' && (
                <Add kind="reviews" parent={p.id} secondary>
                  Submit work
                </Add>
              )}
            </div>
            <ReviewList projectId={p.id} />
          </section>
          {me.role !== 'Client' && (
            <section className="card block">
              <div className="blockhead">
                <h2>Tasks</h2>
                <Add kind="tasks" parent={p.id} secondary>
                  New task
                </Add>
              </div>
              {!work.length && <Blank>Add a task to get started.</Blank>}
              {work.map((t) => (
                <TaskLine t={t} key={t.id} />
              ))}
            </section>
          )}
        </div>
        <Discussion projectId={p.id} />
      </div>
    </>
  )
}
