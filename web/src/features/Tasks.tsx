import { useState } from 'react'
import { CalendarDays, Plus, List, LayoutGrid } from 'lucide-react'
import { stages, type Task } from '../../../shared/contracts'
import { dateLabel } from '../../../shared/dates'
import { Add, Avatar, Badge, Filter, Find, PageTitle, TaskLine } from '../components/Elements'
import { taskFields, useSpace } from '../lib/workspace'
import { message } from '../lib/api'

export function Tasks() {
  const { me, tasks, team, projects, save, flash, open } = useSpace()
  const [mine, choose] = useState('My tasks'),
    [query, set] = useState(''),
    [board, layout] = useState(true)
  const visible = tasks.filter(
    (t) =>
      (mine === 'All tasks' || me.id === t.assigneeId) &&
      (t.name + ' ' + projects.find((p) => p.id === t.projectId)?.name)
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  async function move(id: string, status: Task['status']) {
    const task = visible.find((t) => t.id === id)
    if (!task || task.status === status) return
    try {
      await save('tasks/' + id, { ...taskFields(task), status }, 'PATCH')
      flash('Task moved to ' + status)
    } catch (e) {
      flash(message(e))
    }
  }
  return (
    <>
      <PageTitle label="Tasks" hint="Drag a task between stages or open it to edit the details.">
        <Add kind="tasks">New task</Add>
      </PageTitle>
      <div className="toolbar">
        <Find text={query} set={set} placeholder="Find a task" />
        <div className="actions">
          <Filter
            value={mine}
            set={choose}
            options={['My tasks', 'All tasks']}
            label="Show tasks"
          />
          <div className="toggle">
            <button aria-label="Board view" aria-pressed={board} onClick={() => layout(true)}>
              <LayoutGrid size={17} />
            </button>
            <button aria-label="List view" aria-pressed={!board} onClick={() => layout(false)}>
              <List size={17} />
            </button>
          </div>
        </div>
      </div>
      <div className={board ? 'kanban' : 'listview'}>
        {stages.map((stage) => {
          const items = visible.filter((t) => t.status === stage)
          return (
            <div
              key={stage}
              className={'column ' + (board ? '' : 'card block')}
              onDragOver={(e) => {
                e.preventDefault()
                e.currentTarget.classList.add('dragging')
              }}
              onDragLeave={(e) => e.currentTarget.classList.remove('dragging')}
              onDrop={(e) => {
                e.preventDefault()
                e.currentTarget.classList.remove('dragging')
                move(e.dataTransfer.getData('text/plain'), stage)
              }}
            >
              <div className="between">
                <h3>
                  {stage} <small>{items.length}</small>
                </h3>
                <button
                  className="icon"
                  aria-label={'New task in ' + stage}
                  onClick={() => open('tasks', undefined, undefined, stage)}
                >
                  <Plus size={17} />
                </button>
              </div>
              {items.map((t) => {
                const u = team.find((m) => m.id === t.assigneeId)!
                return board ? (
                  <button
                    key={t.id}
                    className="card tasktile"
                    draggable={me.role === 'Admin' || me.id === t.assigneeId}
                    onClick={() => open('tasks', t.id)}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
                  >
                    <Badge>{t.priority}</Badge>
                    <strong>{t.name}</strong>
                    <small>{projects.find((p) => p.id === t.projectId)?.name}</small>
                    <span className="between">
                      <small className="inline">
                        <CalendarDays size={14} />
                        {dateLabel(t.due)}
                      </small>
                      <Avatar name={u.name} index={team.indexOf(u)} />
                    </span>
                  </button>
                ) : (
                  <TaskLine key={t.id} t={t} />
                )
              })}
              {!items.length && (
                <button className="drop" onClick={() => open('tasks', undefined, undefined, stage)}>
                  Add task
                </button>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
