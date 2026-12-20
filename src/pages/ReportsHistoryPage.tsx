import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, FileText, RefreshCw, Search, AlertCircle, FileSpreadsheet } from 'lucide-react'
import { harnessApi } from '../services/api'
import { EvaluationReport, PageId } from '../types/harness'

function csvEscape(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export default function ReportsHistoryPage({ onNavigate }: { onNavigate: (page: PageId) => void }) {
  const [reports, setReports] = useState<EvaluationReport[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'failed'>('all')
  const [exportError, setExportError] = useState<string | null>(null)

  const loadReports = useCallback(() => {
    setLoading(true)
    setError(null)
    harnessApi
      .getReports()
      .then(setReports)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load reports.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadReports()
  }, [loadReports])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return reports.filter((rep) => {
      if (statusFilter !== 'all' && rep.status !== statusFilter) return false
      if (!q) return true
      return (
        rep.id.toLowerCase().includes(q) ||
        rep.agentName.toLowerCase().includes(q) ||
        rep.categories.join(' ').toLowerCase().includes(q) ||
        (rep.model || '').toLowerCase().includes(q)
      )
    })
  }, [reports, query, statusFilter])

  const buildExportPayload = (report: EvaluationReport) => ({
    report,
    graderVersion: report.graderVersion ?? 'legacy/unknown',
    testCoverage: {
      total: report.totalCount,
      graded: report.gradedCount ?? report.totalCount,
      passed: report.passedCount,
      failed: report.failedCount ?? null,
      inconclusive: report.inconclusiveCount ?? null,
      errors: report.errorCount ?? null,
    },
    model: report.model ?? null,
    limitations:
      report.limitations ??
      'Deterministic graders cover numeric/factual/JSON/exact/safety checks. Unverifiable free-form answers are INCONCLUSIVE (never passes). Provider/infrastructure errors are excluded from model-quality scores.',
    exportedAt: new Date().toISOString(),
  })

  const downloadJson = (report: EvaluationReport) => {
    setExportError(null)
    try {
      const payload = buildExportPayload(report)
      const text = JSON.stringify(payload, null, 2)
      JSON.parse(text) // validate export is well-formed JSON before downloading
      const agentSlug = report.agentName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      downloadBlob(text, `${report.id}-${agentSlug}.json`, 'application/json')
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to export JSON')
    }
  }

  const downloadCsv = (rows: EvaluationReport[]) => {
    setExportError(null)
    try {
      const header = [
        'id',
        'agentName',
        'model',
        'categories',
        'overallScore',
        'passedCount',
        'failedCount',
        'inconclusiveCount',
        'errorCount',
        'gradedCount',
        'totalCount',
        'avgResponseMs',
        'totalTokens',
        'graderVersion',
        'status',
        'createdAt',
      ]
      const lines = [header.join(',')]
      for (const r of rows) {
        lines.push(
          [
            r.id,
            r.agentName,
            r.model ?? '',
            r.categories.join('; '),
            r.overallScore,
            r.passedCount,
            r.failedCount ?? '',
            r.inconclusiveCount ?? '',
            r.errorCount ?? '',
            r.gradedCount ?? '',
            r.totalCount,
            r.avgResponseMs,
            r.totalTokens ?? '',
            r.graderVersion ?? 'legacy',
            r.status,
            r.createdAt,
          ]
            .map(csvEscape)
            .join(',')
        )
      }
      if (lines.length < 1 || !lines[0].startsWith('id,')) throw new Error('CSV validation failed')
      downloadBlob('\ufeff' + lines.join('\r\n'), `harness-reports-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8')
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to export CSV')
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-100" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by report, agent, model or category..."
            aria-label="Filter reports"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-slate-200 bg-slate-100/80 p-0.5">
            {(['all', 'completed', 'failed'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                aria-pressed={statusFilter === s}
                className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition ${
                  statusFilter === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <button
            onClick={loadReports}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            onClick={() => downloadCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Export CSV ({filtered.length})
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" /> {error}</span>
          <button onClick={loadReports} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 font-semibold">
            <RefreshCw className="h-3 w-3" /> Retry
          </button>
        </div>
      )}
      {exportError && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{exportError}</div>
      )}

      {filtered.length === 0 && !loading ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {reports.length === 0 ? (
            <>
              No evaluation reports yet.{' '}
              <button onClick={() => onNavigate('run')} className="font-semibold text-indigo-600 underline">
                Run an evaluation
              </button>{' '}
              to generate real stored reports.
            </>
          ) : (
            'No reports match the current filter.'
          )}
        </div>
      ) : (
        <div className="bento-card overflow-hidden rounded-3xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3 font-medium">Report ID</th>
                  <th className="px-5 py-3 font-medium">Agent / Model</th>
                  <th className="px-5 py-3 font-medium">Categories</th>
                  <th className="px-5 py-3 font-medium">Overall Score</th>
                  <th className="px-5 py-3 font-medium">Tests</th>
                  <th className="px-5 py-3 font-medium">Grader</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 text-right font-medium">Export</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3.5 font-mono text-xs text-indigo-600">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5" /> {rep.id}
                      </span>
                      {rep.status === 'failed' && (
                        <div className="mt-0.5 text-[10px] font-semibold uppercase text-rose-600">failed run — no score</div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">{rep.agentName}</div>
                      {rep.model && <div className="font-mono text-[10px] text-slate-400">{rep.model}</div>}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{rep.categories.join(', ')}</td>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900">
                      {rep.status === 'failed' ? '—' : `${rep.overallScore}%`}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                      {rep.passedCount}/{rep.totalCount}
                      {rep.failedCount ? <div className="text-[10px] text-rose-600">{rep.failedCount} failed</div> : null}
                      {rep.inconclusiveCount ? (
                        <div className="text-[10px] text-amber-600">{rep.inconclusiveCount} inconclusive</div>
                      ) : null}
                      {rep.errorCount ? (
                        <div className="text-[10px] text-slate-500">{rep.errorCount} provider/infra errors</div>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500">
                      {rep.graderVersion ? `v${rep.graderVersion}` : 'legacy'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">{rep.createdAt}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => downloadJson(rep)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" /> JSON
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
