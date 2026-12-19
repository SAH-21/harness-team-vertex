import { useEffect, useState } from 'react'
import { Play, Loader2, CheckCircle2, AlertCircle, Circle, Globe } from 'lucide-react'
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
  const [useOlostep, setUseOlostep] = useState(true)
  const [sourceUrl, setSourceUrl] = useState('https://www.olostep.com/')
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [activeStepIdx, setActiveStepIdx] = useState(-1)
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
    setActiveStepIdx(0)

    try {
      for (let i = 0; i < selectedCats.length; i++) {
        setActiveStepIdx(i)
        await new Promise((r) => setTimeout(r, 450))
      }
      setActiveStepIdx(selectedCats.length)
      const report = await harnessApi.runEvaluation({
        agentId: selectedAgentId,
        categoryIds: selectedCats,
        useOlostep,
        sourceUrl: useOlostep && sourceUrl.trim() ? sourceUrl.trim() : undefined,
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

  const chosenCategories = categories.filter((c) => selectedCats.includes(c.id))
  const progressPct =
    chosenCategories.length > 0 && activeStepIdx >= 0
      ? Math.min(100, Math.round((activeStepIdx / chosenCategories.length) * 100))
      : 0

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

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Globe className="h-4 w-4" />
              </div>
              <div>
                <span className="block text-[13px] font-semibold text-zinc-950">
                  3. Live Grounding via Olostep
                </span>
                <span className="block text-xs text-zinc-600">
                  Fact-check this run against a live webpage with negation & excerpt matching
                </span>
              </div>
            </div>
            <input
              type="checkbox"
              checked={useOlostep}
              disabled={running}
              onChange={(e) => setUseOlostep(e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
          </label>
          {useOlostep && (
            <input
              type="text"
              value={sourceUrl}
              disabled={running}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://docs.example.com/..."
              className="w-full rounded-md border border-emerald-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-emerald-600 focus:outline-none disabled:opacity-60"
            />
          )}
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

      {/* Live Evaluation Progress Stepper */}
      {(running || result) && (
        <div className="bento-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Live Pipeline Progress
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums text-zinc-900">
              {progressPct}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full rounded-full bg-zinc-900 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="space-y-2.5">
            {chosenCategories.map((cat, idx) => {
              const done = idx < activeStepIdx || !!result
              const active = idx === activeStepIdx && running
              return (
                <div
                  key={cat.id}
                  className="flex items-center justify-between rounded-lg border border-black/[0.06] bg-zinc-50/70 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : active ? (
                      <Loader2 className="h-4 w-4 animate-spin text-zinc-900" />
                    ) : (
                      <Circle className="h-4 w-4 text-zinc-300" />
                    )}
                    <span className="text-[13px] font-medium text-zinc-900">{cat.name}</span>
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {done ? 'Completed' : active ? 'Running...' : 'Queued'}
                  </span>
                </div>
              )
            })}
          </div>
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
            {result.agentName} passed {result.passedCount} of {result.totalCount} automated checks.
          </p>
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
