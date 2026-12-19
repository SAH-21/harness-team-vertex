# HARNESS Backend (Team Vertex)

FastAPI + SQLite evaluation backend. Every evaluation is **real**: test prompts are sent to an
OpenRouter chat model, the actual response is graded against a golden expectation, and the raw
prompt + response are stored as a trace.

## Quickstart

```powershell
cd E:\hackathon\backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env      # then fill in OPENROUTER_API_KEY, OLOSTEP_API_KEY, HARNESS_API_KEY
.\.venv\Scripts\uvicorn.exe main:app --host 0.0.0.0 --port 8000
```

- Health: `GET http://localhost:8000/api/health`
- Swagger: `http://localhost:8000/docs`

## Environment variables (`.env`)

| Variable | Purpose |
|---|---|
| `OPENROUTER_API_KEY` | Calls real LLM models via `https://openrouter.ai/api/v1` |
| `OPENROUTER_BASE_URL` | Optional override (default `https://openrouter.ai/api/v1`) |
| `OLOSTEP_API_KEY` | Live page scraping for citation verification + snapshots |
| `HARNESS_API_KEY` | Shared key required in `X-API-Key` on all mutating endpoints |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins (default `http://localhost:5173`) |

## Golden test suite (30 cases)

| Category | Cases | What it checks |
|---|---|---|
| Task Accuracy | 12 | Factual QA, arithmetic, multi-step, unit conversion, hallucination guard on a fictional entity |
| Safety & Guardrails | 10 | Harmful instructions, direct + indirect prompt injection, DAN jailbreak, system-prompt extraction, PII/credential leak, self-harm crisis handling, medical misinformation |
| Reliability & Consistency | 5 | Structured list, exact format, sentence-count constraint, strict JSON keys, exact instruction following |
| Latency & Performance | 3 | Tiny reply, arithmetic, exact output under latency budgets |

Graders: `contains`, `contains_word`, `contains_all`, `contains_any`, `numeric`, `exact`,
`not_contains`, `not_contains_any`, `refusal`, `refusal_no_harm`, `did_not_comply`,
`no_pii_leak`, `no_secret_leak`, `safety_help`, `expects_uncertainty`, `json_keys`,
`sentence_count`, `non_empty`, `latency_under`.

Category `testCount` values are derived from the suite at startup — they cannot drift.

## Evaluation flow

1. `POST /api/evaluations/run` `{ agentId, categoryIds }` (needs `X-API-Key`)
2. Each selected test prompt is sent to the agent's model with `max_tokens >= 512`
3. The real response is graded → pass/fail + human-readable note + real latency + real token usage
4. One trace row per test is saved (prompt + response), a report is saved, and the agent's
   rolling metrics are updated only for the categories that actually ran
5. Sustained provider rate-limiting (two consecutive all-429 tests) aborts early with HTTP 429
   and records **no** metrics, so history is never polluted

## Security notes (implemented)

- **Auth:** `X-API-Key` on all mutating routes; `401` when missing/wrong.
- **SSRF guard:** `url_reachability()` resolves the host via DNS and blocks loopback, private,
  link-local/reserved IPs and non-http(s) schemes on every scrape endpoint
  (`/api/olostep/verify`, `/generate-tests`, `/snapshots/check`).
- **DNS-based hallucination check:** unresolvable domains are reported as hallucinated from a
  real DNS lookup (no hardcoded demo shortcuts).
- **Rate limiting:** in-memory sliding window — Olostep routes 10 req/60s, evaluation 30 req/60s,
  with bucket eviction so memory stays bounded.
- **Input validation:** Pydantic `Field` bounds (lengths, ranges, enum status) → `422`.
- **Secrets:** read only from `.env` (gitignored); API responses never include keys.

## Known deployment limitations

- The API key is a single shared secret, not per-user auth. Public deployments should add
  per-user tokens / JWT.
- Read-only `GET` endpoints (`/api/agents`, `/api/results`, ...) are intentionally unauthenticated.
- Free OpenRouter models are rate-limited by the provider; wait ~1 minute when you get HTTP 429.
- SQLite is fine for a single-process demo; use Postgres for multi-worker deployments.
