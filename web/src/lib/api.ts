import type { Session } from '../../../shared/contracts'

let csrf = ''
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export async function api<T = unknown>(path: string, data?: object, verb?: string): Promise<T> {
  const method = verb || (data ? 'POST' : 'GET')
  if (__PLAYGROUND__) {
    const { playground } = await import('./playground')
    return (await playground(path, method, data || {})) as T
  }
  const res = await fetch('/api/' + path, {
    method,
    headers: { ...(data ? { 'content-type': 'application/json', 'x-csrf-token': csrf } : {}) },
    credentials: 'same-origin',
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(25000),
  })
  const body = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && csrf && path !== 'auth/password')
      window.dispatchEvent(new Event('expired'))
    throw new ApiError(res.status, body?.error || 'The server could not complete the request.')
  }
  if (body?.csrf !== undefined) csrf = body.csrf
  return body as T
}
export async function session() {
  const state = await api<Session>('auth/session')
  if (!state.google) return state
  const { createClient } = await import('@supabase/supabase-js')
  const supabase = createClient(state.google.url, state.google.key, {
    auth: {
      flowType: 'pkce',
      storage: sessionStorage,
      detectSessionInUrl: false,
      autoRefreshToken: false,
    },
  })
  const code = new URLSearchParams(location.search).get('code')
  if (code) {
    history.replaceState({}, '', location.pathname)
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (error || !data.session) throw new Error('Google sign-in expired. Sign in again.')
    try {
      return await api<Session>('auth/google', { token: data.session.access_token })
    } finally {
      await supabase.auth.signOut({ scope: 'local' })
    }
  }
  return state
}
export async function google(provider: NonNullable<Session['google']>) {
  const { createClient } = await import('@supabase/supabase-js')
  const client = createClient(provider.url, provider.key, {
    auth: {
      flowType: 'pkce',
      storage: sessionStorage,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin + '/' },
  })
  if (error) throw error
}
export const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Please try again.'
