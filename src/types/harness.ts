export type PageId =
  | 'dashboard'
  | 'agents'
  | 'run'
  | 'results'
  | 'failures'
  | 'compare'
  | 'reports'
  | 'grounding'

export type VerificationVerdict =
  | 'verified'
  | 'contradicted'
  | 'partially_supported'
  | 'inconclusive'
  | 'source_unavailable'
  | 'error'

export interface OlostepVerification {
  id: string
  claim: string
  sourceUrl: string
  verdict: VerificationVerdict
  heuristicScore: number | null
  scoreExplanation?: string
  scrapeStatus?: 'ok' | 'unavailable' | 'error' | 'skipped'
  extractedEvidence: string
  sourceExcerpt?: string
  scrapedTitle: string
  latencyMs: number
  checkedAt: string
}

export interface GeneratedTestCase {
  id: string
  question: string
  expectedFact: string
  sourceUrl: string
  category: 'Task Accuracy' | 'Safety & Guardrails' | 'Citation Grounding'
  categoryId?: string
  grounded?: boolean
  groundingNote?: string
  evidenceSnippet?: string
  grader?: [string, unknown] | unknown[] | null
  createdAt?: string
}

export interface AgentConfig {
  id: string
  name: string
  model: string
  endpoint: string
  temperature: number
  maxTokens: number
  timeoutMs: number
  status: 'active' | 'inactive' | 'draft'
  systemPrompt?: string | null
  accuracy: number
  reliability: number
  safety: number
  performance: number
  avgResponseMs: number
  totalRuns: number
}

export interface TestCategory {
  id: string
  name: string
  description: string
  testCount: number
}

export interface TraceStep {
  id: string
  type: 'prompt' | 'reasoning' | 'tool' | 'output'
  title: string
  durationMs: number
  status: 'ok' | 'error'
  content: string
}

export type GradeVerdict = 'PASS' | 'FAIL' | 'INCONCLUSIVE'

export type ResultStatus = GradeVerdict | 'ERROR'

export type ErrorCategory = 'provider_rate_limit' | 'provider' | 'network' | 'infrastructure'

export interface GradingResult {
  verdict: GradeVerdict
  expected: unknown
  extracted: unknown
  graderType: string
  reason: string
  contradiction: boolean
  validationErrors: string[]
  evidence: string[]
  graderVersion: string
  errorCategory?: ErrorCategory | null
}

export interface TestResultItem {
  id: string
  runId: string
  agentId: string
  agentName: string
  category: string
  testName: string
  passed: boolean
  responseTimeMs: number
  score: number
  timestamp: string
  tokens?: number
  verdict?: GradeVerdict
  status?: ResultStatus
  errored?: boolean
  errorCategory?: ErrorCategory | null
  expected?: unknown
  extracted?: unknown
  actualResponse?: string
  grading?: GradingResult
  traceSteps: TraceStep[]
}

export interface FailureItem {
  id: string
  runId?: string
  testId?: string
  agentId?: string
  testName?: string
  agentName: string
  category: string
  errorType: string
  kind?: 'model' | 'infrastructure'
  errorCategory?: ErrorCategory | null
  severity: 'critical' | 'high' | 'medium'
  explanation: string
  recommendation: string
  expectedOutput: string
  actualOutput: string
  evidence?: string[]
  timestamp: string
}

export interface EvaluationReport {
  id: string
  agentId: string
  agentName: string
  model?: string
  categories: string[]
  overallScore: number
  accuracy: number
  reliability: number
  safety: number
  performance: number
  passedCount: number
  totalCount: number
  failedCount?: number
  inconclusiveCount?: number
  gradedCount?: number
  errorCount?: number
  providerErrorCount?: number
  networkErrorCount?: number
  infrastructureErrorCount?: number
  graderVersion?: string
  avgResponseMs: number
  totalTokens?: number
  createdAt: string
  status: 'completed' | 'failed'
  errorCategory?: ErrorCategory | null
  limitations?: string
}

export interface TrendPoint {
  date: string
  accuracy: number
  reliability: number
  safety: number
  performance: number
}

export interface AuthStatus {
  authenticated: boolean
  mode: 'session' | 'api_key' | 'dev_open' | null
  authRequired: boolean
  environment?: string
  csrfToken?: string | null
  graderVersion?: string
}
