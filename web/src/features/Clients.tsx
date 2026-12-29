import { useState } from 'react'
import { Mail, Plus, SquarePen } from 'lucide-react'
import { Add, Blank, Find, Mark, PageTitle } from '../components/Elements'
import { useSpace } from '../lib/workspace'

export function Clients() {
  const { me, clients, projects, open } = useSpace()
  const [query, set] = useState('')
  const visible = clients.filter((c) =>
    (c.name + c.contact + c.email).toLowerCase().includes(query.toLowerCase()),
  )
  return (
    <>
      <PageTitle label="Clients" hint="Contacts and projects for each client.">
        {me.role === 'Admin' && <Add kind="clients">New client</Add>}
      </PageTitle>
      <div className="toolbar">
        <Find text={query} set={set} placeholder="Search clients" />
      </div>
      <div className="tilegrid">
        {visible.map((c) => {
          const list = projects.filter((p) => p.clientId === c.id)
          return (
            <article className="card tile" key={c.id}>
              <div className="between">
                <Mark color={c.color} />
                {me.role === 'Admin' && (
                  <button
                    className="icon"
                    title="Edit client"
                    onClick={() => open('clients', c.id)}
                  >
                    <SquarePen size={18} />
                  </button>
                )}
              </div>
              <h2>{c.name}</h2>
              <p>{c.contact}</p>
              <a className="inline" href={'mailto:' + c.email}>
                <Mail size={15} />
                {c.email}
              </a>
              <div className="projectlinks">
                <small>{list.length === 1 ? '1 project' : list.length + ' projects'}</small>
                {list.map((p) => (
                  <a key={p.id} href={'#projects/' + p.id}>
                    {p.name}
                  </a>
                ))}
              </div>
              {me.role === 'Admin' && (
                <button
                  className="textlink inline"
                  onClick={() => open('projects', undefined, c.id)}
                >
                  <Plus size={16} /> Add project
                </button>
              )}
            </article>
          )
        })}
      </div>
      {!visible.length && <Blank>No clients found.</Blank>}
    </>
  )
}
