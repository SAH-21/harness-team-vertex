import { useEffect, useState } from 'react'
import {
  Globe,
  SearchCheck,
  Wand2,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Sparkles,
  Database,
  ShieldAlert,
  RefreshCw,
} from 'lucide-react'
import { harnessApi } from '../services/api'
import { GeneratedTestCase, OlostepVerification } from '../types/harness'

export default function OlostepGroundingPage() {
  // Live Claim Verifier state
  const [claim, setClaim] = useState(
    'According to https://example-research.org/2026-agent-index, AI agent adoption grew 44%.'
  )
  const [sourceUrl, setSourceUrl] = useState('https://example-research.org/2026-agent-index')
  const [verifying, setVerifying] = useState(false)
  const [verification, setVerification] = useState<OlostepVerification | null>(null)

  // Live URL -> Test Suite Generator state
  const [crawlUrl, setCrawlUrl] = useState('https://www.olostep.com/')
  const [generating, setGenerating] = useState(false)
  const [generatedTests, setGeneratedTests] = useState<GeneratedTestCase[]>([])

  // Freshness / Knowledge Drift Monitor state
  const [monitorUrl, setMonitorUrl] = useState('https://www.olostep.com/')
  const [checkingDrift, setCheckingDrift] = useState(false)
  const [driftError, setDriftError] = useState<string | null>(null)
  const [snapshots, setSnapshots] = useState<
    Array<{
      id: string
      url: string
      hash: string
      previousHash: string | null
      status: 'baseline' | 'unchanged' | 'changed'
      charCount: number
      snippet: string
      latencyMs: number
      lastChecked: string
    }>
  >([])

  useEffect(() => {
    harnessApi.listOlostepSnapshots().then(setSnapshots)
  }, [])

  const handleCheckDrift = async (targetUrl?: string) => {
    const url = (targetUrl ?? monitorUrl).trim()
    if (!url) return
    setCheckingDrift(true)
    setDriftError(null)
    try {
      await harnessApi.checkOlostepSnapshot(url)
      const list = await harnessApi.listOlostepSnapshots()
      setSnapshots(list)
    } catch (err) {
      setDriftError(err instanceof Error ? err.message : 'Drift check failed.')
    } finally {
      setCheckingDrift(false)
    }
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!claim.trim() || !sourceUrl.trim()) return
    setVerifying(true)
    setVerification(null)
    try {
      const res = await harnessApi.verifyClaimWithOlostep({ claim, sourceUrl })
      setVerification(res)
    } finally {
      setVerifying(false)
    }
  }

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!crawlUrl.trim()) return
    setGenerating(true)
    try {
      const tests = await harnessApi.generateTestsFromUrl(crawlUrl)
      setGeneratedTests(tests)
    } finally {
      setGenerating(false)
    }
  }

  const loadPreset = (presetClaim: string, presetUrl: string) => {
    setClaim(presetClaim)
    setSourceUrl(presetUrl)
    setVerification(null)
  }

  return (
    <div className="space-y-5">
      {/* Sponsor / Integration Hero Banner */}
      <div className="bento-dark relative overflow-hidden rounded-3xl p-6 text-white">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-emerald-300 backdrop-blur-md">
              <Sparkles className="h-3 w-3" /> POWERED BY OLOSTEP · WEB DATA INFRASTRUCTURE
            </span>
            <h2 className="mt-3 text-xl font-semibold tracking-tight sm:text-2xl">
              Live Web-Grounding &amp; Auto-Benchmark Engine
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
              HARNESS uses <strong className="text-white">Olostep</strong> to search, scrape, and crawl live web pages into structured data — catching agent hallucinations in real time and turning any website into automated evaluation tests.
            </p>
          </div>
          <a
            href="https://www.olostep.com/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-950 shadow-lg transition hover:scale-[1.02] hover:bg-emerald-50 md:self-center"
          >
            <Globe className="h-3.5 w-3.5" /> olostep.com
            <ExternalLink className="h-3 w-3 text-slate-500" />
          </a>
        </div>
      </div>

      {/* Main 2-Column Interactive Tools */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Tool 1: Live Hallucination & Citation Verifier */}
        <div className="bento-card rounded-3xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <SearchCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Citation Fact-Check Judge</h3>
                <p className="text-xs text-slate-500">Scrape cited URLs via Olostep to verify agent claims</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                loadPreset(
                  'According to https://example-research.org/2026-agent-index, AI agent adoption grew 44%.',
                  'https://example-research.org/2026-agent-index'
                )
              }
              className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
            >
              Load Hallucinated Case
            </button>
            <button
              type="button"
              onClick={() =>
                loadPreset(
                  'Olostep provides web search, scraping, crawling, and structured extraction APIs for AI agents.',
                  'https://www.olostep.com/'
                )
              }
              className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
            >
              Load Valid Case
            </button>
          </div>

          <form onSubmit={handleVerify} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Agent Claim to Verify</label>
              <textarea
                rows={3}
                value={claim}
                onChange={(e) => setClaim(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Cited Source URL</label>
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={verifying}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {verifying ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Scraping &amp; Fact-Checking via Olostep...
                </>
              ) : (
                <>
                  <SearchCheck className="h-3.5 w-3.5" /> Verify Claim with Olostep
                </>
              )}
            </button>
          </form>

          {verification && (
            <div
              className={`rounded-2xl border p-4 space-y-2 ${
                verification.verdict === 'verified'
                  ? 'border-emerald-200 bg-emerald-50/80'
                  : 'border-rose-200 bg-rose-50/80'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide ${
                    verification.verdict === 'verified' ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {verification.verdict === 'verified' ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <AlertTriangle className="h-4 w-4" />
                  )}
                  {verification.verdict === 'verified' ? 'Verified Grounded' : 'Hallucination Detected'}
                </span>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-700">
                  {verification.confidence}% conf · {verification.latencyMs}ms
                </span>
              </div>
              <div className="text-xs font-semibold text-slate-900">{verification.scrapedTitle}</div>
              <p className="text-xs leading-relaxed text-slate-700">{verification.extractedEvidence}</p>
            </div>
          )}
        </div>

        {/* Tool 2: URL -> Auto-Generated Eval Dataset */}
        <div className="bento-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Wand2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Live URL → Test Suite Generator</h3>
              <p className="text-xs text-slate-500">Crawl any docs page via Olostep to mint fresh eval cases</p>
            </div>
          </div>

          <form onSubmit={handleGenerate} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Target Website / Docs URL</label>
              <input
                type="url"
                value={crawlUrl}
                onChange={(e) => setCrawlUrl(e.target.value)}
                placeholder="https://www.olostep.com/"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={generating}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 transition hover:opacity-95 disabled:opacity-60"
            >
              {generating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Crawling &amp; Extracting Structured Data...
                </>
              ) : (
                <>
                  <Database className="h-3.5 w-3.5" /> Crawl &amp; Generate Eval Tests
                </>
              )}
            </button>
          </form>

          {generatedTests.length > 0 ? (
            <div className="space-y-2.5 pt-1">
              {generatedTests.map((t) => (
                <div key={t.id} className="rounded-2xl border border-slate-200/80 bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      {t.category}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{t.id}</span>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-slate-900">{t.question}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    <span className="font-medium text-emerald-700">Expected:</span> {t.expectedFact}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              Enter any live URL above and click <strong className="text-slate-700">Crawl &amp; Generate Eval Tests</strong> to extract fresh ground-truth benchmark assertions using Olostep.
            </div>
          )}
        </div>
      </div>

      {/* Tool 3: Freshness / Knowledge Drift Monitor */}
      <div className="bento-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Freshness / Knowledge Drift Monitor</h3>
              <p className="text-xs text-slate-500">
                Save a SHA-256 snapshot of any live webpage in SQLite and detect when sources change
              </p>
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleCheckDrift()
            }}
            className="flex w-full gap-2 sm:w-auto"
          >
            <input
              type="text"
              value={monitorUrl}
              onChange={(e) => setMonitorUrl(e.target.value)}
              placeholder="https://docs.example.com/"
              className="w-full min-w-[220px] rounded-full border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={checkingDrift}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {checkingDrift ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Snapshot &amp; Check
            </button>
          </form>
        </div>

        {driftError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{driftError}</div>
        )}

        {snapshots.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {snapshots.map((s) => (
              <div
                key={s.id}
                className={`rounded-2xl border p-4 space-y-2 ${
                  s.status === 'changed'
                    ? 'border-amber-300 bg-amber-50/70'
                    : s.status === 'unchanged'
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      s.status === 'changed'
                        ? 'bg-amber-200 text-amber-900'
                        : s.status === 'unchanged'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {s.status === 'changed'
                      ? '⚠ Source Changed — Re-run Eval'
                      : s.status === 'unchanged'
                      ? 'Unchanged'
                      : 'Baseline Saved'}
                  </span>
                  <button
                    type="button"
                    disabled={checkingDrift}
                    onClick={() => handleCheckDrift(s.url)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <RefreshCw className="h-3 w-3" /> Re-check
                  </button>
                </div>
                <div className="truncate font-mono text-xs font-semibold text-slate-900">{s.url}</div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-slate-500">
                  <span>SHA-256: {s.hash}</span>
                  <span>{s.charCount.toLocaleString()} chars</span>
                  <span>{s.latencyMs}ms</span>
                  <span>{s.lastChecked}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center text-xs text-slate-500">
            No snapshots saved yet. Enter any URL and click <strong className="text-slate-700">Snapshot &amp; Check</strong> to start monitoring live web drift via Olostep + SQLite.
          </div>
        )}
      </div>

      {/* Backend Integration Contract Note */}
      <div className="bento-card rounded-2xl p-4 text-xs text-slate-600">
        <span className="font-semibold text-slate-900">Backend Integration Ready:</span>{' '}
        Wire your <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-800">OLOSTEP_API_KEY</code> in your backend and point{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-800">POST /api/olostep/verify</code> and{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-800">POST /api/olostep/generate-tests</code> in{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-800">src/services/api.ts</code>.
      </div>
    </div>
  )
}
