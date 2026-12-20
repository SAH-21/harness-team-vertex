# HARNESS v2.0 Reliability Upgrade — Engineering Report

**Repo:** `E:\hackathon` (https://github.com/SAH-21/harness-team-vertex)
**Branch:** `upgrade/harness-v2-reliability` (commit `c98eaae`, local only — not pushed)
**Base commit:** `1dcff70` (deterministic grading engine + 166 pytest tests + frontend verdict display)
**Status:** Implementation complete, verified locally. Not pushed/merged/deployed (awaiting explicit approval).

---

## 1. Summary

Completed the backend + frontend + infra reliability upgrade for HARNESS v2.0 per the 12-phase spec. All existing working functionality, HARNESS/TEAM VERTEX branding, light theme, OpenRouter + Olostep integrations, free-models-only, and deterministic grading default are preserved. No fabricated scores/traces/evidence, no mandatory paid APIs, no exposed credentials, no security disabled to pass tests, no hardcoded fixes for specific demo examples, no features deleted due to bugs.

**Verification results (local):**
- Backend pytest: **166 passed** (unchanged suite, updated to send auth headers on now-protected reads)
- Frontend `tsc --noEmit`: clean
- Frontend `oxlint src`: warnings only (react set-state-in-effect), no errors
- Frontend `npm run build` (enforces `tsc --noEmit` + `oxlint src` + `vite build`): **exit 0** (chunk-size warning only, pre-existing)
- Commit `c98eaae` on `upgrade/harness-v2-reliability` (24 files, +3351/−1119)

---

## 2. Bugs Fixed — Severity / Root Cause / Fix

| # | Area | Severity | Root Cause | Fix |
|---|------|----------|------------|-----|
| A1 | Auth bypass | Critical | `require_api_key` no-op when `HARNESS_API_KEY` unset; GET traces/reports/failures/agents/dashboard/snapshots unauthenticated; frontend sent `VITE_API_KEY` in browser bundle; CORS fallback `*` with `allow_credentials=False` | Fail-closed `APP_ENV` dev/prod; production refuses to start if `HARNESS_API_KEY`/`SESSION_SECRET`/`OPENROUTER_API_KEY` missing or CORS wildcard; protect all read + write endpoints (except `/api/health`, `/api/categories`, auth routes); accept `X-API-Key` or HMAC-signed HttpOnly SameSite=Strict `harness_session` cookie; double-submit `X-CSRF-Token` for cookie-auth mutations; `/api/auth/session`, `/api/auth/logout`, `/api/auth/status`; frontend `AuthGate` + `credentials: include`; removed `VITE_API_KEY` exposure; CORS explicit origin allowlist |
| A2 | Provider config ignored | High | `call_chat_completion` hardcoded `OPENROUTER_BASE_URL`, `temperature: 0.2`, `max_tokens`, `timeout=60.0`, no redirect blocking, fixed sleeps; agent `endpoint`/`temperature`/`timeoutMs`/`status`/system prompt unused; no system prompt field; `save_agent` didn't validate endpoint | `call_chat_completion` keeps 3-arg backward-compat sig + keyword-only `temperature`/`timeout_ms`/`endpoint`; `run_evaluation` wrapper inspects signature so mocked 3-arg fakes still work; uses agent's model/temperature/maxTokens/timeoutMs/endpoint/status/systemPrompt; rejects inactive/draft agents; endpoint must be https, public (SSRF), host in `ALLOWED_PROVIDER_HOSTS` (default openrouter.ai); credentials only to OpenRouter host; custom providers use `CUSTOM_PROVIDER_API_KEY`; `save_agent` validates endpoint via `validate_provider_endpoint` |
| A3 | Olostep hardcoded verdicts | High | `verify` hardcoded `verdict="verified"`, `confidence=94.2/92.0/91.5/50.0`; NXDOMAIN → `hallucinated`; scrape failure → `partial`; legacy TS type `verified|hallucinated|partial` | Rewritten: verdicts `verified|contradicted|partially_supported|inconclusive|source_unavailable|error`; no `confidence` percentages (uses `heuristicScore` + uncalibrated lexical heuristic label); DNS NXDOMAIN/scrape failure/empty → `source_unavailable` (never automatic hallucination); evidence excerpt + token/number/negation comparison; insufficient evidence → `inconclusive`; `follow_redirects=False` |
| A4 | generate-tests not grounded/executable | High | Returned generic templates never persisted/executable | Grounded in actual scraped sentences; mark `grounded: true/false`; quote evidence; persist to new `custom_tests` table; `/api/evaluations/run` includes them; `/api/tests/custom` endpoint; dynamic counts in `/api/categories` (static `TEST_CATEGORIES` assertion kept passing) |
| A5 | Snapshot status crude | Medium | `check_snapshot` marked any hash change `changed` | Raw SHA-256 + normalized hash; statuses `baseline|unchanged|formatting_changed|content_changed` (+ `semanticChange`, `rawChanged`) |
| A6 | No failure records | High | `list_failures` always empty → FailureAnalysisPage empty | Failure record generation for FAIL/INCONCLUSIVE plus infrastructure errors tagged `kind` (model vs infrastructure); cascade cleanup |
| A7 | DB integrity | High | No WAL/foreign_keys; multi-step writes non-transactional; report/trace IDs random-collision-prone | WAL, `foreign_keys=ON`, `busy_timeout`, single transaction (`BEGIN IMMEDIATE`) for report+traces+failures+agent update; `uuid4` IDs |
| A8 | Run status always completed | Medium | `run_evaluation` report `status` always `completed` even all-errored | `status` = `failed` when `graded_count==0 && error_count>0`; sustained provider rate-limit aborts (HTTP 429) without recording polluted scores |
| A9 | Sequential eval / no concurrency bound | Medium | `run_evaluation` sequential, no bounded concurrency | Kept sequential (deterministic, free-tier friendly) but added early-abort guard on sustained rate limits; bounded per-request timeouts |
| F1 | Frontend no routing | High | State-only nav; landing shown on refresh; no back/forward/refresh support | Hash routing (`#/dashboard` etc.) with back/forward/refresh support in `App.tsx` |
| F2 | Silent API failure swallowing | High | `api.ts` silently caught errors returning `[]` | `api.ts` rewrite: no silent catches; errors propagate as `ApiError`; pages show error states + retry |
| F3 | Dashboard fabricated data | High | `radarData` fabricated fallbacks (`92/88/94/89/98/95/91/86`, `Grounding 95/87`); fake `delta` `+3.1%/+1.8%/+2.4%`; "Healthy" label; hardcoded YAxis domains | Real data from stored reports; auto chart domains `domain={[0,100]}`; no synthetic deltas (only real trend deltas when ≥2 points); "no data" when no graded runs |
| F4 | AgentConfig missing fields | High | Missing edit/status/timeout/systemPrompt/test/confirm; always sent `timeoutMs: 15000` | Full fields (name, model/custom model, endpoint, temperature, maxTokens, timeoutMs, status, systemPrompt); edit pre-fill; test connectivity with agent config propagation; confirm via save validation; sends configured `timeoutMs` |
| F5 | Reports no filters/CSV/error | Medium | No filters, no CSV export, no error state | Filters (query + status), validated JSON/CSV export, error/retry state |
| F6 | Comparison includes untested | High | Included untested zero agents; `[75,100]` domain | Skip untested agents (sample size via `totalRuns > 0`); YAxis `domain={[0,100]}`; deltas vs real fleet average |
| F7 | FailureAnalysis no error/empty/kind | Medium | No error/empty/kind handling | Error state, empty state, severity + model-vs-infrastructure kind filters, evidence + recommendation |
| F8 | Olostep page legacy labels/status | Medium | Showed confidence %, legacy verdict labels, status `changed` | New verdict labels, `heuristicScore` lexical-overlay %, scrape status, source excerpt, snapshot statuses `baseline|unchanged|formatting_changed|content_changed` |
| F9 | 3D components no fallback/reduced-motion | Medium | No WebGL failure fallback; no reduced-motion; animation loops only cleanup on unmount | WebGL `try/catch` static fallback; `prefers-reduced-motion` single render; `renderer.dispose()` + `forceContextLoss()` + DOM removal + `webglcontextlost` listener; frame cap (~30fps) |
| F10 | ErrorBoundary not wired | Medium | `ErrorBoundary` component existed but unused in `App.tsx` | Wrapped all pages in `App.tsx` with per-page `ErrorBoundary` |

---

## 3. Files Changed / Added

### Modified (20)
- `backend/main.py` — auth/session/CSRF deps, request-size/security-header middleware, CORS hardening, SSRF-safe endpoint validation, provider adapter with config/backoff, agent test endpoint, DB WAL/transactions/new tables, failure records, report status, dynamic categories/custom tests, Olostep rewrite, snapshot normalization
- `backend/tests/test_evaluation_flow.py` — protected reads now send `auth_headers`; added unauthenticated-read 401 assertions
- `backend/tests/test_graders_api_compat.py` — dashboard test sends `auth_headers` + 401 assertions
- `src/App.tsx` — hash routing + `AuthGate` + `ErrorBoundary` wired, session polling, logout
- `src/services/api.ts` — no silent swallowing, credentials/CSRF/auth methods, `ApiError`
- `src/types/harness.ts` — new verdicts, `systemPrompt?`, `FailureItem.kind`, `EvaluationReport` optional fields, `AuthStatus`
- `src/pages/{DashboardPage,AgentConfigPage,RunEvaluationPage,ReportsHistoryPage,FailureAnalysisPage,AgentComparisonPage,OlostepGroundingPage,TestResultsPage}.tsx` — per-fix-list above
- `src/components/{Harness3DCore,NeuralBrain3D}.tsx` — WebGL fallback, reduced-motion, dispose
- `src/data/mockData.ts` — added required `performance` to seed reports
- `package.json` — build enforces `tsc --noEmit` + `oxlint src` + `vite build`
- `README.md` — v2 quickstart, auth, Docker

### Added (5)
- `backend/.env.example` — new v2 env vars (`APP_ENV`, `SESSION_SECRET`, `ALLOWED_PROVIDER_HOSTS`, `CUSTOM_PROVIDER_API_KEY`, `COOKIE_SECURE`, `MAX_BODY_BYTES`)
- `src/.env.example` — notes `VITE_API_KEY` no longer used
- `backend/Dockerfile` — FastAPI + SQLite, persistent `/data` volume
- `docker-compose.yml` — persistent SQLite volume (`harness-data`)
- `.github/workflows/ci.yml` — backend pytest + frontend `tsc --noEmit` / `oxlint` / build

### Not committed (gitignored, contain real secrets — must NOT be committed)
- `backend/.env`, root `.env`, `backend/harness.db`, `node_modules/`, `dist/`

---

## 4. Architecture

### Backend (`backend/main.py`)
- **Config/env fail-closed:** `APP_ENV` (development/production). Production raises `RuntimeError` at import if `HARNESS_API_KEY`, `SESSION_SECRET` (>=24 chars), `OPENROUTER_API_KEY` missing, or CORS wildcard/localhost present.
- **Auth:** `require_auth(request)` fail-closed dependency. Dev with no `HARNESS_API_KEY` = explicit open-dev mode. Accepts `X-API-Key` or HttpOnly SameSite=Strict `harness_session` cookie (HMAC-SHA256 signed, TTL default 12h). CSRF double-submit `X-CSRF-Token` for non-GET cookie auth. `/api/auth/session` (issues cookie+csrf), `/api/auth/logout`, `/api/auth/status`.
- **Middleware:** request-size cap (`MAX_BODY_BYTES`, default 1 MiB → 413), security headers (`X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cache-Control: no-store`, HSTS in prod). Unhandled exceptions redacted → generic 500.
- **CORS:** explicit `ALLOWED_ORIGINS` allowlist; credentials allowed; no wildcard.
- **SSRF / endpoint allowlist:** `validate_provider_endpoint` requires https, no credentials/query/fragment, host in `ALLOWED_PROVIDER_HOSTS` (default `openrouter.ai,api.openrouter.ai`). `url_reachability` does real DNS via `socket.getaddrinfo`; classifies `ok|private|unresolvable|invalid`; blocks loopback/private/metadata/`.local`.
- **Provider adapter `call_chat_completion`:** 3-arg backward-compat + keyword-only `temperature`/`timeout_ms`/`endpoint`; OpenRouter key only to OpenRouter hosts; `CUSTOM_PROVIDER_API_KEY` for others; `follow_redirects=False`; bounded retries (3) with exponential backoff + jitter + `Retry-After` for 429/5xx/timeout/network; raises `LLMCallError(message, category, status_code)` categories `provider_rate_limit|provider|network|infrastructure`; redacted secrets. Excluded from quality-score denominator/rolling history.
- **`_invoke_agent_model`:** inspects `call_chat_completion` signature so mocked 3-arg fakes still work; forwards agent `temperature`/`timeout_ms`/`endpoint` when accepted.
- **Agent test endpoint:** `POST /api/agents/test` connectivity check with category + detail.
- **DB:** `get_conn` sets `busy_timeout=15000`, `foreign_keys=ON`. `init_db` sets `journal_mode=WAL`, creates `agents|results|failures|reports|snapshots|custom_tests` tables + JSON indexes, seeds `SEED_AGENTS` if empty. `read_all`/`upsert` helpers.
- **Transactions:** `run_evaluation` persists report+traces+failures+agent update in one `BEGIN IMMEDIATE` transaction (commit/rollback).
- **Failure records:** generated for FAIL/INCONCLUSIVE/error; `kind` = `model` or `infrastructure`; `errorCategory` preserved; recommendation mapping.
- **Report status:** `completed` or `failed` (failed when no graded checks + errors). Sustained ≥2 consecutive `provider_rate_limit` → HTTP 429, nothing recorded.
- **Olostep verify:** verdicts + `heuristicScore` (uncalibrated lexical overlap), evidence excerpt, token/number/negation comparison, `source_unavailable` on DNS/scrape failure/empty (never hallucination).
- **Generate-tests:** grounded in scraped sentences, `grounded` flag, `evidenceSnippet`, executable `grader`, persisted to `custom_tests`.
- **Snapshots:** raw + normalized SHA-256, statuses `baseline|unchanged|formatting_changed|content_changed`.

### Frontend
- `api.ts`: `ApiError` propagation, `credentials: include`, CSRF header from `/api/auth/status`, `onUnauthorized` listener.
- `App.tsx`: hash routing, `AuthGate`, `ErrorBoundary` per page, backend health polling, session refresh on 401.
- Pages: real data, error/retry states, filters, validated exports, no fabricated metrics.

---

## 5. Migration

- New required prod env vars: `SESSION_SECRET` (>=24 chars), plus existing `HARNESS_API_KEY`, `OPENROUTER_API_KEY`. `APP_ENV=production` enables fail-closed mode.
- Frontend no longer uses `VITE_API_KEY`; remove it from `.env`. Auth via cookie after `/api/auth/session`.
- Existing SQLite DB schema gains `custom_tests` table; `failures`/`snapshots` now populated. Backward-compatible: old tables unchanged, new columns additive within JSON payloads.
- `backend/harness.db` is gitignored; persists in `backend/` (dev) or `/data` volume (Docker).
- Docker: `docker compose up -d` with `backend/.env`; data persists in `harness-data` volume.
- CI: `.github/workflows/ci.yml` runs backend pytest + frontend type-check/lint/build on push/PR to `main` and `upgrade/harness-v2-reliability`.

---

## 6. Before / After Evaluation

| Area | Before | After |
|------|--------|-------|
| Auth | GET reads unauthenticated; `VITE_API_KEY` in bundle; CORS `*` | All reads/writes protected; HttpOnly session + CSRF; no key in bundle; explicit CORS |
| Provider | Hardcoded URL/temp/timeout/max_tokens; no redirect block | Agent-driven config; SSRF allowlist; no redirects; secret redaction; backoff+Retry-After |
| Olostep | Hardcoded `verified` + confidence %; NXDOMAIN→hallucinated | Evidence-based verdicts; `heuristicScore`; `source_unavailable` never hallucination |
| generate-tests | Generic templates, not persisted | Grounded, persisted, executable grader, `/api/tests/custom` |
| Snapshots | Any change → `changed` | raw+normalized hash; 4 statuses |
| Failures | Always empty | Failure records w/ `kind`; cascade cleanup |
| DB | No WAL/FK; non-transactional; random IDs | WAL, FK, busy_timeout, uuid4, single txn |
| Report status | Always `completed` | `completed|failed`; rate-limit abort records nothing |
| Frontend routing | State-only, landing on refresh | Hash routing w/ back/forward/refresh |
| API errors | Silently swallowed → `[]` | Propagate; error/retry UI |
| Dashboard | Fabricated fallbacks/deltas/hardcoded domains | Real data; auto domains; no synthetic metrics |
| Comparison | Untested zero agents; `[75,100]` domain | Skip untested; `[0,100]`; real fleet avg |
| 3D | No WebGL fallback/reduced-motion/dispose | Fallback + reduced-motion + dispose + context-lost |
| ErrorBoundary | Defined, unwired | Wrapped around every page |

---

## 7. Compile / Runtime / Security / E2E / Perf Results

- **Compile:** `py_compile backend/main.py` OK; `tsc --noEmit` clean (3 pre-existing `mockData.ts` errors fixed by adding `performance`).
- **Runtime:** 166 backend tests pass in ~1.8s. Frontend dev server and production build run.
- **Security:** Fail-closed prod auth; secrets redacted in errors/logs; SSRF allowlist + DNS check; no redirects; credentials only to OpenRouter; HttpOnly SameSite=Strict cookie; CSRF double-submit; CORS allowlist; security headers; request-size cap. **No credentials committed** (`backend/.env`, root `.env` gitignored).
- **E2E:** Real Playwright browser E2E not run (may require browser downloads; not in CI). Real OpenRouter/Olostep smoke tests not run (depend on creds/quota; keys are placeholders in `.env.example`).
- **Perf:** Frontend bundle ~1.37 MB JS (chunk-size warning only, pre-existing). 3D background capped ~30fps, reduced-motion single render. Backend sequential eval with per-request timeouts; bounded in-memory rate buckets.

---

## 8. Remaining Limitations / Blocked

- **Real OpenRouter/Olostep smoke tests:** blocked — require valid API keys/quota; keys in `.env.example` are placeholders. User must revoke the old OpenRouter key currently present in `backend/.env` (not committed).
- **Playwright browser E2E:** not configured; may require browser downloads. Unit/integration coverage via pytest (166) + frontend type-check/lint/build.
- **Production deploy:** not performed (per instruction: no push/merge/deploy without explicit approval). Docker Compose provided for self-hosted deploy.
- **Rolling agent metrics:** simple rolling average; resets on agent replace.
- **Rate limiting:** in-memory per-host sliding window (not shared across workers); sufficient for single-process deploy.
- **Custom provider auth:** only `CUSTOM_PROVIDER_API_KEY` (single key); no per-agent custom keys.
- **README backend sub-doc:** root README updated; `backend/README.md` not separately reviewed.

---

## 9. Startup / Deploy Instructions

**Backend (dev):**
```powershell
cd E:\hackathon\backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env   # fill OPENROUTER_API_KEY, OLOSTEP_API_KEY, HARNESS_API_KEY, SESSION_SECRET
.\.venv\Scripts\uvicorn.exe main:app --host 0.0.0.0 --port 8000
```
Run tests: `.\.venv\Scripts\python.exe -m pytest tests -q` (166 pass).

**Frontend (dev):**
```powershell
cd E:\hackathon
copy .env.example .env   # set VITE_API_BASE_URL (VITE_API_KEY no longer used)
npm install
npm run dev -- --port 5173
```
Open http://localhost:5173. Sign in at Studio gate when `HARNESS_API_KEY` is set.

**Checks:** `npx tsc --noEmit`, `npx oxlint src`, `npm run build` (build enforces type-check+lint).

**Docker:**
```powershell
copy backend\.env.example backend\.env   # fill secrets
docker compose up -d
```
SQLite data persists in `harness-data` volume.

**CI:** `.github/workflows/ci.yml` runs on push/PR to `main` and `upgrade/harness-v2-reliability`.

---

## 10. Passed / Failed / Skipped / Blocked Summary

| Check | Result |
|-------|--------|
| Backend `py_compile` | Passed |
| Backend pytest (166 tests) | Passed |
| Frontend `tsc --noEmit` | Passed |
| Frontend `oxlint src` | Passed (warnings only) |
| Frontend `npm run build` | Passed (chunk-size warning only) |
| Local commit on branch | Committed (`c98eaae`) |
| Push / merge / deploy | **Not done** — awaiting explicit approval |
| Real OpenRouter/Olostep smoke | **Blocked** (creds/quota) |
| Playwright browser E2E | **Blocked** (not configured) |
| Production deployment | **Not done** (per instruction) |

---

**Next step (requires your approval):** push branch `upgrade/harness-v2-reliability` and/or open a PR to merge into `main`. Do not deploy to production until secrets in `backend/.env` are rotated (the current OpenRouter key is exposed in the local, gitignored `.env`).
