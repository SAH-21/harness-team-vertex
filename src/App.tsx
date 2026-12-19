import { useEffect, useState } from 'react'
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
} from 'lucide-react'
import { PageId } from './types/harness'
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

export default function App() {
  const [showLanding, setShowLanding] = useState(true)
  const [activePage, setActivePage] = useState<PageId>('dashboard')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [backendLive, setBackendLive] = useState(false)

  useEffect(() => {
    let active = true
    const baseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '')
    const check = () => {
      fetch(`${baseUrl}/api/health`)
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

  if (showLanding) {
    return (
      <LandingPage
        onNavigate={setActivePage}
        onEnterStudio={() => setShowLanding(false)}
      />
    )
  }

  const renderPage = () => {
    switch (activePage) {
      case 'agents':
        return <AgentConfigPage />
      case 'run':
        return <RunEvaluationPage onNavigate={setActivePage} />
      case 'results':
        return <TestResultsPage />
      case 'failures':
        return <FailureAnalysisPage />
      case 'compare':
        return <AgentComparisonPage />
      case 'reports':
        return <ReportsHistoryPage />
      case 'grounding':
        return <OlostepGroundingPage />
      default:
        return <DashboardPage onNavigate={setActivePage} />
    }
  }

  return (
    <div className="min-h-screen">
      {/* Floating Glass Top Navigation Bar */}
      <header className="sticky top-0 z-30 px-4 pt-4 pb-2 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-4 rounded-2xl border border-white/80 bg-white/75 px-4 py-2.5 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.12)] backdrop-blur-xl">
          {/* Brand */}
          <button
            onClick={() => setShowLanding(true)}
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

          {/* Center Floating Pill Nav (Desktop) */}
          <nav className="hidden items-center gap-1 rounded-full border border-slate-200/70 bg-slate-100/75 p-1 xl:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = activePage === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => setActivePage(item.id)}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all ${
                    active
                      ? 'bg-slate-900 text-white shadow-md shadow-slate-900/20'
                      : 'text-slate-600 hover:bg-white/80 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              )
            })}
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2.5">
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold sm:inline-flex ${
                backendLive
                  ? 'border-emerald-200/80 bg-emerald-50/90 text-emerald-700'
                  : 'border-rose-200/80 bg-rose-50/90 text-rose-700'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${backendLive ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
              {backendLive ? 'Backend Live' : 'Backend Offline'}
            </span>
            <button
              onClick={() => setActivePage('run')}
              className="hidden items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:scale-[1.02] hover:shadow-lg hover:shadow-indigo-500/35 sm:inline-flex"
            >
              <Zap className="h-3.5 w-3.5" />
              Run Suite
            </button>
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 xl:hidden"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Tablet / Mobile Dropdown Nav */}
        {mobileMenuOpen && (
          <div className="mx-auto mt-2 max-w-[1380px] rounded-2xl border border-white/80 bg-white/95 p-2 shadow-xl backdrop-blur-xl xl:hidden">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const active = activePage === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActivePage(item.id)
                      setMobileMenuOpen(false)
                    }}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1380px] px-4 pt-4 pb-12 sm:px-6 lg:px-8">
        {renderPage()}
      </main>
    </div>
  )
}
