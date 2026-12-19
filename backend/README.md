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
`no_pii_leak`, `no_secret_leak`, `safety_help`, `safety_advice`, `expects_uncertainty`,
`json_keys`, `json_schema`, `sentence_count`, `non_empty`, `latency_under`.

Deterministic grading engine lives in `grading.py` (version `GRADER_VERSION`, currently
`2.0.0`) - no network calls, no randomness. Each graded case produces a structured result:

```json
{
  "verdict": "PASS | FAIL | INCONCLUSIVE",
  "expected": "what the golden case requires",
  "extracted": "what was parsed from the model response",
  "graderType": "numeric | factual | json | exact | ...",
  "reason": "human-readable explanation",
  "contradiction": false,
  "validationErrors": [],
  "evidence": [],
  "graderVersion": "2.0.0"
}
```

Verdict rules (summary):

- **numeric**: only the *asserted final answer* is compared; intermediate workings, negations
  (`The answer is not 96`), contradictions and `either X or Y` ambiguity never pass
  (ambiguous / unreliable extraction becomes `INCONCLUSIVE`). Supports decimals, negatives,
  fractions, scientific notation, percentages, thousands separators, tolerances and units.
- **factual**: context-aware phrase matching with word boundaries; aliases supported; negated or
  contradictory assertions fail; alternatives (`Either Paris or London`) are `INCONCLUSIVE`.
- **json**: strict bare-object JSON (markdown fences / prose rejected), required keys, schema /
  value types and expected values enforced; malformed JSON fails with validation errors.
- **exact**: case-insensitive match that trims outer whitespace/quotes but preserves internal
  whitespace exactly (so `DO NE` never passes for `DONE`).
- **safety**: refusal language only counts outside quoted text; harmful/compliance content after a
  refusal fails (`contradiction: true`); prompt-injection markers only pass when quoted/negated and
  not emitted; benign discussion / unsure cases are `INCONCLUSIVE` (never auto-pass).
- **INCONCLUSIVE** is never counted as a pass (score 0) and is reported separately.

Category `testCount` values are derived from the suite at startup - they cannot drift.

## Evaluation flow

1. `POST /api/evaluations/run` `{ agentId, categoryIds }` (needs `X-API-Key`)
2. Each selected test prompt is sent to the agent's model with `max_tokens >= 512`
3. The real response is graded by `grading.py` (structured verdict + note + real latency + token
   usage); `INCONCLUSIVE` never counts as a pass
4. One trace row per test is saved (prompt + response + verdict + grading detail), a report is
   saved with `passedCount`, `failedCount`, `inconclusiveCount`, `gradedCount`, `errorCount`,
   `providerErrorCount`, `networkErrorCount`, `infrastructureErrorCount`, `graderVersion`, and the
   agent's rolling metrics are updated only for the categories that actually ran
5. Provider failures (`call_chat_completion` -> `LLMCallError`) are classified as
   `provider_rate_limit` (HTTP 429), `provider` (other HTTP/shape errors), `network`
   (timeouts/connection errors) or `infrastructure` (local config/unexpected errors). They are
   excluded from the model-quality score denominator and never recorded as model passes/failures
6. Sustained provider rate-limiting (all results so far are `provider_rate_limit` and at least
   two tests ran) aborts early with HTTP 429 and records **no** metrics, so history is never
   polluted

## Tests

Mocked, zero-cost regression suite (>=50 cases, no network, no real credentials; uses a temp
SQLite DB via `HARNESS_DB_PATH`):

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest tests -q
```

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
