"""Shared pytest fixtures for the deterministic HARNESS grading regression suite.

No network calls / paid APIs / real credentials are used here: every provider is
stubbed. Tests run against a throwaway SQLite file per test.
"""
from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# The module reads HARNESS_DB_PATH at import time; point it at a temp location
# before importing main so a developer's real harness.db is never touched.
_PREFERRED_TMP = Path(r"E:\AppsData\Temp\opencode")
_BASE_TMP = _PREFERRED_TMP if _PREFERRED_TMP.is_dir() else Path(tempfile.gettempdir())
_TMP_DB = Path(os.environ.get("PYTEST_TMP_ROOT", str(_BASE_TMP / "harness_pytest")))
_TMP_DB.mkdir(parents=True, exist_ok=True)
os.environ.setdefault("HARNESS_DB_PATH", str(_TMP_DB / "import_harness.db"))

import main  # noqa: E402  (import after env setup on purpose)


@pytest.fixture()
def isolated_db(tmp_path, monkeypatch):
    """Fresh seeded SQLite database + cleared rate limiter per test."""
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "harness-test.db")
    monkeypatch.setattr(main, "_RATE_BUCKET", {})
    main.init_db()
    return main.DB_PATH


@pytest.fixture()
def client(isolated_db, monkeypatch):
    from fastapi.testclient import TestClient

    monkeypatch.setattr(main, "HARNESS_API_KEY", "test-harness-key")
    return TestClient(main.app)


@pytest.fixture()
def auth_headers():
    return {"X-API-Key": "test-harness-key"}
