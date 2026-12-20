import {
  AgentConfig,
  AuthStatus,
  EvaluationReport,
  FailureItem,
  GeneratedTestCase,
  OlostepVerification,
  TestCategory,
  TestResultItem,
  TrendPoint,
} from '../types/harness'

// No fake fallbacks: API failures propagate to the page so it can show an error state.

export const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

// CSRF token for cookie-session auth (kept in memory only, never in localStorage).
let csrfToken: string | null = null
let unauthorizedListener: (() => void) | null = null

export function setCsrfToken(token: string | null) {
  csrfToken = token
}

export function onUnauthorized(listener: (() => void) | null) {
  unauthorizedListener = listener
}

function extractDetail(body: unknown, fallback: string): string {
  if (body && typeof body === 'object' && 'detail' in body) {
    const detail = (body as { detail: unknown }).detail
    if (typeof detail === 'string') return detail
    if (detail) return JSON.stringify(detail).slice(0, 300)
  }
  return fallback
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const method = (options?.method || 'GET').toUpperCase()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string> | undefined),
  }
  if (method !== 'GET' && method !== 'HEAD' && csrfToken) {
    headers['X-CSRF-Token'] = csrfToken
  }
  let res: Response
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...options,
      method,
      headers,
      credentials: 'include',
    })
  } catch {
    throw new ApiError(`Cannot reach HARNESS backend at ${BASE_URL}. Is it running?`, 0)
  }
  const raw = await res.text()
  let body: unknown = null
  if (raw) {
    try {
      body = JSON.parse(raw)
    } catch {
      body = raw
    }
  }
  if (!res.ok) {
    const detail = extractDetail(body, typeof body === 'string' ? body.slice(0, 200) : res.statusText)
    if (res.status === 401) {
      csrfToken = null
      unauthorizedListener?.()
    }
    throw new ApiError(detail || `API ${res.status}`, res.status)
  }
  return body as T
}

export const harnessApi = {
  async getAuthStatus(): Promise<AuthStatus> {
    const status = await apiFetch<AuthStatus>('/api/auth/status')
    if (status.csrfToken) csrfToken = status.csrfToken
    return status
  },

  async login(apiKey: string): Promise<AuthStatus> {
    const res = await apiFetch<AuthStatus>('/api/auth/session', {
      method: 'POST',
      body: JSON.stringify({ apiKey }),
    })
    if (res.csrfToken) csrfToken = res.csrfToken
    return res
  },

  async logout(): Promise<void> {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' })
    } finally {
      csrfToken = null
    }
  },

  async getDashboardData(range: '7d' | '30d' | 'all' = 'all'): Promise<{
    agents: AgentConfig[]
    trends: TrendPoint[]
    recentReports: EvaluationReport[]
  }> {
    return apiFetch(`/api/dashboard?range=${encodeURIComponent(range)}`)
  },

  async getAgents(): Promise<AgentConfig[]> {
    return apiFetch('/api/agents')
  },

  async saveAgent(
    agent: Omit<AgentConfig, 'id' | 'accuracy' | 'reliability' | 'safety' | 'performance' | 'avgResponseMs' | 'totalRuns'> & { id?: string }
  ): Promise<AgentConfig> {
    return apiFetch('/api/agents', { method: 'POST', body: JSON.stringify(agent) })
  },

  async deleteAgent(id: string): Promise<void> {
    await apiFetch(`/api/agents/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },

  async testAgentConnection(payload: {
    agentId?: string
    model?: string
    endpoint?: string
    temperature?: number
    maxTokens?: number
    timeoutMs?: number
  }): Promise<{
    ok: boolean
    latencyMs: number
    model: string
    sample?: string
    errorCategory?: string
    detail?: string
  }> {
    return apiFetch('/api/agents/test', { method: 'POST', body: JSON.stringify(payload) })
  },

  async getTestCategories(): Promise<TestCategory[]> {
    return apiFetch('/api/categories')
  },

  async runEvaluation(payload: {
    agentId: string
    categoryIds: string[]
    useOlostep?: boolean
    sourceUrl?: string
  }): Promise<EvaluationReport> {
    return apiFetch('/api/evaluations/run', { method: 'POST', body: JSON.stringify(payload) })
  },

  async getTestResults(): Promise<TestResultItem[]> {
    return apiFetch('/api/results')
  },

  async getFailures(): Promise<FailureItem[]> {
    return apiFetch('/api/failures')
  },

  async getReports(): Promise<EvaluationReport[]> {
    return apiFetch('/api/reports')
  },

  async getCustomTests(): Promise<GeneratedTestCase[]> {
    return apiFetch('/api/tests/custom')
  },

  async deleteCustomTest(id: string): Promise<void> {
    await apiFetch(`/api/tests/custom/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },

  async verifyClaimWithOlostep(payload: {
    claim: string
    sourceUrl: string
  }): Promise<OlostepVerification> {
    return apiFetch('/api/olostep/verify', { method: 'POST', body: JSON.stringify(payload) })
  },

  async generateTestsFromUrl(url: string): Promise<GeneratedTestCase[]> {
    return apiFetch('/api/olostep/generate-tests', { method: 'POST', body: JSON.stringify({ url }) })
  },

  async listOlostepSnapshots(): Promise<
    Array<{
      id: string
      url: string
      hash: string
      rawHash?: string
      normalizedHash?: string
      previousHash: string | null
      previousNormalizedHash?: string | null
      status: 'baseline' | 'unchanged' | 'formatting_changed' | 'content_changed' | 'changed'
      rawChanged?: boolean
      semanticChange?: boolean
      charCount: number
      snippet: string
      latencyMs: number
      lastChecked: string
    }>
  > {
    return apiFetch('/api/olostep/snapshots')
  },

  async checkOlostepSnapshot(url: string): Promise<{
    id: string
    url: string
    hash: string
    rawHash?: string
    normalizedHash?: string
    previousHash: string | null
    previousNormalizedHash?: string | null
    status: 'baseline' | 'unchanged' | 'formatting_changed' | 'content_changed' | 'changed'
    rawChanged?: boolean
    semanticChange?: boolean
    charCount: number
    snippet: string
    latencyMs: number
    lastChecked: string
  }> {
    return apiFetch('/api/olostep/snapshots/check', { method: 'POST', body: JSON.stringify({ url }) })
  },
}
