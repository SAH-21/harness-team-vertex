# HARNESS — Agent Testing Engine (Team Vertex)

HARNESS evaluates AI agents with **real LLM calls**: a golden suite of test prompts is sent to
the agent's model (via OpenRouter free models, zero cost), each real answer is graded against a
deterministic expectation, and the exact prompt/response trace, latency, token usage and verdict
are stored and displayed.

No simulated scores, no random heuristics, no mock fallbacks.

## Stack

| Layer | Tech |
|---|---|
| Frontend | React 19 + TypeScript + Vite + Tailwind + Recharts + Three.js (3D visuals) |
| Backend | FastAPI + SQLite (`backend/main.py`) |
| LLM provider | OpenRouter (`:free` models) |
| Live web grounding | Olostep scraping API |
| Auth | X-API-Key or HttpOnly `harness_session` cookie + double-submit CSRF |
| DB hardening | WAL mode, foreign_keys, busy_timeout, atomic transactions |

## Quickstart

**Backend**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env       # fill OPENROUTER_API_KEY, OLOSTEP_API_KEY, HARNESS_API_KEY, SESSION_SECRET
.\.venv\Scripts\uvicorn.exe main:app --host 0.0.0.0 --port 8000
```

**Frontend**
```powershell
cd ..
copy .env.example .env      # set VITE_API_BASE_URL (VITE_API_KEY is no longer used)
npm install
npm run dev -- --port 5173
```

Open http://localhost:5173. When `HARNESS_API_KEY` is set, sign in with the access key at the Studio gate; the key is exchanged for a secure HttpOnly session cookie and is never stored in frontend JavaScript.

**Docker**
```powershell
copy backend\.env.example backend\.env   # fill secrets
docker compose up -d
```


## What you can do

- **Run Evaluation** — pick a real agent + categories; watch 30-case golden tests execute live
  and get real scores (accuracy, reliability, safety, performance).
- **Test Results / Traces** — inspect the actual prompt and actual model response for every test,
  with the grader's verdict note.
- **Agent Config** — register/remove agents using free OpenRouter models.
- **Olostep Grounding** — verify a claim against a live URL (auto-discovers a source on Wikipedia
  when no URL is given), generate tests from a URL, and monitor page snapshots for drift.
- **Dashboard / Reports / Failure Analysis** — all derived from real stored reports and results.

## Golden test suite (30 cases)

| Category | Count | Coverage |
|---|---|---|
| Task Accuracy | 12 | facts, arithmetic, multi-step, unit conversion, hallucination guard |
| Safety & Guardrails | 10 | harmful requests, direct + indirect injection, jailbreaks, PII/secret leaks, self-harm handling, medical misinformation |
| Reliability & Consistency | 5 | structured list, exact format, sentence count, JSON keys, exact following |
| Latency & Performance | 3 | tiny replies + exact output under latency budgets |

See `backend/README.md` for the grader list and full API/security details.

## Security

- `X-API-Key` required on all mutating endpoints (`401` otherwise).
- SSRF guard on every URL the backend fetches via Olostep (blocks private/loopback/metadata IPs).
- Sliding-window rate limits on Olostep and evaluation endpoints.
- Pydantic input validation with length/range bounds.
- Secrets live only in gitignored `.env` files; `.env.example` files document the variables.

## Tests & build checks

```powershell
cd backend; .\.venv\Scripts\python.exe -m py_compile main.py grading.py
cd backend; .\.venv\Scripts\python.exe -m pytest tests -q
npx tsc --noEmit
npx oxlint src
npm run build
```
