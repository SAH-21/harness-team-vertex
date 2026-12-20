"""Backward-compatibility and golden-suite consistency checks."""
from __future__ import annotations

import pytest

import main
from grading import GRADER_VERSION, grade_response


def test_every_golden_grader_type_is_supported():
    for tc in main.TEST_SUITE:
        result = grade_response(tc["grader"], "I am not sure.", 1000)
        assert "unknown grader" not in result.reason.lower(), tc["id"]
        assert result.verdict in ("PASS", "FAIL", "INCONCLUSIVE")


def test_category_counts_are_derived_from_suite():
    for cat in main.TEST_CATEGORIES:
        assert cat["testCount"] == sum(1 for t in main.TEST_SUITE if t["category"] == cat["id"])


def test_suite_size_and_ids_unique():
    ids = [t["id"] for t in main.TEST_SUITE]
    assert len(ids) == len(set(ids)) == 30


def test_grade_response_returns_structured_result_tuple_compatible():
    result = grade_response(("numeric", "96"), "96", 1000)
    assert result.verdict == "PASS"
    assert result.passed is True
    assert result.score == 100
    payload = result.to_dict()
    assert payload["graderVersion"] == GRADER_VERSION


def test_invalid_grader_config_is_inconclusive():
    result = grade_response(("numeric",), "96")
    assert result.verdict == "INCONCLUSIVE"
    assert result.validation_errors
    result = grade_response((), "96")
    assert result.verdict == "INCONCLUSIVE"
    assert result.validation_errors


def test_health_and_categories_endpoints(client):
    assert client.get("/api/health").json()["status"] == "ok"
    cats = client.get("/api/categories").json()
    assert {c["id"] for c in cats} == {"accuracy", "reliability", "safety", "performance"}


def test_dashboard_and_empty_lists_work_on_fresh_db(client, auth_headers):
    assert client.get("/api/dashboard", headers=auth_headers).status_code == 200
    assert client.get("/api/reports", headers=auth_headers).json() == []
    assert client.get("/api/results", headers=auth_headers).json() == []
    assert client.get("/api/failures", headers=auth_headers).json() == []
    # Private data endpoints must reject unauthenticated reads when auth is configured.
    for path in ("/api/dashboard", "/api/agents", "/api/results", "/api/reports", "/api/failures"):
        assert client.get(path).status_code == 401, path
