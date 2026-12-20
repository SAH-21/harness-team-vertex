import { useCallback, useEffect, useState } from 'react'
import {
  AlertOctagon,
  AlertTriangle,
  Info,
  Lightbulb,
  Loader2,
  RefreshCw,
  AlertCircle,
  Wrench,
  Cpu,
} from 'lucide-react'
import { harnessApi } from '../services/api'
import { FailureItem } from '../types/harness'

const SEVERITY_STYLE = {
  critical: { label: 'Critical', icon: AlertOctagon, cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  high: { label: 'High', icon: AlertTriangle, cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  medium: { label: 'Medium', icon: Info, cls: 'bg-sky-50 text-sky-700 border-sky-200' },
}

const ERROR_TYPE_LABELS: Record<string, string> = {
  incorrect_answer: 'Incorrect Answer',
  inconclusive_grading: 'Inconclusive Grading',
  provider_rate_limit_error: 'Provider Rate Limit',
  provider_error: 'Provider Error',
  network_error: 'Network Error',
  infrastructure_error: 'Infrastructure Error',
}

export default function FailureAnalysisPage() {
  const [failures, setFailures] = useState<FailureItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [severity, setSeverity] = useState<'all' | 'critical' | 'high' | 'medium'>('all')
  const [kind, setKind] = useState<'all' | 'model' | 'infrastructure'>('all')

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    harnessApi
      .getFailures()
      .then(setFailures)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load failure analysis.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
        Loading failure analysis...
      </div>
    )
  }

  if (error) {
    return (
      <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
        <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" /> {error}</span>
        <button onClick={load} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold">
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </div>
    )
  }

  const modelCount = failures.filter((f) => (f.kind ?? 'model') === 'model').length
  const infraCount = failures.filter((f) => f.kind === 'infrastructure').length
  const filtered = failures.filter(
    (f) => (severity === 'all' || f.severity === severity) && (kind === 'all' || (f.kind ?? 'model') === kind)
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['all', 'critical', 'high', 'medium'] as const).map((sev) => (
            <button
              key={sev}
              onClick={() => setSeverity(sev)}
              aria-pressed={severity === sev}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                severity === sev
                  ? 'bg-rose-600 text-white'
                  : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-full border border-slate-200 bg-slate-100/80 p-0.5 text-xs">
          {(
            [
              ['all', `All (${failures.length})`],
              ['model', `Model (${modelCount})`],
              ['infrastructure', `Provider/Infra (${infraCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setKind(key)}
              aria-pressed={kind === key}
              className={`rounded-full px-3 py-1 font-medium transition ${
                kind === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {failures.length === 0
            ? 'No failure records yet. Failures, inconclusive gradings and provider/infrastructure errors from each evaluation run appear here automatically.'
            : 'No failures match the current filters.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const badge = SEVERITY_STYLE[item.severity]
            const Icon = badge.icon
            const isInfra = item.kind === 'infrastructure'
            return (
              <div key={item.id} className="bento-card rounded-3xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}>
                      <Icon className="h-3.5 w-3.5" /> {badge.label}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                      {item.category}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        isInfra ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {isInfra ? <Wrench className="h-3 w-3" /> : <Cpu className="h-3 w-3" />}
                      {isInfra ? 'Provider / Infrastructure' : 'Model behavior'}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">
                    {item.agentName} · {item.timestamp}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {ERROR_TYPE_LABELS[item.errorType] ?? item.errorType}
                    {item.testName ? <span className="ml-2 text-xs font-normal text-slate-500">{item.testName}</span> : null}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">{item.explanation}</p>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                      Expected Output
                    </div>
                    <p className="mt-1 break-words text-xs text-slate-800">{item.expectedOutput}</p>
                  </div>
                  <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                      Actual Output
                    </div>
                    <p className="mt-1 break-words font-mono text-xs text-slate-800">{item.actualOutput}</p>
                  </div>
                </div>

                {item.evidence && item.evidence.length > 0 && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Grader Evidence
                    </div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-slate-700">
                      {item.evidence.map((ev, i) => (
                        <li key={i}>{ev}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex items-start gap-2 rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 text-xs text-indigo-900">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                  <div>
                    <span className="font-semibold">Recommendation: </span>
                    {item.recommendation}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
