import { useState } from 'react'
import { projectStages } from '../../../shared/contracts'
import { Add, Filter, Find, PageTitle } from '../components/Elements'
import { useSpace } from '../lib/workspace'
import { ProjectRows } from './Overview'

export function Projects() {
  const { me, projects, clients } = useSpace()
  const [query, set] = useState(''),
    [filter, choose] = useState('All statuses')
  const items = projects.filter(
    (p) =>
      (filter === 'All statuses' || p.status === filter) &&
      (p.name + ' ' + clients.find((c) => c.id === p.clientId)?.name)
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  return (
    <>
      <PageTitle label="Projects" hint="See what is in progress and what is coming up.">
        {me.role === 'Admin' && <Add kind="projects">New project</Add>}
      </PageTitle>
      <section className="card block">
        <div className="blockhead">
          <Find text={query} set={set} placeholder="Find a project or client" />
          <Filter
            value={filter}
            set={choose}
            options={['All statuses', ...projectStages]}
            label="Project status"
          />
        </div>
        <ProjectRows items={items} />
      </section>
    </>
  )
}
