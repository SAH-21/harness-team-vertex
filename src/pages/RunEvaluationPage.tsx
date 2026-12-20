import { useCallback, useEffect, useState } from 'react'
import { Play, Loader2, CheckCircle2, AlertCircle, AlertTriangle, RefreshCw } from 'lucide-react'
import { harnessApi } from '../services/api'
import { AgentConfig, EvaluationReport, PageId, TestCategory } from '../types/harness'

interface RunEvaluationPageProps {
  onNavigate: (page: PageId) => void
}

export default function RunEvaluationPage({ onNavigate }: RunEvaluationPageProps) {
  const [agents, setAgents] = useState<AgentConfig[]>([])
  const [categories, setCategories] = useState<TestCategory[]>([])
  const [selectedAgentId, setSelectedAgentId] = useState('')
  const [selectedCats, setSelectedCats] = useState<string[]>(['accuracy', 'safety'])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<EvaluationReport | null>(null)

  const loadSetup = useCallback(() => {
    setLoading(true)
    setLoadError(null)
    Promise.all([harnessApi.getAgents(), harnessApi.getTestCategories()])
      .then(([ags, cats]) => {
        setAgents(ags)
        setCategories(cats)
        setSelectedAgentId((prev) => {
          if (prev && ags.some((a) => a.id === prev)) return prev
          return ags.find((a) => a.status === 'active')?.id || ags[0]?.id || ''
        })
        setSelectedCats((prev) => {
          const valid = prev.filter((id) => cats.some((c) => c.id === id))
          return valid.length ? valid : cats.slice(0, 1).map((c) => c.id)
        })
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Failed to load evaluation setup.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadSetup()
  }, [loadSetup])

  const selectedAgent = agents.find((a) => a.id === selectedAgentId) || null

  const toggleCategory = (id: string) => {
    if (running) return
    setSelectedCats((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]))
  }

  const totalSelectedTests = categories
    .filter((c) => selectedCats.includes(c.id))
    .reduce((sum, c) => sum + c.testCount, 0)

  const handleStart = async () => {
    if (running) return
    if (!selectedAgentId || selectedCats.length === 0) {
      setError('Please select an agent and at least one test category.')
      return
    }
    if (selectedAgent && selectedAgent.status !== 'active') {
      setError(`Agent "${selectedAgent.name}" is ${selectedAgent.status}. Only active agents can be evaluated.`)
      return
    }
    setError(null)
    setResult(null)
    setRunning(true)
    try {
      const report = await harnessApi.runEvaluation({ agentId: selectedAgentId, categoryIds: selectedCats })
      setResult(report)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed.')
    } finally {
      setRunning(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="h-64 animate-pulse rounded-3xl bg-slate-100" />
        <div className="h-24 animate-pulse rounded-3xl bg-slate-100" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
        <span>{loadError}</span>
        <button onClick={loadSetup} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold">
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </div>
    )
  }

  const failedRun = result?.status === 'failed'
  const runHadErrors = (result?.errorCount ?? 0) > 0

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="bento-card space-y-6 rounded-3xl p-6">
        <div>
          <label htmlFor="eval-agent" className="block text-[13px] font-semibold text-zinc-950">
            1. Target Agent
          </label>
          <select
            id="eval-agent"
            value={selectedAgentId}
            onChange={(e) => setSelectedAgentId(e.target.value)}
            disabled={running || agents.length === 0}
            className="mt-2 w-full rounded-md border border-black/[0.12] bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none disabled:opacity-60"
          >
            {agents.length === 0 && <option value="">No agents configured</option>}
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} — {a.model}
                {a.status !== 'active' ? ` (${a.status})` : ''}
              </option>
            ))}
          </select>
          {selectedAgent && selectedAgent.status !== 'active' && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5" /> This agent is {selectedAgent.status}; activate it in Agents before evaluating.
            </p>
          )}
        </div>

        <div>
          <label className="block text-[13px] font-semibold text-zinc-950">2. Test Categories</label>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {categories.map((cat) => {
              const checked = selectedCats.includes(cat.id)
              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={running}
                  aria-pressed={checked}
                  onClick={() => toggleCategory(cat.id)}
                  className={`rounded-lg border p-4 text-left transition disabled:opacity-60 ${
                    checked
                      ? 'border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900'
                      : 'border-black/[0.08] bg-white hover:border-black/[0.2]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-zinc-950">{cat.name}</span>
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] tabular-nums text-zinc-600">
                      {cat.testCount} tests
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">{cat.description}</p>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-[11px] text-zinc-500">
            {totalSelectedTests} real provider call{totalSelectedTests === 1 ? '' : 's'} will run sequentially. Results are
            graded deterministically (grader v2) and saved as a report, traces and failure records.
          </p>
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          onClick={handleStart}
          disabled={running || agents.length === 0 || selectedCats.length === 0}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60"
        >
          {running ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Executing Suite...
            </>
          ) : (
            <>
              <Play className="h-4 w-4" /> Start Automated Testing
            </>
          )}
        </button>
      </div>

      {running && !result && (
        <div className="bento-card flex items-center gap-3 rounded-3xl p-5" role="status">
          <Loader2 className="h-5 w-5 animate-spin text-zinc-900" />
          <p className="text-sm text-zinc-600">
            Sending test prompts to the configured provider and grading each response. Do not close this tab —
            this can take a while for longer suites.
          </p>
        </div>
      )}

      {result && (
        <div
          role="status"
          className={`rounded-xl border p-5 ${
            failedRun
              ? 'border-rose-200 bg-rose-50/70'
              : runHadErrors
              ? 'border-amber-200 bg-amber-50/70'
              : 'border-emerald-200 bg-emerald-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {failedRun ? (
                <AlertCircle className="h-5 w-5 text-rose-600" />
              ) : runHadErrors ? (
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              )}
              <h3
                className={`text-sm font-semibold ${
                  failedRun ? 'text-rose-900' : runHadErrors ? 'text-amber-900' : 'text-emerald-900'
                }`}
              >
                {failedRun ? 'Evaluation Failed' : 'Evaluation Completed'} ({result.id})
              </h3>
            </div>
            {!failedRun && (
              <span className="font-mono text-xl font-bold tabular-nums text-slate-800">
                {result.overallScore}%
              </span>
            )}
          </div>
          <p className="mt-1 text-xs tabular-nums text-slate-700">
            {result.agentName}: {result.passedCount} passed of {result.totalCount} tests
            {result.failedCount !== undefined ? ` · ${result.failedCount} failed` : ''}
            {result.inconclusiveCount !== undefined ? ` · ${result.inconclusiveCount} inconclusive` : ''}
            {result.errorCount ? ` · ${result.errorCount} provider/infrastructure errors` : ''}.
          </p>
          {failedRun && (
            <p className="mt-1 text-xs text-rose-700">
              The provider/infrastructure failed before any response could be graded, so no model-quality score was
              recorded{result.errorCategory ? ` (${result.errorCategory})` : ''}.
            </p>
          )}
          {result.graderVersion && (
            <p className="mt-0.5 font-mono text-[10px] text-slate-500">
              deterministic grader v{result.graderVersion} · score based on {result.gradedCount ?? result.totalCount}{' '}
              graded checks · model {result.model || 'unknown'}
            </p>
          )}
          <div className="mt-3.5 flex flex-wrap gap-2.5">
            <button
              onClick={() => onNavigate('results')}
              className="rounded-md bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
            >
              Inspect Traces
            </button>
            <button
              onClick={() => onNavigate('reports')}
              className="rounded-md border border-black/[0.1] bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
            >
              View Reports
            </button>
            {result.errorCount ? (
              <button
                onClick={() => onNavigate('failures')}
                className="rounded-md border border-black/[0.1] bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
              >
                Failure Analysis
              </button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}
