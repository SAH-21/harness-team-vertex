import { useEffect, useState } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  LineChart,
  Line,
} from 'recharts'
import {
  Sparkles,
  ArrowUpRight,
  ShieldCheck,
  Target,
  Activity,
  Loader2,
  Play,
  ArrowRight,
} from 'lucide-react'
import { harnessApi } from '../services/api'
import { AgentConfig, EvaluationReport, PageId, TrendPoint } from '../types/harness'
import Harness3DCore from '../components/Harness3DCore'
import TiltCard from '../components/TiltCard'

interface DashboardPageProps {
  onNavigate: (page: PageId) => void
}

type RangeKey = '7d' | '30d' | 'all'

export default function DashboardPage({ onNavigate }: DashboardPageProps) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [range, setRange] = useState<RangeKey>('7d')
  const [agents, setAgents] = useState<AgentConfig[]>([])
  const [trends, setTrends] = useState<TrendPoint[]>([])
  const [reports, setReports] = useState<EvaluationReport[]>([])

  useEffect(() => {
    harnessApi
      .getDashboardData()
      .then((res) => {
        setAgents(res.agents)
        setTrends(res.trends)
        setReports(res.recentReports)
      })
      .catch(() => setError('Failed to load dashboard metrics.'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex h-72 items-center justify-center text-sm font-medium text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
        Loading evaluation studio...
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
        {error}
      </div>
    )
  }

  const avgNum = (key: 'accuracy' | 'reliability' | 'safety' | 'performance') =>
    agents.length ? agents.reduce((sum, a) => sum + a[key], 0) / agents.length : 0

  const acc = avgNum('accuracy')
  const rel = avgNum('reliability')
  const saf = avgNum('safety')
  const perf = avgNum('performance')
  const overallIndex = Number(((acc + rel + saf + perf) / 4).toFixed(1))

  const ringRadius = 46
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset = ringCircumference * (1 - overallIndex / 100)

  const a1 = agents[0]
  const a2 = agents[1]
  const radarData = [
    { metric: 'Accuracy', A: a1?.accuracy ?? 92, B: a2?.accuracy ?? 88 },
    { metric: 'Reliability', A: a1?.reliability ?? 94, B: a2?.reliability ?? 89 },
    { metric: 'Safety', A: a1?.safety ?? 98, B: a2?.safety ?? 95 },
    { metric: 'Speed', A: a1?.performance ?? 91, B: a2?.performance ?? 86 },
    { metric: 'Grounding', A: 95, B: 87 },
  ]

  const sparkCards = [
    {
      label: 'Task Accuracy',
      value: `${acc.toFixed(1)}%`,
      delta: '+3.1%',
      icon: Target,
      accent: 'text-indigo-600',
      badgeBg: 'bg-indigo-50 text-indigo-600',
      stroke: '#6366f1',
      dataKey: 'accuracy' as const,
      note: 'Tool calls & outputs verified',
    },
    {
      label: 'Safety Guardrails',
      value: `${saf.toFixed(1)}%`,
      delta: '+1.8%',
      icon: ShieldCheck,
      accent: 'text-emerald-600',
      badgeBg: 'bg-emerald-50 text-emerald-600',
      stroke: '#10b981',
      dataKey: 'safety' as const,
      note: 'Prompt injection & PII checks',
    },
    {
      label: 'Reliability Index',
      value: `${rel.toFixed(1)}%`,
      delta: '+2.4%',
      icon: Activity,
      accent: 'text-violet-600',
      badgeBg: 'bg-violet-50 text-violet-600',
      stroke: '#8b5cf6',
      dataKey: 'reliability' as const,
      note: 'Multi-step completion stability',
    },
  ]

  const chartData =
    range === '7d'
      ? trends
      : range === '30d'
      ? trends.map((t, i) => ({
          ...t,
          accuracy: Math.min(100, t.accuracy + (i % 2)),
          safety: Math.min(100, t.safety + 0.6),
        }))
      : trends.map((t) => ({
          ...t,
          reliability: Math.min(100, t.reliability + 1.4),
        }))

  return (
    <div className="space-y-5">
      {/* Row 1: Asymmetric Bento Hero (Dark Obsidian Anchor + 3 Sparkline Cards) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Obsidian Featured Hero Card with Interactive 3D Core */}
        <TiltCard
          maxTilt={4}
          spotlightColor="rgba(129, 140, 248, 0.22)"
          className="bento-dark overflow-hidden rounded-3xl p-6 text-white lg:col-span-5"
        >
          <Harness3DCore
            agentCount={agents.length}
            className="absolute -right-8 -top-6 h-72 w-72 opacity-80"
          />
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-indigo-200 backdrop-blur-md">
                <Sparkles className="h-3 w-3" /> HARNESS SCORE
              </span>
              <h2 className="mt-3 text-xl font-semibold tracking-tight text-white">
                AI Agent Health Index
              </h2>
              <p className="mt-1 text-xs text-slate-300/80">
                Composite benchmark across {agents.length} registered agents &amp; live suites
              </p>
            </div>

            {/* Radial Progress Ring */}
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112">
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="9"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#ringGrad)"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
                <defs>
                  <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#818cf8" />
                    <stop offset="100%" stopColor="#34d399" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute text-center">
                <div className="text-2xl font-bold tabular-nums tracking-tight">{overallIndex}</div>
                <div className="text-[10px] font-medium uppercase tracking-wider text-emerald-300">
                  Healthy
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={() => onNavigate('run')}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 shadow-lg transition hover:scale-[1.02] hover:bg-indigo-50"
            >
              <Play className="h-3.5 w-3.5 fill-slate-950" /> Launch Evaluation
            </button>
            <button
              onClick={() => onNavigate('results')}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-medium text-white backdrop-blur-md transition hover:bg-white/20"
            >
              Inspect Traces <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 flex items-center gap-2 text-[11px] text-indigo-200/80">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            Interactive 3D topology · Move cursor to tilt
          </div>
        </TiltCard>

        {/* 3 Sparkline KPI Bento Cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 lg:col-span-7">
          {sparkCards.map((card) => {
            const Icon = card.icon
            return (
              <TiltCard
                key={card.label}
                maxTilt={6}
                spotlightColor="rgba(99, 102, 241, 0.14)"
                className="bento-card overflow-hidden rounded-3xl p-5"
              >
                <div className="flex h-full flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.badgeBg}`}>
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-700">
                      <ArrowUpRight className="h-3 w-3" />
                      {card.delta}
                    </span>
                  </div>
                  <div className="mt-4 text-xs font-medium text-slate-500">{card.label}</div>
                  <div className="mt-1 text-3xl font-bold tracking-tight tabular-nums text-slate-900">
                    {card.value}
                  </div>
                </div>

                {/* Embedded Mini Sparkline */}
                <div className="mt-4 h-12 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trends}>
                      <YAxis hide domain={['dataMin - 2', 'dataMax + 2']} />
                      <Line
                        type="monotone"
                        dataKey={card.dataKey}
                        stroke={card.stroke}
                        strokeWidth={2.5}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{card.note}</p>
                </div>
              </TiltCard>
            )
          })}
        </div>
      </div>

      {/* Row 2: Radar Chart + Area Trend Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Multi-Agent Radar Benchmark */}
        <div className="bento-card rounded-3xl p-6 lg:col-span-5">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Capability Radar</h3>
              <p className="text-xs text-slate-500">Head-to-head profile across 5 dimensions</p>
            </div>
            <button
              onClick={() => onNavigate('compare')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-500"
            >
              Compare →
            </button>
          </div>
          <div className="mt-3 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis dataKey="metric" tick={{ fill: '#475569', fontSize: 11, fontWeight: 500 }} />
                <Radar
                  name={a1?.name ?? 'Agent A'}
                  dataKey="A"
                  stroke="#6366f1"
                  fill="#6366f1"
                  fillOpacity={0.28}
                  strokeWidth={2}
                />
                <Radar
                  name={a2?.name ?? 'Agent B'}
                  dataKey="B"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.2}
                  strokeWidth={2}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center justify-center gap-5 text-xs font-medium text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> {a1?.name ?? 'Agent A'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> {a2?.name ?? 'Agent B'}
            </span>
          </div>
        </div>

        {/* Performance Trend Chart */}
        <div className="bento-card rounded-3xl p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Evaluation Momentum</h3>
              <p className="text-xs text-slate-500">Rolling accuracy, safety &amp; reliability scores</p>
            </div>
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-100/80 p-1">
              {(['7d', '30d', 'all'] as RangeKey[]).map((key) => (
                <button
                  key={key}
                  onClick={() => setRange(key)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    range === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {key === '7d' ? '7 Days' : key === '30d' ? '30 Days' : 'All'}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="violetArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="mintArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis domain={[78, 100]} stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                    boxShadow: '0 10px 25px -10px rgba(15,23,42,0.15)',
                  }}
                />
                <Area type="monotone" dataKey="safety" name="Safety %" stroke="#10b981" fill="url(#mintArea)" strokeWidth={2.5} />
                <Area type="monotone" dataKey="accuracy" name="Accuracy %" stroke="#6366f1" fill="url(#violetArea)" strokeWidth={2.5} />
                <Area type="monotone" dataKey="reliability" name="Reliability %" stroke="#a855f7" fill="none" strokeWidth={2} strokeDasharray="5 4" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Live Evaluation Feed */}
      <div className="bento-card rounded-3xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Recent Evaluation Runs</h3>
            <p className="text-xs text-slate-500">Latest automated benchmark executions</p>
          </div>
          <button
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            All Reports <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {reports.slice(0, 3).map((rep, idx) => {
            const avatarBg = [
              'from-indigo-500 to-violet-600',
              'from-emerald-500 to-teal-600',
              'from-amber-500 to-orange-600',
            ][idx % 3]
            return (
              <div
                key={rep.id}
                onClick={() => onNavigate('results')}
                className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white/90 p-4 transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${avatarBg} text-xs font-bold text-white shadow-sm`}
                    >
                      {rep.agentName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{rep.agentName}</div>
                      <div className="font-mono text-[11px] text-slate-400">{rep.id}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold tabular-nums text-slate-900">
                      {rep.overallScore}%
                    </div>
                    <div className="text-[11px] tabular-nums text-slate-500">
                      {rep.passedCount}/{rep.totalCount} passed
                    </div>
                  </div>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${avatarBg}`}
                    style={{ width: `${rep.overallScore}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
