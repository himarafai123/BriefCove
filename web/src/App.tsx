import { lazy, Suspense, useEffect, useState, useRef, useCallback, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as Menu from '@radix-ui/react-dropdown-menu'
import {
  LayoutDashboard,
  FolderKanban,
  ListChecks,
  Users,
  ReceiptText,
  PanelsTopLeft,
  Bell,
  Search,
  Settings2,
  ChevronDown,
  ChevronsUpDown,
  Menu as MenuIcon,
  X,
  PanelLeft,
  CircleHelp,
  LogOut,
  CheckCircle2,
  Compass,
  Contact,
  Sun,
  Moon,
  KeyRound,
  UserRound,
  Building2,
} from 'lucide-react'
import { session, api, message } from './lib/api'
import { Space, go, type Context, type Modal } from './lib/workspace'
import type { Session, Snapshot } from '../../shared/contracts'
import { Brand, Avatar } from './components/Elements'

import { Login } from './features/Login'
import { Overview } from './features/Overview'
import { Projects } from './features/Projects'
import { ProjectDetail } from './features/ProjectDetail'
import { Tasks } from './features/Tasks'
import { Clients } from './features/Clients'
import { Reviews } from './features/Reviews'
import { Team } from './features/Team'
import { Billing } from './features/Billing'
const Panels = lazy(() => import('./components/Panels').then((m) => ({ default: m.Panels })))
const links = [
  ['overview', 'Overview', LayoutDashboard],
  ['projects', 'Projects', FolderKanban],
  ['tasks', 'Tasks', ListChecks],
  ['clients', 'Clients', Contact],
  ['reviews', 'Approvals', PanelsTopLeft],
  ['invoices', 'Invoices', ReceiptText],
  ['team', 'Team', Users],
] as const

function Screen({ error }: { error?: unknown }) {
  return (
    <div className="loading">
      <Brand />
      {error ? (
        <>
          <p role="alert">{message(error)}</p>
          <button className="button" onClick={() => location.reload()}>
            Retry
          </button>
        </>
      ) : (
        <span className="loader" />
      )}
    </div>
  )
}
export function App() {
  const cache = useQueryClient()
  const info = useQuery({
    queryKey: ['session'],
    queryFn: session,
    staleTime: Infinity,
    retry: false,
  })
  function update(s: Session) {
    cache.removeQueries({ queryKey: ['workspace'] })
    cache.setQueryData(['session'], s)
  }
  useEffect(() => {
    const expired = () => {
      cache.clear()
      location.replace('/')
    }
    window.addEventListener('expired', expired)
    return () => window.removeEventListener('expired', expired)
  }, [cache])
  if (info.isError) return <Screen error={info.error} />
  if (!info.data) return <Screen />
  if (!info.data.userId || location.hash.startsWith('#join/'))
    return <Login session={info.data} done={update} />
  return <Workspace userId={info.data.userId} />
}
function Workspace({ userId }: { userId: string }) {
  const qc = useQueryClient()
  const data = useQuery({
    queryKey: ['workspace', userId],
    queryFn: () => api<Snapshot>('workspace'),
    retry: false,
    refetchOnWindowFocus: true,
  })
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ['workspace'] }), [qc])
  const [route, nav] = useState(location.hash.slice(1) || 'overview')
  const [modal, panel] = useState<Modal | null>(null)
  const [toast, show] = useState('')
  const [compact, collapse] = useState(false),
    [drawer, slide] = useState(false)
  const [dark, theme] = useState(localStorage.getItem('briefcove-theme') === 'dark')
  const timer = useRef(0)
  const flash = (text: string) => {
    window.clearTimeout(timer.current)
    show(text)
    timer.current = window.setTimeout(() => show(''), 3600)
  }
  const open: Context['open'] = (kind, id, parent, stage) => {
    slide(false)
    panel({ kind, id, parent, stage })
  }
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('briefcove-theme', dark ? 'dark' : 'light')
  }, [dark])
  useEffect(() => {
    if (__PLAYGROUND__) return
    let cancelled = false,
      stop = () => {}
    import('socket.io-client').then(({ io }) => {
      if (cancelled) return
      const socket = io({ transports: ['websocket'] })
      socket.on('refresh', () => refresh())
      socket.on('disconnect', (reason) => {
        if (reason === 'io server disconnect') refresh()
      })
      stop = () => {
        socket.close()
      }
    })
    return () => {
      cancelled = true
      stop()
    }
  }, [refresh])
  useEffect(() => {
    function hash() {
      nav(location.hash.slice(1) || 'overview')
      slide(false)
      panel(null)
      window.scrollTo(0, 0)
    }
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        open('search')
      }
      if (e.key === 'Escape') slide(false)
    }
    window.addEventListener('hashchange', hash)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('hashchange', hash)
      window.removeEventListener('keydown', key)
    }
  }, [])
  if (!data.data) return <Screen error={data.error} />
  const d = data.data,
    { me, tasks, reviews, workspace, events } = d
  const admin = me.role === 'Admin',
    client = me.role === 'Client'
  const save: Context['save'] = async (path, body, method) => {
    try {
      const result = await api<{ id: string; url?: string }>(path, body, method)
      await refresh()
      return result
    } catch (e) {
      await refresh()
      throw e
    }
  }
  const logout = async () => {
    try {
      if (!__PLAYGROUND__) await api('auth/logout', {})
      qc.clear()
      location.replace('/')
    } catch (e) {
      flash(message(e))
    }
  }
  const fmt = (v: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: workspace.currency,
      maximumFractionDigits: 2,
      minimumFractionDigits: v % 100 ? 2 : 0,
    }).format(v / 100)
  const available = links.filter(
    ([path]) =>
      !(client && ['tasks', 'clients', 'team'].includes(path)) &&
      !(!client && !admin && path === 'invoices'),
  )
  const [key, projectId] = route.split('/')
  const [current, title] = available.find(([path]) => path === key) || available[0]
  const project = d.projects.find((p) => p.id === projectId)
  const pages: Record<string, ReactNode> = {
    overview: <Overview />,
    projects: project ? <ProjectDetail p={project} /> : <Projects />,
    clients: <Clients />,
    reviews: <Reviews />,
    invoices: <Billing />,
    team: <Team />,
    tasks: <Tasks />,
  }
  const unread = admin && events[0] && localStorage.getItem('read-' + me.id) !== events[0].id
  const pending = reviews.filter((r) => r.status === 'Pending').length
  const mine = tasks.filter((t) => t.assigneeId === me.id && t.status !== 'Done').length
  function menu() {
    return (
      <Menu.Portal>
        <Menu.Content align="end" className="dropdown" sideOffset={8}>
          <div className="menutitle">
            <strong>{me.name}</strong>
            <small>{workspace.demo ? 'Sample workspace' : me.email}</small>
          </div>
          <Menu.Item onSelect={() => open('profile')}>
            <UserRound /> Edit profile
          </Menu.Item>
          {admin && (
            <Menu.Item onSelect={() => open('workspace')}>
              <Building2 /> Workspace settings
            </Menu.Item>
          )}
          {!me.external && !workspace.demo && (
            <Menu.Item onSelect={() => open('password')}>
              <KeyRound /> Change password
            </Menu.Item>
          )}
          {__PLAYGROUND__ && (
            <>
              <Menu.Separator />
              <small>Preview as</small>
              {['Admin', 'Member', 'Client'].map((role) => (
                <Menu.Item
                  key={role}
                  onSelect={async () => {
                    await save('preview/role', { role })
                    go('overview')
                  }}
                >
                  {role}
                  {role === me.role && <CheckCircle2 />}
                </Menu.Item>
              ))}
            </>
          )}
          <Menu.Separator />
          <Menu.Item onSelect={logout}>
            <LogOut /> {__PLAYGROUND__ ? 'Reset preview' : 'Sign out'}
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    )
  }
  const context = { ...d, save, flash, fmt, open, logout }
  return (
    <Space.Provider value={context}>
      <a
        href="#maincontent"
        className="skip"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('maincontent')?.focus()
        }}
      >
        Skip to content
      </a>
      <div className={'shell ' + (compact ? 'slim ' : '') + (drawer ? 'expanded' : '')}>
        {drawer && (
          <button className="scrim" aria-label="Close menu" onClick={() => slide(false)} />
        )}
        <aside>
          <div className="asidehead">
            <a href="#overview" aria-label="BriefCove overview" onClick={() => slide(false)}>
              <Brand />
            </a>
            <button
              className="icon mobile"
              onClick={() => slide(false)}
              aria-label="Close navigation"
            >
              <X />
            </button>
          </div>
          <Menu.Root>
            <Menu.Trigger className="studio" aria-label="Workspace menu">
              <span>
                <Compass size={20} />
              </span>
              <strong>{workspace.name}</strong>
              <ChevronsUpDown size={16} />
            </Menu.Trigger>
            {menu()}
          </Menu.Root>
          <nav aria-label="Main">
            <small>Workspace</small>
            {available.map(([path, label, Icon]) => {
              const count = path === 'reviews' ? pending : path === 'tasks' ? mine : 0
              return (
                <a
                  key={path}
                  href={'#' + path}
                  onClick={() => slide(false)}
                  title={label}
                  aria-label={label}
                  aria-current={current === path ? 'page' : undefined}
                >
                  <Icon />
                  <span>{label}</span>
                  {count > 0 && <b>{count}</b>}
                </a>
              )
            })}
          </nav>
          <div className="asidefoot">
            <button title="Help and shortcuts" onClick={() => open('help')}>
              <CircleHelp />
              <span>Help & shortcuts</span>
            </button>
            <Menu.Root>
              <Menu.Trigger aria-label="Settings" title="Settings">
                <Settings2 />
                <span>Settings</span>
              </Menu.Trigger>
              {menu()}
            </Menu.Root>
          </div>
          <div className="sidewaves" aria-hidden="true">
            <svg viewBox="0 0 250 100" preserveAspectRatio="none">
              {Array.from({ length: 15 }, (_, i) => (
                <path
                  key={i}
                  d={
                    'M-5 ' +
                    (42 + i * 5) +
                    ' Q56 ' +
                    (-5 + i * 9) +
                    ' 139 ' +
                    (38 + i * 4) +
                    ' T269 ' +
                    (6 + i * 6)
                  }
                  fill="none"
                  stroke="currentColor"
                />
              ))}
            </svg>
          </div>
        </aside>
        <div className="stage">
          <header>
            <div className="inline">
              <button
                className="icon mobile"
                aria-label="Open navigation"
                onClick={() => slide(true)}
              >
                <MenuIcon />
              </button>
              <button
                className="icon collapse"
                aria-label="Toggle sidebar"
                onClick={() => collapse(!compact)}
              >
                <PanelLeft size={19} />
              </button>
              <span className="separator" />
              <h2>{title}</h2>
            </div>
            <div className="utilities">
              <button className="globalfind" aria-label="Search" onClick={() => open('search')}>
                <Search size={17} />
                <span>Search workspace</span>
                <kbd>{navigator.platform.includes('Mac') ? 'Cmd K' : 'Ctrl K'}</kbd>
              </button>
              <button
                aria-label={dark ? 'Light mode' : 'Dark mode'}
                className="icon theme"
                onClick={() => theme(!dark)}
              >
                {dark ? <Sun /> : <Moon />}
              </button>
              <button
                aria-label="Notifications"
                className="icon bell"
                onClick={() => {
                  if (events[0]) localStorage.setItem('read-' + me.id, events[0].id)
                  if (admin) open('activity')
                  else go('reviews')
                }}
              >
                <Bell />
                {(unread || (!admin && pending > 0)) && <i />}
              </button>
              <span className="separator" />
              <Menu.Root>
                <Menu.Trigger className="profile" aria-label="Profile menu">
                  <Avatar name={me.name} />
                  <span>
                    <strong>{me.name}</strong>
                    <small>{admin ? 'Administrator' : me.role}</small>
                  </span>
                  <ChevronDown size={15} />
                </Menu.Trigger>
                {menu()}
              </Menu.Root>
            </div>
          </header>
          <main tabIndex={-1} id="maincontent" key={route} className="canvas">
            {data.isError && (
              <p className="error">
                Updates paused. <button onClick={() => refresh()}>Retry</button>
              </p>
            )}
            {pages[current]}
          </main>
        </div>
      </div>
      {modal && (
        <Suspense fallback={null}>
          <Panels key={JSON.stringify(modal)} modal={modal} close={() => panel(null)} />
        </Suspense>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </Space.Provider>
  )
}
