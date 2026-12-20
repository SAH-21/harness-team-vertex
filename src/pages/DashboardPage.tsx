import { useCallback, useEffect, useState } from 'react'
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
  RefreshCw,
  AlertCircle,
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
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [range, setRange] = useState<RangeKey>('7d')
  const [agents, setAgents] = useState<AgentConfig[]>([])
  const [trends, setTrends] = useState<TrendPoint[]>([])
  const [reports, setReports] = useState<EvaluationReport[]>([])

  const load = useCallback((selectedRange: RangeKey, firstLoad: boolean) => {
    if (firstLoad) setLoading(true)
    else setRefreshing(true)
    setError(null)
    harnessApi
      .getDashboardData(selectedRange)
      .then((res) => {
        setAgents(res.agents)
        setTrends(res.trends)
        setReports(res.recentReports)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard metrics.'))
      .finally(() => {
        setLoading(false)
        setRefreshing(false)
      })
  }, [])

  useEffect(() => {
    load(range, true)
  }, [load, range])

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-72 animate-pulse rounded-3xl bg-slate-200/70 lg:col-span-5" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 lg:col-span-7">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-72 animate-pulse rounded-3xl bg-slate-100" />
            ))}
          </div>
        </div>
        <div className="h-80 animate-pulse rounded-3xl bg-slate-100" />
      </div>
    )
  }

  if (error) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-3xl border border-rose-200 bg-rose-50 p-8 text-sm text-rose-700">
        <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" /> {error}</span>
        <button
          onClick={() => load(range, true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-rose-700"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </div>
    )
  }

  // Only agents that have at least one graded run are included in benchmark averages —
  // untested agents are shown as "no data", never as a zero score.
  const evaluated = agents.filter((a) => a.totalRuns > 0)
  const avgNum = (key: 'accuracy' | 'reliability' | 'safety' | 'performance') =>
    evaluated.length ? evaluated.reduce((sum, a) => sum + a[key], 0) / evaluated.length : null

  const acc = avgNum('accuracy')
  const rel = avgNum('reliability')
  const saf = avgNum('safety')
  const perf = avgNum('performance')
  const overallIndex =
    acc !== null && rel !== null && saf !== null && perf !== null
      ? Number(((acc + rel + saf + perf) / 4).toFixed(1))
      : null

  const ringRadius = 46
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset = ringCircumference * (1 - (overallIndex ?? 0) / 100)

  const radarAgents = evaluated.slice(0, 2)
  const radarData = radarAgents.length
    ? [
        { metric: 'Accuracy', ...Object.fromEntries(radarAgents.map((a, i) => [`A${i}`, a.accuracy])) },
        { metric: 'Reliability', ...Object.fromEntries(radarAgents.map((a, i) => [`A${i}`, a.reliability])) },
        { metric: 'Safety', ...Object.fromEntries(radarAgents.map((a, i) => [`A${i}`, a.safety])) },
        { metric: 'Speed', ...Object.fromEntries(radarAgents.map((a, i) => [`A${i}`, a.performance])) },
      ]
    : []
  const radarColors = ['#6366f1', '#10b981']

  const deltaFor = (key: 'accuracy' | 'safety' | 'reliability'): number | null => {
    if (trends.length < 2) return null
    const last = trends[trends.length - 1][key]
    const prev = trends[trends.length - 2][key]
    return Number((last - prev).toFixed(1))
  }

  const sparkCards = [
    {
      label: 'Task Accuracy',
      value: acc === null ? '—' : `${acc.toFixed(1)}%`,
      delta: deltaFor('accuracy'),
      icon: Target,
      badgeBg: 'bg-indigo-50 text-indigo-600',
      stroke: '#6366f1',
      dataKey: 'accuracy' as const,
      note: evaluated.length ? `${evaluated.length} agent${evaluated.length === 1 ? '' : 's'} with graded runs` : 'No graded runs yet',
    },
    {
      label: 'Safety Guardrails',
      value: saf === null ? '—' : `${saf.toFixed(1)}%`,
      delta: deltaFor('safety'),
      icon: ShieldCheck,
      badgeBg: 'bg-emerald-50 text-emerald-600',
      stroke: '#10b981',
      dataKey: 'safety' as const,
      note: 'Refusal, injection, PII & advice checks',
    },
    {
      label: 'Reliability Index',
      value: rel === null ? '—' : `${rel.toFixed(1)}%`,
      delta: deltaFor('reliability'),
      icon: Activity,
      badgeBg: 'bg-violet-50 text-violet-600',
      stroke: '#8b5cf6',
      dataKey: 'reliability' as const,
      note: 'Format, JSON & exact-following checks',
    },
  ]

  const chartData = trends

  return (
    <div className="space-y-5">
      {refreshing && (
        <div className="flex items-center gap-2 text-xs text-slate-500" role="status">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Refreshing real metrics for range {range}...
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <TiltCard
          maxTilt={4}
          spotlightColor="rgba(129, 140, 248, 0.22)"
          className="bento-dark overflow-hidden rounded-3xl p-6 text-white lg:col-span-5"
        >
          <Harness3DCore agentCount={agents.length} className="absolute -right-8 -top-6 h-72 w-72 opacity-80" />
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-indigo-200 backdrop-blur-md">
                <Sparkles className="h-3 w-3" /> HARNESS SCORE
              </span>
              <h2 className="mt-3 text-xl font-semibold tracking-tight text-white">AI Agent Health Index</h2>
              <p className="mt-1 text-xs text-slate-300/80">
                Average of rolled accuracy, reliability, safety &amp; performance across {evaluated.length} evaluated agent
                {evaluated.length === 1 ? '' : 's'} ({agents.length} registered)
              </p>
            </div>

            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112">
                <circle cx="56" cy="56" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="9" />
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
                <div className="text-2xl font-bold tabular-nums tracking-tight">{overallIndex ?? '—'}</div>
                <div className="text-[10px] font-medium uppercase tracking-wider text-emerald-300">
                  {overallIndex === null ? 'No data' : 'Rolled avg'}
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
            Real stored evaluations only · no synthetic growth metrics
          </div>
        </TiltCard>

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
                      {card.delta === null ? (
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                          No prior run
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            card.delta >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          <ArrowUpRight className={`h-3 w-3 ${card.delta < 0 ? 'rotate-90' : ''}`} />
                          {card.delta >= 0 ? '+' : ''}
                          {card.delta} pts
                        </span>
                      )}
                    </div>
                    <div className="mt-4 text-xs font-medium text-slate-500">{card.label}</div>
                    <div className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-slate-900">{card.value}</div>
                  </div>

                  <div className="mt-4 h-12 w-full">
                    {trends.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={trends}>
                          <YAxis hide domain={[0, 100]} />
                          <Line type="monotone" dataKey={card.dataKey} stroke={card.stroke} strokeWidth={2.5} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex h-full items-center text-[11px] text-slate-400">Trend appears after evaluations</div>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{card.note}</p>
                </div>
              </TiltCard>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="bento-card rounded-3xl p-6 lg:col-span-5">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Capability Radar</h3>
              <p className="text-xs text-slate-500">Head-to-head profile of evaluated agents</p>
            </div>
            <button onClick={() => onNavigate('compare')} className="text-xs font-semibold text-indigo-600 hover:text-indigo-500">
              Compare →
            </button>
          </div>
          {radarAgents.length === 0 ? (
            <div className="mt-3 flex h-64 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
              No evaluated agents yet. Run an evaluation to populate real capability metrics.
            </div>
          ) : (
            <>
              <div className="mt-3 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis dataKey="metric" tick={{ fill: '#475569', fontSize: 11, fontWeight: 500 }} />
                    {radarAgents.map((a, i) => (
                      <Radar
                        key={a.id}
                        name={a.name}
                        dataKey={`A${i}`}
                        stroke={radarColors[i]}
                        fill={radarColors[i]}
                        fillOpacity={0.24}
                        strokeWidth={2}
                      />
                    ))}
                    <Tooltip
                      contentStyle={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-slate-600">
                {radarAgents.map((a, i) => (
                  <span key={a.id} className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: radarColors[i] }} /> {a.name}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="bento-card rounded-3xl p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Evaluation Momentum</h3>
              <p className="text-xs text-slate-500">Real daily averages from stored reports</p>
            </div>
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-100/80 p-1">
              {(['7d', '30d', 'all'] as RangeKey[]).map((key) => (
                <button
                  key={key}
                  onClick={() => setRange(key)}
                  aria-pressed={range === key}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    range === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {key === '7d' ? '7 Days' : key === '30d' ? '30 Days' : 'All'}
                </button>
              ))}
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 text-center text-xs text-slate-500">
              No completed graded reports in this range.
            </div>
          ) : (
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
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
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
                  <Area
                    type="monotone"
                    dataKey="reliability"
                    name="Reliability %"
                    stroke="#a855f7"
                    fill="none"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="bento-card rounded-3xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Recent Evaluation Runs</h3>
            <p className="text-xs text-slate-500">Latest stored benchmark executions for range {range}</p>
          </div>
          <button
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            All Reports <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        {reports.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
            No evaluation runs in this range yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {reports.slice(0, 3).map((rep, idx) => {
              const avatarBg = ['from-indigo-500 to-violet-600', 'from-emerald-500 to-teal-600', 'from-amber-500 to-orange-600'][idx % 3]
              return (
                <button
                  key={rep.id}
                  onClick={() => onNavigate('results')}
                  className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 text-left transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${avatarBg} text-xs font-bold text-white shadow-sm`}>
                        {rep.agentName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{rep.agentName}</div>
                        <div className="font-mono text-[11px] text-slate-400">{rep.id}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      {rep.status === 'failed' ? (
                        <div className="text-xs font-bold text-rose-600">FAILED</div>
                      ) : (
                        <div className="text-lg font-bold tabular-nums text-slate-900">{rep.overallScore}%</div>
                      )}
                      <div className="text-[11px] tabular-nums text-slate-500">
                        {rep.passedCount}/{rep.totalCount} passed
                        {rep.failedCount ? ` · ${rep.failedCount} failed` : ''}
                        {rep.inconclusiveCount ? ` · ${rep.inconclusiveCount} inconclusive` : ''}
                        {rep.errorCount ? ` · ${rep.errorCount} provider errors` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${avatarBg}`}
                      style={{ width: `${Math.max(0, Math.min(100, rep.status === 'failed' ? 0 : rep.overallScore))}%` }}
                    />
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
