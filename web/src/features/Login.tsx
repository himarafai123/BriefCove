import { useState, type FormEvent } from 'react'
import { Brand } from '../components/Elements'
import { Field, Password, Select } from '../components/Fields'
import { api, google, message } from '../lib/api'
import { currencies, type Session } from '../../../shared/contracts'

type Mode = 'login' | 'register' | 'accept' | 'reset'
const headings: Record<Mode, string> = {
  login: 'Welcome back',
  register: 'Create a workspace',
  accept: 'Join your team',
  reset: 'Reset password',
}
const captions: Record<Mode, string> = {
  login: 'Sign in to your BriefCove workspace.',
  register: 'Set up your studio and administrator account.',
  accept: 'Use the email address your invitation was sent to.',
  reset: 'Choose a new password and confirm your email.',
}
const actions: Record<Mode, string> = {
  login: 'Sign in',
  register: 'Create workspace',
  accept: 'Accept invitation',
  reset: 'Reset password',
}
export function Login({ session, done }: { session: Session; done: (s: Session) => void }) {
  const [mode, select] = useState<Mode>(location.hash.startsWith('#join/') ? 'accept' : 'login')
  const [busy, lock] = useState(false),
    [failure, error] = useState(''),
    [info, hint] = useState('')
  const [waiting, stage] = useState(false)
  const login = mode === 'login',
    register = mode === 'register'
  const confirm = session.mail && !login
  function change(next: Mode) {
    select(next)
    hint('')
    error('')
    stage(false)
  }
  async function start(operation: string, body: Record<string, FormDataEntryValue>) {
    lock(true)
    error('')
    try {
      if (operation === 'google') {
        await google(session.google!)
        return
      }
      if (operation === 'reset') {
        await api('auth/reset', body)
        change('login')
        hint('Your password has been updated. Sign in with your new password.')
        return
      }
      if (operation === 'code') {
        await api('auth/code', { email: body.email, purpose: mode })
        stage(true)
        hint('Check your email. Your confirmation code expires after 15 minutes.')
        return
      }
      const result = await api<Session>('auth/' + operation, body)
      history.replaceState({}, '', '/')
      done(result)
    } catch (e) {
      error(message(e))
    } finally {
      lock(false)
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const info = Object.fromEntries(new FormData(e.currentTarget))
    if (mode === 'accept') info.token = location.hash.slice(6)
    start(confirm && !waiting ? 'code' : mode, info)
  }
  return (
    <main className="auth">
      <div className="cover">
        <Brand />
        <div>
          <h1>
            A clearer view of
            <br />
            your studio.
          </h1>
          <p>Projects, client feedback and billing in one place.</p>
        </div>
      </div>
      <div className="login">
        <div className="loginbox">
          <Brand />
          <h1>{headings[mode]}</h1>
          <p>{captions[mode]}</p>
          <form onSubmit={submit} className="fields" key={mode}>
            {(register || mode === 'accept') && (
              <Field label="Full name" name="name" autoComplete="name" />
            )}
            {register && (
              <div className="fieldrow">
                <Field name="workspace" label="Studio name" />
                <Select name="currency" options={currencies} label="Currency" />
              </div>
            )}
            <Field
              name="email"
              label="Email address"
              type="email"
              autoComplete="email"
              maxLength={254}
              readOnly={waiting}
              placeholder="you@studio.com"
            />
            <Password current={login} />
            {login && session.mail && (
              <button type="button" className="textlink" onClick={() => change('reset')}>
                Forgot password?
              </button>
            )}
            {info && <p role="status">{info}</p>}
            {waiting && (
              <>
                <Field
                  label="Confirmation code"
                  name="code"
                  autoComplete="one-time-code"
                  maxLength={64}
                />
                <button
                  type="button"
                  className="textlink"
                  onClick={() => {
                    stage(false)
                    hint('')
                  }}
                >
                  Change email or request another code
                </button>
              </>
            )}
            {failure && (
              <p role="alert" className="error">
                {failure}
              </p>
            )}
            <button className="button" disabled={busy}>
              {busy
                ? 'One moment...'
                : confirm && !waiting
                  ? 'Send confirmation code'
                  : actions[mode]}
            </button>
            {session.google && login && (
              <button
                type="button"
                disabled={busy}
                className="button secondary"
                onClick={() => start('google', {})}
              >
                Continue with Google
              </button>
            )}
            {session.demoAllowed && login && (
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => start('demo', {})}
              >
                Explore demo workspace
              </button>
            )}
          </form>
          <p className="switch">
            {login ? 'Starting a studio? ' : 'Already registered? '}
            <button
              className="textlink"
              disabled={busy}
              onClick={() => change(login ? 'register' : 'login')}
            >
              {login ? 'Create workspace' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </main>
  )
}
