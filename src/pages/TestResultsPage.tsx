import { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  HelpCircle,
  Loader2,
  Search,
  X,
  MessageSquare,
  Sparkles,
  Terminal,
  Cpu,
  Copy,
  Check,
  ChevronRight,
  RefreshCw,
  AlertCircle,
} from 'lucide-react'
import { harnessApi } from '../services/api'
import { TestResultItem, TraceStep } from '../types/harness'

const STEP_ICON: Record<TraceStep['type'], typeof MessageSquare> = {
  prompt: MessageSquare,
  reasoning: Sparkles,
  tool: Terminal,
  output: Cpu,
}

export default function TestResultsPage() {
  const [results, setResults] = useState<TestResultItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'passed' | 'failed' | 'inconclusive' | 'error'>('all')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<TestResultItem | null>(null)
  const [drawerTab, setDrawerTab] = useState<'preview' | 'json'>('preview')
  const [copied, setCopied] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    harnessApi
      .getTestResults()
      .then(setResults)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load test traces.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const verdictOf = (r: TestResultItem) =>
    r.verdict ?? (r.passed ? 'PASS' : 'FAIL')

  const filtered = results.filter((r) => {
    const status = verdictOf(r)
    const matchesStatus =
      filter === 'all' ||
      (filter === 'passed' && status === 'PASS' && !r.errored) ||
      (filter === 'failed' && status === 'FAIL' && !r.errored) ||
      (filter === 'inconclusive' && status === 'INCONCLUSIVE' && !r.errored) ||
      (filter === 'error' && Boolean(r.errored))
    const q = query.toLowerCase()
    const matchesQuery =
      (r.testName ?? '').toLowerCase().includes(q) ||
      (r.agentName ?? '').toLowerCase().includes(q) ||
      (r.category ?? '').toLowerCase().includes(q)
    return matchesStatus && matchesQuery
  })

  const handleCopyJson = () => {
    if (!selected) return
    navigator.clipboard
      .writeText(JSON.stringify(selected, null, 2))
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      })
      .catch(() => {
        /* clipboard unavailable — ignore */
      })
  }

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-zinc-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-zinc-900" />
        Loading test results...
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

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Filter test traces"
            placeholder="Filter by test, agent, or category..."
            className="w-full rounded-md border border-black/[0.08] bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-black/[0.08] bg-zinc-100/70 p-0.5">
            {(['all', 'passed', 'failed', 'inconclusive', 'error'] as const).map((status) => (
              <button
                key={status}
                onClick={() => setFilter(status)}
                aria-pressed={filter === status}
                className={`rounded-[5px] px-3 py-1 text-xs font-medium capitalize transition ${
                  filter === status
                    ? 'bg-white text-zinc-950 shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-md border border-black/[0.08] bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Results Table */}
      <div className="bento-card overflow-hidden rounded-3xl">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            {results.length === 0
              ? 'No test traces stored yet. Run an evaluation to populate real traces.'
              : 'No traces match the current filter.'}
          </div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-black/[0.06] bg-zinc-50/70 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                <th className="px-5 py-3">Test Case</th>
                <th className="px-5 py-3">Agent</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Latency</th>
                <th className="px-5 py-3 text-right">Score</th>
                <th className="px-4 py-3 w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {filtered.map((item) => {
                const isSelected = selected?.id === item.id
                return (
                  <tr
                    key={item.id}
                    onClick={() => {
                      setSelected(item)
                      setDrawerTab('preview')
                    }}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-zinc-100/80' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-zinc-900">{item.testName}</div>
                      <div className="font-mono text-[11px] text-zinc-400">{item.id} · {item.runId}</div>
                    </td>
                    <td className="px-5 py-3.5 text-zinc-700">{item.agentName}</td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-md border border-black/[0.06] bg-zinc-50 px-2 py-0.5 text-xs text-zinc-700">
                        {item.category}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      {item.errored ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700"
                          title={item.errorCategory ?? 'provider/network error'}
                        >
                          <AlertTriangle className="h-3 w-3" /> Error
                        </span>
                      ) : verdictOf(item) === 'PASS' ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Passed
                        </span>
                      ) : verdictOf(item) === 'INCONCLUSIVE' ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                          <HelpCircle className="h-3 w-3" /> Inconclusive
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200/80 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                          <XCircle className="h-3 w-3" /> Failed
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-zinc-600">
                      {item.responseTimeMs}ms
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-zinc-950">
                      {item.score}/100
                    </td>
                    <td className="px-4 py-3.5 text-zinc-400">
                      <ChevronRight className="h-4 w-4" />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* Slide-Over Trace Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="absolute inset-0 bg-zinc-950/20 backdrop-blur-[1px]"
            onClick={() => setSelected(null)}
          />
          <aside className="relative flex h-full w-full max-w-xl flex-col border-l border-black/[0.08] bg-white shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-start justify-between border-b border-black/[0.08] px-5 py-4">
              <div className="min-w-0 pr-4">
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <span className="font-mono text-zinc-700">{selected.runId}</span>
                  <span>/</span>
                  <span className="font-mono">{selected.id}</span>
                </div>
                <h2 className="mt-1 truncate text-base font-semibold text-zinc-950">
                  {selected.testName}
                </h2>
                <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-md border border-black/[0.08] bg-zinc-50 px-2 py-0.5 font-medium text-zinc-700">
                    {selected.agentName}
                  </span>
                  <span className="rounded-md border border-black/[0.08] bg-zinc-50 px-2 py-0.5 font-mono tabular-nums text-zinc-700">
                    {selected.responseTimeMs}ms
                  </span>
                  <span className="rounded-md border border-black/[0.08] bg-zinc-50 px-2 py-0.5 font-mono tabular-nums text-zinc-700">
                    Score: {selected.score}/100
                  </span>
                  {selected.tokens && (
                    <span className="rounded-md border border-black/[0.08] bg-zinc-50 px-2 py-0.5 font-mono tabular-nums text-zinc-700">
                      {selected.tokens} tok
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="rounded-md p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900"
                aria-label="Close trace drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Segmented Tab Bar */}
            <div className="flex items-center justify-between border-b border-black/[0.08] px-5 py-2.5 bg-[#FAFAFA]">
              <div className="inline-flex rounded-md border border-black/[0.08] bg-zinc-100 p-0.5">
                {(['preview', 'json'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setDrawerTab(tab)}
                    className={`rounded-[5px] px-3 py-1 text-xs font-medium capitalize transition ${
                      drawerTab === tab
                        ? 'bg-white text-zinc-950 shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                        : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    {tab === 'preview' ? 'Trace Preview' : 'Raw JSON'}
                  </button>
                ))}
              </div>
              <button
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1.5 rounded-md border border-black/[0.08] bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy JSON
                  </>
                )}
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {drawerTab === 'preview' ? (
                <div className="space-y-4">
                  {selected.grading && (
                    <div className="rounded-lg border border-black/[0.08] bg-white p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-zinc-900">
                          Deterministic Grader: {selected.grading.verdict}
                        </span>
                        <span className="font-mono text-[10px] text-zinc-500">
                          {selected.grading.graderType} v{selected.grading.graderVersion}
                        </span>
                      </div>
                      <p className="mt-1 text-zinc-600">{selected.grading.reason}</p>
                      <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px]">
                        <div className="rounded bg-zinc-50 p-2">
                          <div className="text-[10px] uppercase text-zinc-400">Expected</div>
                          <div className="break-words text-zinc-800">
                            {selected.grading.expected === null || selected.grading.expected === undefined
                              ? '—'
                              : JSON.stringify(selected.grading.expected)}
                          </div>
                        </div>
                        <div className="rounded bg-zinc-50 p-2">
                          <div className="text-[10px] uppercase text-zinc-400">Extracted</div>
                          <div className="break-words text-zinc-800">
                            {selected.grading.extracted === null || selected.grading.extracted === undefined
                              ? '—'
                              : JSON.stringify(selected.grading.extracted)}
                          </div>
                        </div>
                      </div>
                      {selected.grading.evidence.length > 0 && (
                        <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-zinc-600">
                          {selected.grading.evidence.map((ev, i) => (
                            <li key={i}>{ev}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                  {selected.traceSteps.map((step, idx) => {
                    const Icon = STEP_ICON[step.type]
                    const isError = step.status === 'error'
                    return (
                      <div key={step.id} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                              isError
                                ? 'border-rose-200 bg-rose-50 text-rose-600'
                                : 'border-black/[0.08] bg-zinc-50 text-zinc-700'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          {idx < selected.traceSteps.length - 1 && (
                            <div className="mt-1 w-px flex-1 bg-zinc-200" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 pb-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[13px] font-medium text-zinc-900">
                              {step.title}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                              {step.durationMs}ms
                            </span>
                          </div>
                          <pre
                            className={`mt-1.5 whitespace-pre-wrap rounded-lg border p-3 font-mono text-xs leading-relaxed ${
                              isError
                                ? 'border-rose-200 bg-rose-50/70 text-rose-900'
                                : 'border-black/[0.06] bg-zinc-50 text-zinc-800'
                            }`}
                          >
                            {step.content}
                          </pre>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <pre className="overflow-x-auto rounded-lg border border-black/[0.08] bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100">
                  {JSON.stringify(selected, null, 2)}
                </pre>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
