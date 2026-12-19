import { useEffect, useState } from 'react'
import { Plus, Trash2, CheckCircle2, Loader2, Server } from 'lucide-react'
import { harnessApi } from '../services/api'
import { AgentConfig } from '../types/harness'

export default function AgentConfigPage() {
  const [agents, setAgents] = useState<AgentConfig[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [model, setModel] = useState('gemini-2.5-pro')
  const [customModel, setCustomModel] = useState('')
  const [addingModel, setAddingModel] = useState(false)
  const [customModels, setCustomModels] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('harness_custom_models')
      return saved ? (JSON.parse(saved) as string[]) : []
    } catch {
      return []
    }
  })
  const [endpoint, setEndpoint] = useState('')
  const [temperature, setTemperature] = useState(0.2)
  const [maxTokens, setMaxTokens] = useState(2048)

  useEffect(() => {
    harnessApi
      .getAgents()
      .then(setAgents)
      .finally(() => setLoading(false))
  }, [])

  const handleSaveCustomModel = () => {
    const trimmed = customModel.trim()
    if (!trimmed) return
    if (!customModels.includes(trimmed)) {
      const updated = [trimmed, ...customModels]
      setCustomModels(updated)
      localStorage.setItem('harness_custom_models', JSON.stringify(updated))
    }
    setModel(trimmed)
    setCustomModel('')
    setAddingModel(false)
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !endpoint.trim()) return
    setSaving(true)
    setMessage(null)
    setError(null)
    try {
      const normalizedEndpoint =
        endpoint.trim().startsWith('http://') || endpoint.trim().startsWith('https://')
          ? endpoint.trim()
          : `https://${endpoint.trim()}`
      const selectedModel = model === '__custom__' ? customModel.trim() : model
      if (!selectedModel) {
        setError('Please enter a custom model ID.')
        setSaving(false)
        return
      }
      const created = await harnessApi.saveAgent({
        name: name.trim(),
        model: selectedModel,
        endpoint: normalizedEndpoint,
        temperature,
        maxTokens,
        timeoutMs: 15000,
        status: 'active',
      })
      setAgents((prev) => [created, ...prev])
      setName('')
      setCustomModel('')
      setEndpoint('')
      setMessage(`Agent "${created.name}" saved successfully.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save agent. Check if backend is running on port 8000.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    setError(null)
    try {
      await harnessApi.deleteAgent(id)
      setAgents((prev) => prev.filter((a) => a.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove agent.')
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Add Agent Form */}
      <form onSubmit={handleAdd} className="bento-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Plus className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-semibold text-slate-900">Register New Agent</h2>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Agent Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., SupportBot v3.0"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="block text-xs font-medium text-slate-700">Model</label>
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
                value={customModel}
                onChange={(e) => setCustomModel(e.target.value)}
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
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            {customModels.length > 0 && (
              <optgroup label="Your Custom Models">
                {customModels.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </optgroup>
            )}
            <optgroup label="NVIDIA / Open Source">
              <option value="nvidia/llama-3.1-nemotron-70b-instruct">nvidia/llama-3.1-nemotron-70b-instruct</option>
              <option value="meta/llama-3.3-70b-instruct">meta/llama-3.3-70b-instruct</option>
              <option value="deepseek-ai/deepseek-r1">deepseek-ai/deepseek-r1</option>
              <option value="qwen/qwen2.5-coder-32b-instruct">qwen/qwen2.5-coder-32b-instruct</option>
              <option value="mistralai/mixtral-8x22b-instruct-v0.1">mistralai/mixtral-8x22b-instruct-v0.1</option>
            </optgroup>
            <optgroup label="Proprietary">
              <option value="gemini-2.5-pro">gemini-2.5-pro</option>
              <option value="gemini-2.5-flash">gemini-2.5-flash</option>
              <option value="claude-3.7-sonnet">claude-3.7-sonnet</option>
              <option value="gpt-4o-mini">gpt-4o-mini</option>
            </optgroup>
            <option value="__custom__">Custom model ID...</option>
          </select>
          {model === '__custom__' && (
            <input
              type="text"
              required
              value={customModel}
              onChange={(e) => setCustomModel(e.target.value)}
              placeholder="e.g., nvidia/nemotron-4-340b-instruct"
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
            />
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">API Endpoint</label>
          <input
            type="text"
            required
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            placeholder="https://api.example.com/v1/agent"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Temperature</label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="1"
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Max Tokens</label>
            <input
              type="number"
              step="256"
              min="256"
              value={maxTokens}
              onChange={(e) => setMaxTokens(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {message && (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Save Agent
        </button>
      </form>

      {/* Configured Agents List */}
      <div className="space-y-3 lg:col-span-2">
        {loading ? (
          <div className="flex h-40 items-center justify-center text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
            Loading agents...
          </div>
        ) : (
          agents.map((agent) => (
            <div
              key={agent.id}
              className="bento-card flex flex-col justify-between gap-4 rounded-3xl p-5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <Server className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-semibold text-slate-900">{agent.name}</h3>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                    {agent.model}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-slate-500 break-all">{agent.endpoint}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span>Temp: {agent.temperature}</span>
                  <span>Max Tokens: {agent.maxTokens}</span>
                  <span>Timeout: {agent.timeoutMs}ms</span>
                </div>
              </div>

              <button
                onClick={() => handleDelete(agent.id)}
                className="inline-flex items-center gap-1 self-start rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 sm:self-center"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
