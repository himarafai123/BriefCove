import { Add, Avatar, Badge, PageTitle } from '../components/Elements'
import { useSpace } from '../lib/workspace'

export function Team() {
  const { me, team, open, workspace } = useSpace()
  return (
    <>
      <PageTitle label="Team" hint="Manage studio members and client access.">
        {me.role === 'Admin' && !__PLAYGROUND__ && <Add kind="invite">Invite someone</Add>}
      </PageTitle>
      <section className="card block">
        {team.map((u, i) => (
          <div key={u.id} className="line">
            <Avatar name={u.name} index={i} />
            <span className="grow">
              <strong>
                {u.name}
                {u.id === me.id ? ' (you)' : ''}
              </strong>
              <small>{workspace.demo ? u.role + ' account' : u.email}</small>
            </span>
            <Badge>{u.active ? u.role : 'Inactive'}</Badge>
            {me.role === 'Admin' && u.id !== me.id && (
              <button className="textlink" onClick={() => open('notice', u.id)}>
                {u.active ? 'Revoke' : 'Restore'}
              </button>
            )}
          </div>
        ))}
      </section>
      {__PLAYGROUND__ && (
        <p className="helper">
          Invitations are available in the installed app. Switch roles from your profile to explore
          the client experience.
        </p>
      )}
    </>
  )
}
