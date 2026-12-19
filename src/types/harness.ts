export type PageId =
  | 'dashboard'
  | 'agents'
  | 'run'
  | 'results'
  | 'failures'
  | 'compare'
  | 'reports'
  | 'grounding'

export interface OlostepVerification {
  id: string
  claim: string
  sourceUrl: string
  verdict: 'verified' | 'hallucinated' | 'partial'
  confidence: number
  extractedEvidence: string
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
}

export interface AgentConfig {
  id: string
  name: string
  model: string
  endpoint: string
  temperature: number
  maxTokens: number
  timeoutMs: number
  status: 'active' | 'inactive'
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
  errored?: boolean
  errorCategory?: ErrorCategory | null
  grading?: GradingResult
  traceSteps: TraceStep[]
}

export interface FailureItem {
  id: string
  testId: string
  agentName: string
  category: string
  errorType: string
  severity: 'critical' | 'high' | 'medium'
  explanation: string
  recommendation: string
  expectedOutput: string
  actualOutput: string
  timestamp: string
}

export interface EvaluationReport {
  id: string
  agentId: string
  agentName: string
  categories: string[]
  overallScore: number
  accuracy: number
  reliability: number
  safety: number
  passedCount: number
  totalCount: number
  avgResponseMs: number
  createdAt: string
  status: 'completed' | 'failed'
  // Optional: present on newer structured-grading reports (backward compatible).
  failedCount?: number
  inconclusiveCount?: number
  gradedCount?: number
  errorCount?: number
  providerErrorCount?: number
  networkErrorCount?: number
  infrastructureErrorCount?: number
  graderVersion?: string
}

export interface TrendPoint {
  date: string
  accuracy: number
  reliability: number
  safety: number
  performance: number
}
