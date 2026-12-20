# HARNESS v2.0 backend — FastAPI + SQLite + OpenRouter + Olostep (Team Vertex)
# Build:  docker build -t harness-backend .
# Run:    docker run -p 8000:8000 --env-file backend/.env harness-backend
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# System deps for building some Python wheels
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libssl-dev \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt requirements-dev.txt ./
RUN pip install --no-cache-dir -r requirements.txt -r requirements-dev.txt

COPY grading.py main.py ./

# SQLite DB lives on a persistent volume mounted at /data
ENV HARNESS_DB_PATH=/data/harness.db
# Default to production-fail-closed behavior; override with APP_ENV=development locally
ENV APP_ENV=production

EXPOSE 8000

# Run from /app so `from grading import ...` resolves
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
