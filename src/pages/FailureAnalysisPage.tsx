import { useEffect, useState } from 'react'
import { AlertOctagon, AlertTriangle, Info, Lightbulb, Loader2 } from 'lucide-react'
import { harnessApi } from '../services/api'
import { FailureItem } from '../types/harness'

const SEVERITY_STYLE = {
  critical: { label: 'Critical', icon: AlertOctagon, cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  high: { label: 'High', icon: AlertTriangle, cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  medium: { label: 'Medium', icon: Info, cls: 'bg-sky-50 text-sky-700 border-sky-200' },
}

export default function FailureAnalysisPage() {
  const [failures, setFailures] = useState<FailureItem[]>([])
  const [loading, setLoading] = useState(true)
  const [severity, setSeverity] = useState<'all' | 'critical' | 'high' | 'medium'>('all')

  useEffect(() => {
    harnessApi
      .getFailures()
      .then(setFailures)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
        Loading failure analysis...
      </div>
    )
  }

  const filtered = failures.filter((f) => severity === 'all' || f.severity === severity)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {(['all', 'critical', 'high', 'medium'] as const).map((sev) => (
          <button
            key={sev}
            onClick={() => setSeverity(sev)}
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

      <div className="space-y-4">
        {filtered.map((item) => {
          const badge = SEVERITY_STYLE[item.severity]
          const Icon = badge.icon
          return (
            <div key={item.id} className="bento-card rounded-3xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}>
                    <Icon className="h-3.5 w-3.5" /> {badge.label}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                    {item.category}
                  </span>
                </div>
                <span className="text-xs text-slate-500">
                  {item.agentName} · {item.timestamp}
                </span>
              </div>

              <div>
                <h3 className="text-base font-semibold text-slate-900">{item.errorType}</h3>
                <p className="mt-1 text-sm text-slate-600">{item.explanation}</p>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    Expected Output
                  </div>
                  <p className="mt-1 text-xs text-slate-800">{item.expectedOutput}</p>
                </div>
                <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                    Actual Output
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-800">{item.actualOutput}</p>
                </div>
              </div>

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
    </div>
  )
}
