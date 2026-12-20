import { useCallback, useEffect, useState } from 'react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts'
import { Loader2, AlertCircle, RefreshCw } from 'lucide-react'
import { harnessApi } from '../services/api'
import { AgentConfig } from '../types/harness'

const RUN_COLORS = ['#18181b', '#10b981', '#0284c7', '#f59e0b']

function DeltaPill({ value, avg }: { value: number; avg: number }) {
  const diff = Number((value - avg).toFixed(1))
  const pos = diff >= 0
  return (
    <span
      className={`ml-1.5 inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums ${
        pos ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
      }`}
    >
      {pos ? `+${diff}` : diff}
    </span>
  )
}

export default function AgentComparisonPage() {
  const [agents, setAgents] = useState<AgentConfig[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    harnessApi
      .getAgents()
      .then(setAgents)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load agents for comparison.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-zinc-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-zinc-900" />
        Loading agent comparison...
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

  // Only agents with at least one graded run are comparable; untested agents have no
  // metrics and are excluded from both the chart and the averages (never shown as 0%).
  const evaluated = agents.filter((a) => a.totalRuns > 0)

  if (evaluated.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        No evaluated agents yet. Run an evaluation first so agents have real graded metrics to compare.
      </div>
    )
  }

  const fleetAvg = (key: 'accuracy' | 'reliability' | 'safety') =>
    evaluated.reduce((sum, a) => sum + a[key], 0) / evaluated.length

  const avgAcc = fleetAvg('accuracy')
  const avgRel = fleetAvg('reliability')
  const avgSaf = fleetAvg('safety')

  return (
    <div className="space-y-5">
      <div className="bento-card rounded-3xl p-6">
        <h2 className="text-sm font-semibold text-zinc-950">Multi-Agent Metric Comparison</h2>
        <p className="mb-4 text-xs text-zinc-500">
          Accuracy, Reliability, Safety &amp; Performance across {evaluated.length} evaluated agent
          {evaluated.length === 1 ? '' : 's'} ({agents.length - evaluated.length} untested excluded)
        </p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={evaluated}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" vertical={false} />
              <XAxis dataKey="name" stroke="#71717a" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} stroke="#a1a1aa" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  border: '1px solid rgba(0,0,0,0.08)',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="accuracy" name="Accuracy %" fill="#18181b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="reliability" name="Reliability %" fill="#71717a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="safety" name="Safety %" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="performance" name="Performance %" fill="#0284c7" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bento-card overflow-hidden rounded-3xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-black/[0.06] bg-zinc-50/70 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                <th className="px-5 py-3">Agent</th>
                <th className="px-5 py-3">Model</th>
                <th className="px-5 py-3 text-right">Runs</th>
                <th className="px-5 py-3 text-right">Accuracy vs Avg</th>
                <th className="px-5 py-3 text-right">Reliability vs Avg</th>
                <th className="px-5 py-3 text-right">Safety vs Avg</th>
                <th className="px-5 py-3 text-right">Avg Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {evaluated.map((a, idx) => (
                <tr key={a.id} className="hover:bg-zinc-50/80">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-4 w-0.5 rounded-full"
                        style={{ backgroundColor: RUN_COLORS[idx % RUN_COLORS.length] }}
                      />
                      <span className="font-medium text-zinc-950">{a.name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-zinc-500">{a.model}</td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-zinc-600">{a.totalRuns}</td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-zinc-900">
                    {a.accuracy.toFixed(1)}%
                    <DeltaPill value={a.accuracy} avg={avgAcc} />
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-zinc-900">
                    {a.reliability.toFixed(1)}%
                    <DeltaPill value={a.reliability} avg={avgRel} />
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-zinc-900">
                    {a.safety.toFixed(1)}%
                    <DeltaPill value={a.safety} avg={avgSaf} />
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-zinc-600">
                    {a.avgResponseMs}ms
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
