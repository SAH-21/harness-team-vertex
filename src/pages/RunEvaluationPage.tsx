import { useEffect, useState } from 'react'
import { Play, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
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
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<EvaluationReport | null>(null)

  useEffect(() => {
    Promise.all([harnessApi.getAgents(), harnessApi.getTestCategories()])
      .then(([ags, cats]) => {
        setAgents(ags)
        setCategories(cats)
        if (ags.length > 0) setSelectedAgentId(ags[0].id)
      })
      .finally(() => setLoading(false))
  }, [])

  const toggleCategory = (id: string) => {
    setSelectedCats((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    )
  }

  const handleStart = async () => {
    if (!selectedAgentId || selectedCats.length === 0) {
      setError('Please select an agent and at least one test category.')
      return
    }
    setError(null)
    setResult(null)
    setRunning(true)

    try {
      const report = await harnessApi.runEvaluation({
        agentId: selectedAgentId,
        categoryIds: selectedCats,
      })
      setResult(report)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed.')
    } finally {
      setRunning(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-zinc-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-zinc-900" />
        Loading evaluation setup...
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="bento-card rounded-3xl p-6 space-y-6">
        <div>
          <label className="block text-[13px] font-semibold text-zinc-950">1. Target Agent</label>
          <select
            value={selectedAgentId}
            onChange={(e) => setSelectedAgentId(e.target.value)}
            disabled={running}
            className="mt-2 w-full rounded-md border border-black/[0.12] bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none disabled:opacity-60"
          >
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} — {a.model}
              </option>
            ))}
          </select>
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
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <button
          onClick={handleStart}
          disabled={running}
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
        <div className="bento-card rounded-3xl p-5 flex items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-zinc-900" />
          <p className="text-sm text-zinc-600">
            Running real evaluation via <span className="font-medium text-zinc-900">OpenRouter</span> — sending test prompts and grading live responses…
          </p>
        </div>
      )}

      {result && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-900">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <h3 className="text-sm font-semibold">Evaluation Completed ({result.id})</h3>
            </div>
            <span className="font-mono text-xl font-bold tabular-nums text-emerald-700">
              {result.overallScore}%
            </span>
          </div>
          <p className="mt-1 text-xs text-emerald-800 tabular-nums">
            {result.agentName} passed {result.passedCount} of {result.totalCount} automated checks
            {result.failedCount !== undefined ? ` (${result.failedCount} failed` : ''}
            {result.inconclusiveCount !== undefined ? `, ${result.inconclusiveCount} inconclusive` : ''}
            {result.errorCount !== undefined ? `, ${result.errorCount} provider/infra errors` : ''}
            {result.failedCount !== undefined ? ')' : ''}.
          </p>
          {result.graderVersion && (
            <p className="mt-0.5 font-mono text-[10px] text-emerald-700/80">
              deterministic grader v{result.graderVersion} · score based on {result.gradedCount ?? result.totalCount} graded checks
            </p>
          )}
          <div className="mt-3.5 flex gap-2.5">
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
          </div>
        </div>
      )}
    </div>
  )
}
