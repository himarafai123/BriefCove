import { useState, type FormEvent, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X, Copy, Printer } from 'lucide-react'
import { useSpace, type Modal } from '../lib/workspace'
import { message } from '../lib/api'
import { Activity } from '../features/Overview'
import { InvoiceSheet } from '../features/Billing'
import { SearchPanel } from './SearchPanel'
import { ReviewDetail, encodeImage } from './ReviewDetail'
import { Field, MoneyField, Select, Note, Password } from './Fields'
import { colors, projectStages, stages } from '../../../shared/contracts'
import { day } from '../../../shared/dates'

export function Panels({ modal, close }: { modal: Modal; close: () => void }) {
  const { kind, id, parent, stage } = modal
  const { projects, clients, me, tasks, reviews, team, invoices, workspace, save, flash, open } =
    useSpace()
  const [failure, error] = useState(''),
    [busy, lock] = useState(false),
    [confirm, ask] = useState(''),
    [link, show] = useState('')
  const [role, choose] = useState('Member')
  const [record] = useState(() => ({
    client: clients.find((x) => x.id === id),
    project: projects.find((x) => x.id === id),
    task: tasks.find((x) => x.id === id),
    review: reviews.find((x) => x.id === id),
    invoice: invoices.find((x) => x.id === id),
    user: team.find((x) => x.id === id),
  }))
  const { client: c, project: p, task: t, review: r, invoice: i, user } = record
  const admin = me.role === 'Admin'
  let title = '',
    action = 'Save changes',
    fields: ReactNode = null,
    version: number | undefined
  let danger = false,
    readonly = false
  const projectField = (
    <Select
      name="projectId"
      label="Project"
      options={projects}
      initial={t?.projectId || parent || projects[0]?.id}
      disabled={!!t || !!parent}
    />
  )
  const amount = <MoneyField label={'Amount (' + workspace.currency + ')'} name="amount" />
  const dueField = (date = day(7)) => (
    <Field
      type="date"
      name="due"
      label="Due date"
      defaultValue={date}
      min="1900-01-01"
      max="2200-12-31"
    />
  )
  if (kind === 'search') {
    title = 'Search workspace'
    fields = <SearchPanel close={close} />
    readonly = true
  }
  if (kind === 'activity') {
    title = 'Workspace activity'
    fields = <Activity />
    readonly = true
  }
  if (kind === 'help') {
    title = 'Help and shortcuts'
    readonly = true
    fields = (
      <div className="guide">
        <h3>Find your work</h3>
        <p>Press Ctrl K or Command K to search. Press Escape to close a dialog.</p>
        <h3>Work with a client</h3>
        <p>
          Create a client before starting a project. Invite a contact from Team and assign them to
          that client. Project discussions are shared with the client.
        </p>
        <h3>Review a version</h3>
        <p>
          Submit work under Approvals. Only the linked client can decide. Submit another version
          with the same project and title to keep the history together.
        </p>
        <h3>Billing</h3>
        <p>
          Open an invoice to print or save a PDF. Recording payment logs a full payment. It does not
          move money.
        </p>
        {__PLAYGROUND__ && (
          <p>
            This private preview uses sample data in memory. Refresh to reset it. Use your profile
            to switch roles. Sign-in and invitations are in the installable project.
          </p>
        )}
      </div>
    )
  }
  if (kind === 'clients') {
    title = c ? (admin ? 'Edit client' : 'Client details') : 'New client'
    version = c?.version
    danger = !!c && admin
    readonly = !admin
    if (!c) action = 'Create client'
    fields = (
      <>
        <Field name="name" label="Company" defaultValue={c?.name} />
        <Field name="contact" label="Contact name" defaultValue={c?.contact} />
        <Field
          type="email"
          maxLength={254}
          name="email"
          label="Contact email"
          defaultValue={c?.email}
        />
        <Select name="color" label="Project mark" initial={c?.color} options={colors} />
      </>
    )
  }
  if (kind === 'projects') {
    title = p ? 'Edit project' : 'New project'
    version = p?.version
    if (!p) action = 'Create project'
    fields = (
      <>
        <Field
          name="name"
          label="Project name"
          defaultValue={p?.name}
          placeholder="Website redesign"
        />
        <Select
          name="clientId"
          label="Client"
          options={clients}
          initial={p?.clientId || parent || clients[0]?.id}
          disabled={!!p}
        />
        <div className="fieldrow">
          {dueField(p?.due)}
          <MoneyField
            label={'Budget (' + workspace.currency + ')'}
            name="budget"
            min={0}
            amount={p?.budget ?? 0}
          />
        </div>
        <Select name="status" label="Status" options={projectStages} initial={p?.status} />
        <Note name="description" label="Project brief" initial={p?.description} />
      </>
    )
  }
  if (kind === 'tasks') {
    readonly = !!t && !admin && me.id !== t.assigneeId
    title = t ? (readonly ? 'Task details' : 'Edit task') : 'New task'
    version = t?.version
    danger = !!t && admin
    if (!t) action = 'Create task'
    fields = (
      <>
        <Field name="name" label="Task name" defaultValue={t?.name} />
        {projectField}
        <div className="fieldrow">
          <Select
            name="assigneeId"
            label="Assigned to"
            initial={t?.assigneeId || me.id}
            disabled={!admin}
            options={team.filter((u) => u.active && u.role !== 'Client')}
          />
          {dueField(t?.due || day())}
        </div>
        <div className="fieldrow">
          <Select
            name="status"
            label="Status"
            initial={t?.status || stage || 'To do'}
            options={stages}
          />
          <Select
            name="priority"
            label="Priority"
            initial={t?.priority || 'Medium'}
            options={['Low', 'Medium', 'High']}
          />
        </div>
        <Field
          name="minutes"
          label="Total time logged (minutes)"
          type="number"
          min={0}
          max={600000}
          defaultValue={t?.minutes ?? 0}
        />
      </>
    )
  }
  if (kind === 'reviews') {
    const previous = reviews.find((a) => a.id === stage)
    title = r ? 'Review submission' : previous ? 'New version' : 'Submit work'
    version = r?.version
    action = r ? 'Record decision' : 'Submit for approval'
    readonly = !!r && (me.role !== 'Client' || r.status !== 'Pending')
    fields = r ? (
      <>
        <ReviewDetail item={r} />
        {!readonly && (
          <>
            <Select
              name="status"
              label="Your decision"
              options={['Approved', 'Changes requested']}
            />
            <Note name="feedback" label="Feedback" />
            <p className="helper">Decisions are final for this version.</p>
          </>
        )}
        {me.role !== 'Client' &&
          r.status !== 'Pending' &&
          !reviews.some(
            (k) => k.projectId === r.projectId && k.name === r.name && k.round > r.round,
          ) && (
            <button
              className="button"
              type="button"
              onClick={() => open('reviews', undefined, r.projectId, r.id)}
            >
              Submit next version
            </button>
          )}
      </>
    ) : (
      <>
        {projectField}
        <Field
          name="name"
          label="Submission title"
          defaultValue={previous?.name}
          readOnly={!!previous}
        />
        <Note name="description" label="What should the client review?" required />
        <Field
          name="url"
          type="url"
          required={false}
          label="HTTPS link (optional)"
          maxLength={1200}
          placeholder="https://"
        />
        <Field
          name="image"
          type="file"
          required={false}
          accept="image/png,image/jpeg,image/webp"
          label="Image (optional, up to 3 MB)"
        />
      </>
    )
  }
  if (kind === 'invoices') {
    title = i ? 'Invoice details' : 'New invoice'
    version = i?.version
    action = i ? 'Record payment' : 'Issue invoice'
    readonly = !!i && (!admin || !!i.paidAt)
    fields = i ? (
      <>
        <InvoiceSheet item={i} />
        <button type="button" className="button secondary no-print" onClick={() => window.print()}>
          <Printer size={16} />
          Print or save PDF
        </button>
      </>
    ) : (
      <>
        {projectField}
        <Field name="name" label="Description" />
        <div className="fieldrow">
          {amount}
          {dueField(day(14))}
        </div>
        <p className="helper">Issued invoices are visible in the client portal immediately.</p>
      </>
    )
  }
  if (kind === 'expenses') {
    title = 'Record expense'
    action = 'Save expense'
    fields = (
      <>
        {projectField}
        <Field name="name" label="Description" />
        {amount}
      </>
    )
  }
  if (kind === 'profile') {
    title = 'Your profile'
    fields = (
      <>
        <Field name="name" label="Display name" defaultValue={me.name} />
        <Field
          label="Email"
          defaultValue={workspace.demo ? 'Sample account' : me.email}
          disabled
          maxLength={254}
        />
      </>
    )
  }
  if (kind === 'workspace') {
    title = 'Workspace settings'
    fields = (
      <>
        <Field name="name" label="Workspace name" defaultValue={workspace.name} />
        <p>Currency is fixed to {workspace.currency} to keep past invoices consistent.</p>
      </>
    )
  }
  if (kind === 'password') {
    title = 'Change password'
    fields = (
      <>
        <Password label="Current password" name="current" current />
        <Password label="New password" />
        <p>Changing your password will sign out other sessions.</p>
      </>
    )
  }
  if (kind === 'notice' && user) {
    title = (user.active ? 'Revoke' : 'Restore') + ' access'
    action = title
    fields = (
      <p>
        {user.active
          ? 'All sessions for ' + user.name + ' will be closed immediately.'
          : 'Allow ' + user.name + ' to sign in again.'}
      </p>
    )
  }
  if (kind === 'invite') {
    title = 'Invite someone'
    action = 'Create invitation'
    fields = (
      <>
        <Field label="Email address" name="email" type="email" maxLength={254} />
        <Select label="Role" name="role" options={['Member', 'Client']} onChange={choose} />
        {role === 'Client' && <Select label="Client" name="clientId" options={clients} />}
        <p className="helper">
          Share the single-use link privately with the recipient. It expires after 48 hours.
        </p>
      </>
    )
  }
  if ((kind === 'projects' || (kind === 'invite' && role === 'Client')) && !clients.length) {
    fields = (
      <>
        <p>Add a client first so the workspace knows who this is for.</p>
        <button type="button" className="button" onClick={() => open('clients')}>
          New client
        </button>
      </>
    )
    readonly = true
  } else if (['tasks', 'expenses', 'invoices', 'reviews'].includes(kind) && !projects.length) {
    fields = admin ? (
      <>
        <p>Create a project first.</p>
        <button type="button" className="button" onClick={() => open('projects')}>
          New project
        </button>
      </>
    ) : (
      <p>An administrator needs to add a project first.</p>
    )
    readonly = true
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || readonly) return
    if (i && !confirm) {
      ask('Record full payment for ' + i.number + '? This action is final.')
      return
    }
    if (r && !confirm) {
      ask('Record your decision for version ' + r.round + '?')
      return
    }
    const form = new FormData(e.currentTarget)
    const values: Record<string, unknown> = Object.fromEntries(form)
    if (version) values.version = version
    for (const key of ['amount', 'budget'])
      if (key in values) values[key] = Math.round(Number(values[key]) * 100)
    if ('minutes' in values) values.minutes = Number(values.minutes)
    error('')
    lock(true)
    try {
      if (values.image instanceof File) {
        if (values.image.size) values.image = await encodeImage(values.image)
        else delete values.image
      }
      if (kind === 'invite') {
        const result = await save('auth/invites', { clientId: null, ...values })
        show(result.url!)
        return
      }
      if (kind === 'notice' && user)
        await save('auth/members/' + user.id, { active: !user.active }, 'PATCH')
      else if (kind === 'password') await save('auth/password', values, 'PATCH')
      else if (confirm === 'delete') await save(kind + '/' + id, { version }, 'DELETE')
      else
        await save(
          kind + (id ? '/' + id : ''),
          values,
          id || kind === 'profile' || kind === 'workspace' ? 'PATCH' : 'POST',
        )
      close()
      flash(
        confirm === 'delete'
          ? 'Record deleted'
          : kind === 'reviews'
            ? r
              ? 'Decision recorded'
              : 'Submitted for review'
            : id
              ? 'Changes saved'
              : 'Saved successfully',
      )
    } catch (e) {
      error(message(e))
      ask('')
    } finally {
      lock(false)
    }
  }
  const content = <>{fields}</>
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v && !busy) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content aria-describedby={undefined} className="modal">
          <div className="between modaltop">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon" aria-label="Close">
              <X size={20} />
            </Dialog.Close>
          </div>
          {link ? (
            <div className="fields">
              <p>This private link works once, for the invited email address.</p>
              <textarea
                aria-label="Invitation link"
                readOnly
                value={link}
                onFocus={(e) => e.target.select()}
              />
              <button
                className="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link)
                    flash('Link copied')
                  } catch {
                    flash('Select the link and copy it manually.')
                  }
                }}
              >
                <Copy size={16} />
                Copy invitation
              </button>
            </div>
          ) : (
            <form onSubmit={submit}>
              {readonly && ['tasks', 'clients'].includes(kind) ? (
                <fieldset disabled className="fields">
                  {content}
                </fieldset>
              ) : (
                <div className="fields">{content}</div>
              )}
              {failure && (
                <p role="alert" className="error">
                  {failure}
                </p>
              )}
              {confirm && (
                <p className="confirm">
                  {confirm === 'delete' ? 'Permanently delete this record?' : confirm}
                </p>
              )}
              {!readonly && (
                <div className="foot">
                  {danger && !confirm && (
                    <button className="textlink late" type="button" onClick={() => ask('delete')}>
                      Delete
                    </button>
                  )}
                  <div className="grow" />
                  <button
                    type="button"
                    className="button secondary"
                    disabled={busy}
                    onClick={() => (confirm ? ask('') : close())}
                  >
                    Cancel
                  </button>
                  <button
                    className={'button ' + (confirm === 'delete' ? 'danger' : '')}
                    disabled={busy}
                    formNoValidate={confirm === 'delete'}
                  >
                    {busy
                      ? 'Saving...'
                      : confirm === 'delete'
                        ? 'Delete'
                        : confirm
                          ? 'Confirm'
                          : action}
                  </button>
                </div>
              )}
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
