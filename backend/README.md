# HARNESS Backend (Team Vertex)

FastAPI + SQLite + **Olostep** API starter matching `src/services/api.ts` 1:1.

## Quickstart
```powershell
cd E:\hackathon\backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env   # paste your real OLOSTEP_API_KEY
uvicorn main:app --reload --port 8000
```

- Swagger Docs: `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/health`
- Works in **demo fallback mode** even before you add `OLOSTEP_API_KEY`!
