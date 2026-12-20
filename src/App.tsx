import { useCallback, useEffect, useState } from 'react'
import {
  LayoutDashboard,
  Settings2,
  PlayCircle,
  ClipboardCheck,
  Bug,
  GitCompare,
  FileBarChart2,
  Globe,
  Hexagon,
  Zap,
  Menu,
  X,
  Lock,
  LogOut,
  Loader2,
  KeyRound,
} from 'lucide-react'
import { AuthStatus, PageId } from './types/harness'
import { BASE_URL, harnessApi, onUnauthorized } from './services/api'
import ErrorBoundary from './components/ErrorBoundary'
import DashboardPage from './pages/DashboardPage'
import AgentConfigPage from './pages/AgentConfigPage'
import RunEvaluationPage from './pages/RunEvaluationPage'
import TestResultsPage from './pages/TestResultsPage'
import FailureAnalysisPage from './pages/FailureAnalysisPage'
import AgentComparisonPage from './pages/AgentComparisonPage'
import ReportsHistoryPage from './pages/ReportsHistoryPage'
import OlostepGroundingPage from './pages/OlostepGroundingPage'
import LandingPage from './pages/LandingPage'

const NAV_ITEMS: { id: PageId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'agents', label: 'Agents', icon: Settings2 },
  { id: 'run', label: 'Evaluate', icon: PlayCircle },
  { id: 'results', label: 'Traces', icon: ClipboardCheck },
  { id: 'grounding', label: 'Olostep', icon: Globe },
  { id: 'failures', label: 'Failures', icon: Bug },
  { id: 'compare', label: 'Compare', icon: GitCompare },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
]

const PAGE_IDS: PageId[] = NAV_ITEMS.map((n) => n.id)

function parseHash(): { landing: boolean; page: PageId } {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  if (!raw || raw === 'home' || raw === 'landing') return { landing: true, page: 'dashboard' }
  if ((PAGE_IDS as string[]).includes(raw)) return { landing: false, page: raw as PageId }
  return { landing: true, page: 'dashboard' }
}

function AuthGate({
  onAuthenticated,
  environment,
}: {
  onAuthenticated: () => void
  environment?: string
}) {
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!key.trim() || busy) return
    setBusy(true)
    setError(null)
    try {
      await harnessApi.login(key.trim())
      setKey('')
      onAuthenticated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md items-center">
      <form onSubmit={submit} className="bento-card w-full space-y-4 rounded-3xl p-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Studio Access Required</h2>
            <p className="text-xs text-slate-500">
              Enter the server access key. It is exchanged for a secure HttpOnly session cookie and is
              never stored in frontend JavaScript bundles.
            </p>
          </div>
        </div>
        <div>
          <label htmlFor="harness-access-key" className="block text-xs font-semibold text-slate-700">
            Access Key (HARNESS_API_KEY)
          </label>
          <div className="relative mt-1">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="harness-access-key"
              type="password"
              autoComplete="current-password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              placeholder="Enter access key"
            />
          </div>
        </div>
        {error && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
        <button
          type="submit"
          disabled={busy || !key.trim()}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
          Unlock Studio
        </button>
        <p className="text-[11px] text-slate-400">
          Environment: {environment || 'unknown'} · Keys can also be supplied via the{' '}
          <code className="font-mono">X-API-Key</code> header for API clients.
        </p>
      </form>
    </div>
  )
}

export default function App() {
  const [route, setRoute] = useState(parseHash)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [backendLive, setBackendLive] = useState<boolean | null>(null)
  const [auth, setAuth] = useState<AuthStatus | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)

  const refreshAuth = useCallback(() => {
    setAuthError(null)
    harnessApi
      .getAuthStatus()
      .then((status) => setAuth(status))
      .catch((err) => setAuthError(err instanceof Error ? err.message : 'Unable to check authentication'))
      .finally(() => setAuthLoading(false))
  }, [])

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash())
      setMobileMenuOpen(false)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    refreshAuth()
    onUnauthorized(() => {
      setAuth((prev) => ({
        authenticated: false,
        mode: null,
        authRequired: prev?.authRequired ?? true,
        environment: prev?.environment,
        csrfToken: null,
      }))
    })
    return () => onUnauthorized(null)
  }, [refreshAuth])

  useEffect(() => {
    let active = true
    const check = () => {
      fetch(`${BASE_URL}/api/health`)
        .then((r) => {
          if (active) setBackendLive(r.ok)
        })
        .catch(() => {
          if (active) setBackendLive(false)
        })
    }
    check()
    const id = setInterval(check, 15000)
    return () => {
      active = false
      clearInterval(id)
    }
  }, [])

  const navigate = useCallback((page: PageId | 'home') => {
    const target = page === 'home' ? '#/' : `#/${page}`
    if (window.location.hash === target) {
      setRoute(parseHash())
    } else {
      window.location.hash = target
    }
    setMobileMenuOpen(false)
  }, [])

  const activePage = route.page

  if (route.landing) {
    return (
      <ErrorBoundary key="landing">
        <LandingPage
          onNavigate={(page) => navigate(page)}
          onEnterStudio={() => {
            /* navigation sets the route hash */
          }}
        />
      </ErrorBoundary>
    )
  }

  const authRequired = auth?.authRequired ?? false
  const needsGate = authRequired && !auth?.authenticated

  const renderPage = () => {
    switch (activePage) {
      case 'agents':
        return <AgentConfigPage />
      case 'run':
        return <RunEvaluationPage onNavigate={navigate} />
      case 'results':
        return <TestResultsPage />
      case 'failures':
        return <FailureAnalysisPage />
      case 'compare':
        return <AgentComparisonPage />
      case 'reports':
        return <ReportsHistoryPage onNavigate={navigate} />
      case 'grounding':
        return <OlostepGroundingPage />
      default:
        return <DashboardPage onNavigate={navigate} />
    }
  }

  return (
    <div className="min-h-screen">
      {/* Floating Glass Top Navigation Bar */}
      <header className="sticky top-0 z-30 px-4 pt-4 pb-2 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-4 rounded-2xl border border-white/80 bg-white/75 px-4 py-2.5 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.12)] backdrop-blur-xl">
          <button
            onClick={() => navigate('home')}
            title="Back to 3D Landing Home"
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/30">
              <Hexagon className="h-4.5 w-4.5" />
            </div>
            <div className="leading-none">
              <div className="text-[15px] font-bold tracking-tight text-slate-900">HARNESS</div>
              <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-600">
                Team Vertex
              </div>
            </div>
          </button>

          <nav aria-label="Primary" className="hidden items-center gap-1 rounded-full border border-slate-200/70 bg-slate-100/75 p-1 xl:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = activePage === item.id
              return (
                <a
                  key={item.id}
                  href={`#/${item.id}`}
                  onClick={(e) => {
                    e.preventDefault()
                    navigate(item.id)
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all ${
                    active
                      ? 'bg-slate-900 text-white shadow-md shadow-slate-900/20'
                      : 'text-slate-600 hover:bg-white/80 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </a>
              )
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold sm:inline-flex ${
                backendLive
                  ? 'border-emerald-200/80 bg-emerald-50/90 text-emerald-700'
                  : 'border-rose-200/80 bg-rose-50/90 text-rose-700'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${backendLive ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
              {backendLive === null ? 'Checking backend' : backendLive ? 'Backend Live' : 'Backend Offline'}
            </span>
            {authRequired && auth?.authenticated && auth.mode === 'session' && (
              <button
                onClick={async () => {
                  await harnessApi.logout().catch(() => undefined)
                  setAuth((prev) => (prev ? { ...prev, authenticated: false, mode: null, csrfToken: null } : prev))
                  navigate('home')
                }}
                title="Sign out"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" /> Lock
              </button>
            )}
            <button
              onClick={() => navigate('run')}
              className="hidden items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:scale-[1.02] hover:shadow-lg hover:shadow-indigo-500/35 sm:inline-flex"
            >
              <Zap className="h-3.5 w-3.5" />
              Run Suite
            </button>
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 xl:hidden"
              aria-label="Toggle navigation"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="mx-auto mt-2 max-w-[1380px] rounded-2xl border border-white/80 bg-white/95 p-2 shadow-xl backdrop-blur-xl xl:hidden">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const active = activePage === item.id
                return (
                  <a
                    key={item.id}
                    href={`#/${item.id}`}
                    onClick={(e) => {
                      e.preventDefault()
                      navigate(item.id)
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                      active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </a>
                )
              })}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1380px] px-4 pt-4 pb-12 sm:px-6 lg:px-8">
        {authLoading ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" /> Checking session...
          </div>
        ) : authError && !auth ? (
          <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
            <p className="font-semibold">Unable to reach the backend auth service.</p>
            <p className="mt-1 text-xs">{authError}</p>
            <button
              onClick={() => {
                setAuthLoading(true)
                refreshAuth()
              }}
              className="mt-3 rounded-full bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white"
            >
              Retry
            </button>
          </div>
        ) : needsGate ? (
          <AuthGate
            environment={auth?.environment}
            onAuthenticated={() => {
              setAuthLoading(true)
              refreshAuth()
            }}
          />
        ) : (
          <ErrorBoundary key={activePage}>{renderPage()}</ErrorBoundary>
        )}
      </main>
    </div>
  )
}
