import { useEffect, useState } from 'react'
import { Download, Loader2, FileText } from 'lucide-react'
import { harnessApi } from '../services/api'
import { EvaluationReport } from '../types/harness'

export default function ReportsHistoryPage() {
  const [reports, setReports] = useState<EvaluationReport[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    harnessApi
      .getReports()
      .then(setReports)
      .finally(() => setLoading(false))
  }, [])

  const downloadJson = (report: EvaluationReport) => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${report.id}-${report.agentName.toLowerCase().replace(/\s+/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
        Loading evaluation history...
      </div>
    )
  }

  return (
    <div className="bento-card overflow-hidden rounded-3xl">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3 font-medium">Report ID</th>
              <th className="px-5 py-3 font-medium">Agent</th>
              <th className="px-5 py-3 font-medium">Categories</th>
              <th className="px-5 py-3 font-medium">Overall Score</th>
              <th className="px-5 py-3 font-medium">Passed</th>
              <th className="px-5 py-3 font-medium">Date</th>
              <th className="px-5 py-3 text-right font-medium">Export</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {reports.map((rep) => (
              <tr key={rep.id} className="hover:bg-slate-50">
                <td className="px-5 py-3.5 font-mono text-xs text-indigo-600">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5" /> {rep.id}
                  </span>
                </td>
                <td className="px-5 py-3.5 font-medium text-slate-900">{rep.agentName}</td>
                <td className="px-5 py-3.5 text-xs text-slate-600">{rep.categories.join(', ')}</td>
                <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900">
                  {rep.overallScore}%
                </td>
                <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                  {rep.passedCount}/{rep.totalCount}
                  {rep.inconclusiveCount ? (
                    <div className="text-[10px] text-amber-600">{rep.inconclusiveCount} inconclusive</div>
                  ) : null}
                  {rep.errorCount ? (
                    <div className="text-[10px] text-slate-400">{rep.errorCount} provider/infra errors</div>
                  ) : null}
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
  )
}
