import { useState } from 'react'
import { Search } from 'lucide-react'
import { go, useSpace } from '../lib/workspace'
import { Blank } from './Elements'
export function SearchPanel({ close }: { close: () => void }) {
  const { clients, projects, tasks, reviews, invoices, open } = useSpace(),
    [term, set] = useState('')
  const rows = [
    ...projects.map((p) => ({
      title: p.name,
      category: 'Project',
      run: () => {
        close()
        go('projects/' + p.id)
      },
    })),
    ...clients.map((c) => ({
      title: c.name,
      category: 'Client',
      run: () => open('clients', c.id),
    })),
    ...tasks.map((t) => ({ title: t.name, category: 'Task', run: () => open('tasks', t.id) })),
    ...reviews.map((r) => ({
      title: r.name + ' v' + r.round,
      category: 'Review',
      run: () => open('reviews', r.id),
    })),
    ...invoices.map((i) => ({
      title: i.number + ' ' + i.name,
      category: 'Invoice',
      run: () => open('invoices', i.id),
    })),
  ]
  const found = rows
    .filter((r) => r.title.toLowerCase().includes(term.trim().toLowerCase()))
    .slice(0, 15)
  return (
    <>
      <label className="find">
        <Search size={18} />
        <input
          autoFocus
          aria-label="Search workspace"
          type="search"
          placeholder="Search by name or invoice number"
          value={term}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') found[0]?.run()
          }}
        />
      </label>
      <div>
        {found.map((r, i) => (
          <button className="line" key={i} onClick={r.run}>
            <span className="grow">{r.title}</span>
            <small>{r.category}</small>
          </button>
        ))}
        {!found.length && <Blank>No matching records.</Blank>}
      </div>
    </>
  )
}
