import { useState } from 'react'
import { Add, Badge, Blank, Filter, PageTitle } from '../components/Elements'
import { useSpace } from '../lib/workspace'
import type { Invoice } from '../../../shared/contracts'
import { day, dateLabel } from '../../../shared/dates'
const state = (i: Invoice) => (i.paidAt ? 'Paid' : i.due < day() ? 'Overdue' : 'Unpaid')
export function Billing() {
  const { me, invoices, expenses, projects, fmt, open } = useSpace(),
    admin = me.role === 'Admin'
  const [scope, choose] = useState('All invoices')
  const list = invoices.filter((i) => scope === 'All invoices' || state(i) === scope)
  const paid = invoices.filter((i) => i.paidAt).reduce((n, i) => n + i.amount, 0)
  const pending = invoices.reduce((n, i) => n + (i.paidAt ? 0 : i.amount), 0)
  const cost = expenses.reduce((n, i) => n + i.amount, 0)
  const [span, setSpan] = useState('6 months')
  const monthly = Array.from({ length: parseInt(span) }, (_, i) => {
    const now = new Date()
    const date = new Date(now.getFullYear(), now.getMonth() - parseInt(span) + i + 1, 1)
    const month = day(0, date).slice(0, 7)
    return {
      label: date.toLocaleDateString('en-US', { month: 'short' }),
      paid: invoices.filter((t) => t.paidAt?.startsWith(month)).reduce((n, t) => n + t.amount, 0),
      cost: expenses.filter((t) => t.createdAt.startsWith(month)).reduce((n, t) => n + t.amount, 0),
    }
  })
  const max = Math.max(1, ...monthly.flatMap((m) => [m.paid, m.cost]))
  return (
    <>
      <PageTitle label="Invoices" hint="Open an invoice to see its details or save a PDF.">
        {admin && (
          <>
            <Add kind="expenses" secondary>
              Expense
            </Add>
            <Add kind="invoices">New invoice</Add>
          </>
        )}
      </PageTitle>
      <div className="card cash">
        {[
          [admin ? 'Received' : 'Paid', paid],
          ['Outstanding', pending],
          ...(admin
            ? [
                ['Expenses', cost],
                ['Net cash', paid - cost],
              ]
            : []),
        ].map(([k, n]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{fmt(Number(n))}</b>
          </div>
        ))}
      </div>
      <div className={admin ? 'dashgrid' : 'sections'}>
        <section className="card block">
          <div className="blockhead">
            <h2>Invoices</h2>
            <Filter
              label="Invoice status"
              value={scope}
              set={choose}
              options={['All invoices', 'Paid', 'Unpaid', 'Overdue']}
            />
          </div>
          {!list.length && <Blank>No invoices in this view.</Blank>}
          {list.map((i) => (
            <button key={i.id} className="line" onClick={() => open('invoices', i.id)}>
              <span className="grow">
                <strong>{i.name}</strong>
                <small>
                  {i.number} / Due {dateLabel(i.due, true)}
                </small>
              </span>
              <Badge>{state(i)}</Badge>
              <strong>{fmt(i.amount)}</strong>
            </button>
          ))}
        </section>
        {admin && (
          <div className="sections">
            <section className="card block">
              <div className="blockhead">
                <h2>Cash flow</h2>
                <Filter
                  label="Time span"
                  value={span}
                  set={setSpan}
                  options={['3 months', '6 months', '12 months']}
                />
              </div>
              <div className="cashchart">
                {monthly.map((m) => (
                  <div
                    key={m.label}
                    tabIndex={0}
                    aria-label={m.label + ' received ' + fmt(m.paid) + ', spent ' + fmt(m.cost)}
                  >
                    <span className="bar paidbar" style={{ height: (m.paid / max) * 100 + '%' }} />
                    <span className="bar" style={{ height: (m.cost / max) * 100 + '%' }} />
                    <small>{m.label}</small>
                    <span className="charttip">
                      {m.label}
                      <br />
                      In {fmt(m.paid)}
                      <br />
                      Out {fmt(m.cost)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="legend">
                <span>Received</span>
                <span>Expenses</span>
              </div>
            </section>
            <section className="card block">
              <div className="blockhead">
                <h2>Expenses</h2>
              </div>
              {!expenses.length && <Blank>No expenses recorded.</Blank>}
              {expenses.map((i) => (
                <div className="line" key={i.id}>
                  <span className="grow">
                    <strong>{i.name}</strong>
                    <small>{projects.find((p) => p.id === i.projectId)?.name}</small>
                  </span>
                  <strong>{fmt(i.amount)}</strong>
                </div>
              ))}
            </section>
          </div>
        )}
      </div>
    </>
  )
}
export function InvoiceSheet({ item }: { item: Invoice }) {
  const { workspace, projects, clients, fmt } = useSpace()
  const p = projects.find((p) => p.id === item.projectId)!,
    c = clients.find((c) => c.id === p.clientId)!
  return (
    <article className="receipt">
      <div className="between">
        <h2>{workspace.name}</h2>
        <Badge>{state(item)}</Badge>
      </div>
      <p>Invoice {item.number}</p>
      <div className="between">
        <div>
          <small>Billed to</small>
          <strong>{c.name}</strong>
          <p>{c.contact}</p>
          <p>{c.email}</p>
        </div>
        <div>
          <small>Issued</small>
          <strong>{dateLabel(item.createdAt, true)}</strong>
          <small>Due</small>
          <strong>{dateLabel(item.due, true)}</strong>
        </div>
      </div>
      <div className="between">
        <div>
          <strong>{item.name}</strong>
          <p>{p.name}</p>
        </div>
        <span>{fmt(item.amount)}</span>
      </div>
      <div className="between">
        <b>Total ({workspace.currency})</b>
        <h2>{fmt(item.amount)}</h2>
      </div>
      {item.paidAt && <p>Payment recorded on {dateLabel(item.paidAt, true)}</p>}
    </article>
  )
}
