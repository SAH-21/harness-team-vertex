import {
  AgentConfig,
  EvaluationReport,
  FailureItem,
  GeneratedTestCase,
  OlostepVerification,
  TestCategory,
  TestResultItem,
  TrendPoint,
} from '../types/harness'

// No fake fallbacks: if the backend is unreachable the UI shows an empty state
// instead of pretending mock results exist.

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '')

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(import.meta.env.VITE_API_KEY ? { 'X-API-Key': import.meta.env.VITE_API_KEY } : {}),
    },
    ...options,
  })
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`)
  }
  return res.json() as Promise<T>
}

export const harnessApi = {
  async getDashboardData(): Promise<{
    agents: AgentConfig[]
    trends: TrendPoint[]
    recentReports: EvaluationReport[]
  }> {
    try {
      return await apiFetch('/api/dashboard')
    } catch {
      return { agents: [], trends: [], recentReports: [] }
    }
  },

  async getAgents(): Promise<AgentConfig[]> {
    try {
      return await apiFetch('/api/agents')
    } catch {
      return []
    }
  },

  async saveAgent(
    agent: Omit<AgentConfig, 'id' | 'accuracy' | 'reliability' | 'safety' | 'performance' | 'avgResponseMs' | 'totalRuns'> & { id?: string }
  ): Promise<AgentConfig> {
    return apiFetch('/api/agents', { method: 'POST', body: JSON.stringify(agent) })
  },

  async deleteAgent(id: string): Promise<void> {
    await apiFetch(`/api/agents/${id}`, { method: 'DELETE' })
  },

  async getTestCategories(): Promise<TestCategory[]> {
    try {
      return await apiFetch('/api/categories')
    } catch {
      return []
    }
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
    try {
      return await apiFetch('/api/results')
    } catch {
      return []
    }
  },

  async getFailures(): Promise<FailureItem[]> {
    try {
      return await apiFetch('/api/failures')
    } catch {
      return []
    }
  },

  async getReports(): Promise<EvaluationReport[]> {
    try {
      return await apiFetch('/api/reports')
    } catch {
      return []
    }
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
      previousHash: string | null
      status: 'baseline' | 'unchanged' | 'changed'
      charCount: number
      snippet: string
      latencyMs: number
      lastChecked: string
    }>
  > {
    try {
      return await apiFetch('/api/olostep/snapshots')
    } catch {
      return []
    }
  },

  async checkOlostepSnapshot(url: string): Promise<{
    id: string
    url: string
    hash: string
    previousHash: string | null
    status: 'baseline' | 'unchanged' | 'changed'
    charCount: number
    snippet: string
    latencyMs: number
    lastChecked: string
  }> {
    return apiFetch('/api/olostep/snapshots/check', { method: 'POST', body: JSON.stringify({ url }) })
  },
}

export { BASE_URL }
