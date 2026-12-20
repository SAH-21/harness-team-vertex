import { useCallback, useEffect, useState } from 'react'
import { Plus, Trash2, CheckCircle2, Loader2, Server, Pencil, X, Wifi, AlertCircle, RefreshCw } from 'lucide-react'
import { harnessApi } from '../services/api'
import { AgentConfig } from '../types/harness'

const DEFAULT_MODELS = [
  'nvidia/nemotron-3.5-lightning:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  'recursive/flint-v1.1:free',
  'liquid/lfm-3-1.7b:free',
]

interface FormState {
  id: string | null
  name: string
  model: string
  customModel: string
  useCustomModel: boolean
  endpoint: string
  temperature: number
  maxTokens: number
  timeoutMs: number
  status: 'active' | 'inactive' | 'draft'
  systemPrompt: string
}

const EMPTY_FORM: FormState = {
  id: null,
  name: '',
  model: DEFAULT_MODELS[0],
  customModel: '',
  useCustomModel: false,
  endpoint: 'https://openrouter.ai/api/v1',
  temperature: 0.2,
  maxTokens: 2048,
  timeoutMs: 60000,
  status: 'active',
  systemPrompt: '',
}

function validateForm(form: FormState): string | null {
  const model = form.useCustomModel ? form.customModel.trim() : form.model.trim()
  if (!form.name.trim()) return 'Agent name is required.'
  if (!model) return 'Select a model or enter a custom model ID.'
  if (!form.endpoint.trim()) return 'API endpoint is required.'
  if (!/^https:\/\//i.test(form.endpoint.trim())) return 'API endpoint must use https:// (SSRF protection).'
  try {
    const url = new URL(form.endpoint.trim())
    if (url.username || url.password) return 'Endpoint must not contain embedded credentials.'
  } catch {
    return 'API endpoint is not a valid URL.'
  }
  if (!Number.isFinite(form.temperature) || form.temperature < 0 || form.temperature > 2)
    return 'Temperature must be between 0 and 2.'
  if (!Number.isInteger(form.maxTokens) || form.maxTokens < 64 || form.maxTokens > 32768)
    return 'Max tokens must be an integer between 64 and 32768.'
  if (!Number.isInteger(form.timeoutMs) || form.timeoutMs < 1000 || form.timeoutMs > 180000)
    return 'Timeout must be between 1000 and 180000 ms.'
  if (form.systemPrompt.length > 8000) return 'System prompt must be 8000 characters or fewer.'
  return null
}

export default function AgentConfigPage() {
  const [agents, setAgents] = useState<AgentConfig[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [customModels, setCustomModels] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('harness_custom_models')
      const parsed = saved ? (JSON.parse(saved) as unknown) : []
      return Array.isArray(parsed) ? parsed.filter((m): m is string => typeof m === 'string') : []
    } catch {
      return []
    }
  })
  const [addingModel, setAddingModel] = useState(false)
  const [newModel, setNewModel] = useState('')

  const loadAgents = useCallback(() => {
    setLoading(true)
    setLoadError(null)
    harnessApi
      .getAgents()
      .then(setAgents)
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Failed to load agents.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadAgents()
  }, [loadAgents])

  const patch = (partial: Partial<FormState>) => setForm((prev) => ({ ...prev, ...partial }))

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setError(null)
    setTestResult(null)
  }

  const handleSaveCustomModel = () => {
    const trimmed = newModel.trim()
    if (!trimmed) return
    if (!customModels.includes(trimmed)) {
      const updated = [trimmed, ...customModels]
      setCustomModels(updated)
      localStorage.setItem('harness_custom_models', JSON.stringify(updated))
    }
    patch({ model: trimmed, useCustomModel: false })
    setNewModel('')
    setAddingModel(false)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    const validation = validateForm(form)
    if (validation) {
      setError(validation)
      return
    }
    setSaving(true)
    setMessage(null)
    setError(null)
    setTestResult(null)
    const selectedModel = form.useCustomModel ? form.customModel.trim() : form.model.trim()
    try {
      const saved = await harnessApi.saveAgent({
        ...(form.id ? { id: form.id } : {}),
        name: form.name.trim(),
        model: selectedModel,
        endpoint: form.endpoint.trim().replace(/\/$/, ''),
        temperature: form.temperature,
        maxTokens: form.maxTokens,
        timeoutMs: form.timeoutMs,
        status: form.status,
        systemPrompt: form.systemPrompt.trim() || null,
      })
      setAgents((prev) => {
        const exists = prev.some((a) => a.id === saved.id)
        return exists ? prev.map((a) => (a.id === saved.id ? saved : a)) : [saved, ...prev]
      })
      setMessage(`Agent "${saved.name}" ${form.id ? 'updated' : 'registered'} successfully.`)
      setForm(EMPTY_FORM)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save agent.')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (agent: AgentConfig) => {
    const isKnown = DEFAULT_MODELS.includes(agent.model) || customModels.includes(agent.model)
    setForm({
      id: agent.id,
      name: agent.name,
      model: isKnown ? agent.model : '__custom__',
      customModel: isKnown ? '' : agent.model,
      useCustomModel: !isKnown,
      endpoint: agent.endpoint,
      temperature: agent.temperature,
      maxTokens: agent.maxTokens,
      timeoutMs: agent.timeoutMs ?? 60000,
      status: agent.status,
      systemPrompt: agent.systemPrompt || '',
    })
    setMessage(null)
    setError(null)
    setTestResult(null)
  }

  const handleDelete = async (agent: AgentConfig) => {
    if (!window.confirm(`Remove agent "${agent.name}"? Its stored results, traces, reports and failures will also be deleted.`)) {
      return
    }
    setError(null)
    setMessage(null)
    try {
      await harnessApi.deleteAgent(agent.id)
      setAgents((prev) => prev.filter((a) => a.id !== agent.id))
      if (form.id === agent.id) resetForm()
      setMessage(`Agent "${agent.name}" removed.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove agent.')
    }
  }

  const handleTestConnection = async () => {
    if (testing) return
    const validation = validateForm(form)
    if (validation) {
      setError(validation)
      return
    }
    setTesting(true)
    setTestResult(null)
    setError(null)
    const selectedModel = form.useCustomModel ? form.customModel.trim() : form.model.trim()
    try {
      const res = await harnessApi.testAgentConnection({
        ...(form.id ? { agentId: form.id } : {}),
        model: selectedModel,
        endpoint: form.endpoint.trim().replace(/\/$/, ''),
        temperature: form.temperature,
        maxTokens: Math.min(Math.max(form.maxTokens, 8), 64),
        timeoutMs: form.timeoutMs,
      })
      setTestResult(
        res.ok
          ? { ok: true, text: `Connection OK in ${res.latencyMs}ms${res.sample ? ` — reply: "${res.sample}"` : ''}` }
          : { ok: false, text: `${res.errorCategory || 'provider'} error after ${res.latencyMs}ms: ${res.detail || 'request failed'}` }
      )
    } catch (err) {
      setTestResult({ ok: false, text: err instanceof Error ? err.message : 'Connection test failed.' })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <form onSubmit={handleSave} className="bento-card space-y-4 rounded-3xl p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {form.id ? <Pencil className="h-4 w-4 text-indigo-600" /> : <Plus className="h-4 w-4 text-indigo-600" />}
            <h2 className="text-sm font-semibold text-slate-900">
              {form.id ? 'Edit Agent' : 'Register New Agent'}
            </h2>
          </div>
          {form.id && (
            <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
              <X className="h-3.5 w-3.5" /> Cancel edit
            </button>
          )}
        </div>

        <div>
          <label htmlFor="agent-name" className="block text-xs font-medium text-slate-700">Agent Name</label>
          <input
            id="agent-name"
            type="text"
            required
            maxLength={120}
            value={form.name}
            onChange={(e) => patch({ name: e.target.value })}
            placeholder="e.g., SupportBot v3.0"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="agent-model" className="block text-xs font-medium text-slate-700">Model</label>
            <button
              type="button"
              onClick={() => setAddingModel((v) => !v)}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-500"
            >
              {addingModel ? 'Cancel' : '+ Add your model'}
            </button>
          </div>
          {addingModel && (
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                aria-label="New custom model ID"
                value={newModel}
                onChange={(e) => setNewModel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleSaveCustomModel()
                  }
                }}
                placeholder="e.g., nvidia/nemotron-4-340b-instruct"
                className="flex-1 rounded-lg border border-indigo-300 px-3 py-1.5 font-mono text-xs focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveCustomModel}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
              >
                Add
              </button>
            </div>
          )}
          <select
            id="agent-model"
            value={form.useCustomModel ? '__custom__' : form.model}
            onChange={(e) => {
              if (e.target.value === '__custom__') patch({ useCustomModel: true, model: '__custom__' })
              else patch({ useCustomModel: false, model: e.target.value })
            }}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            {customModels.length > 0 && (
              <optgroup label="Your Custom Models">
                {customModels.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </optgroup>
            )}
            <optgroup label="Free Models (OpenRouter)">
              {DEFAULT_MODELS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </optgroup>
            <option value="__custom__">Custom model ID...</option>
          </select>
          {form.useCustomModel && (
            <input
              type="text"
              required
              aria-label="Custom model ID"
              value={form.customModel}
              onChange={(e) => patch({ customModel: e.target.value })}
              placeholder="e.g., nvidia/nemotron-4-340b-instruct"
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
            />
          )}
        </div>

        <div>
          <label htmlFor="agent-endpoint" className="block text-xs font-medium text-slate-700">API Endpoint</label>
          <input
            id="agent-endpoint"
            type="url"
            required
            maxLength={300}
            value={form.endpoint}
            onChange={(e) => patch({ endpoint: e.target.value })}
            placeholder="https://openrouter.ai/api/v1"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Only allowlisted https hosts are accepted; credentials are only sent to OpenRouter hosts.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label htmlFor="agent-temp" className="block text-xs font-medium text-slate-700">Temperature</label>
            <input
              id="agent-temp"
              type="number"
              step="0.1"
              min="0"
              max="2"
              value={form.temperature}
              onChange={(e) => patch({ temperature: Number(e.target.value) })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="agent-maxtokens" className="block text-xs font-medium text-slate-700">Max Tokens</label>
            <input
              id="agent-maxtokens"
              type="number"
              step="64"
              min="64"
              max="32768"
              value={form.maxTokens}
              onChange={(e) => patch({ maxTokens: Number(e.target.value) })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="agent-timeout" className="block text-xs font-medium text-slate-700">Timeout (ms)</label>
            <input
              id="agent-timeout"
              type="number"
              step="1000"
              min="1000"
              max="180000"
              value={form.timeoutMs}
              onChange={(e) => patch({ timeoutMs: Number(e.target.value) })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="agent-status" className="block text-xs font-medium text-slate-700">Status</label>
          <select
            id="agent-status"
            value={form.status}
            onChange={(e) => patch({ status: e.target.value as FormState['status'] })}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="active">Active (evaluations allowed)</option>
            <option value="inactive">Inactive (evaluations blocked)</option>
            <option value="draft">Draft (evaluations blocked)</option>
          </select>
        </div>

        <div>
          <label htmlFor="agent-system-prompt" className="block text-xs font-medium text-slate-700">System Prompt (optional)</label>
          <textarea
            id="agent-system-prompt"
            rows={2}
            maxLength={8000}
            value={form.systemPrompt}
            onChange={(e) => patch({ systemPrompt: e.target.value })}
            placeholder="Optional system instruction sent with every test prompt"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <span>{error}</span>
          </div>
        )}
        {message && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {message}
          </div>
        )}
        {testResult && (
          <div
            role="status"
            className={`rounded-lg border p-2.5 text-xs ${
              testResult.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {testResult.text}
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {form.id ? 'Update Agent' : 'Save Agent'}
          </button>
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testing}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wifi className="h-3.5 w-3.5" />}
            Test
          </button>
        </div>
      </form>

      <div className="space-y-3 lg:col-span-2">
        {loadError && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
            <span>{loadError}</span>
            <button onClick={loadAgents} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 font-semibold text-rose-700">
              <RefreshCw className="h-3 w-3" /> Retry
            </button>
          </div>
        )}
        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-3xl bg-slate-100" />
            ))}
          </div>
        ) : agents.length === 0 && !loadError ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No agents configured yet. Register one on the left.
          </div>
        ) : (
          agents.map((agent) => (
            <div key={agent.id} className="bento-card flex flex-col justify-between gap-4 rounded-3xl p-5 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Server className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-semibold text-slate-900">{agent.name}</h3>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">{agent.model}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      agent.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700'
                        : agent.status === 'draft'
                        ? 'bg-sky-50 text-sky-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {agent.status}
                  </span>
                </div>
                <p className="mt-1 break-all font-mono text-xs text-slate-500">{agent.endpoint}</p>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span>Temp: {agent.temperature}</span>
                  <span>Max Tokens: {agent.maxTokens}</span>
                  <span>Timeout: {agent.timeoutMs}ms</span>
                  <span>Runs: {agent.totalRuns}</span>
                  {agent.systemPrompt ? <span className="text-indigo-600">System prompt set</span> : null}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
                <button
                  onClick={() => handleEdit(agent)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  onClick={() => handleDelete(agent)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
