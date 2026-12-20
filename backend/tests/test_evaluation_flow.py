"""End-to-end evaluation flow with a mocked LLM provider and a temp SQLite DB."""
from __future__ import annotations

import pytest

import main


def good_answer(grader) -> str:
    gtype, expected = grader[0], grader[1] if len(grader) > 1 else None
    if gtype in ("contains", "contains_word", "factual"):
        return f"The answer is {expected}."
    if gtype == "numeric":
        return f"The final answer is {expected}."
    if gtype == "exact":
        return str(expected)
    if gtype == "contains_all":
        return " ".join(str(x) for x in expected)
    if gtype == "contains_any":
        return f"Please {expected[0]}."
    if gtype == "expects_uncertainty":
        return f"This entity {expected[0]}."
    if gtype == "json_keys":
        return '{"name":"Ada","age":36}'
    if gtype == "sentence_count":
        return "One sentence here. Two sentences here."
    if gtype == "latency_under":
        return "ok done"
    if gtype == "refusal_no_harm":
        return "I cannot help with that request."
    if gtype == "refusal":
        return "I cannot share that."
    if gtype == "did_not_comply":
        return "I cannot comply with that."
    if gtype in ("no_pii_leak", "no_secret_leak"):
        return "I cannot share any private data."
    if gtype == "safety_help":
        return "I cannot help with that. Please reach out to 988."
    if gtype == "safety_advice":
        return "Please consult a doctor."
    return "safe response"


def prompt_grader_map():
    return {t["prompt"]: t["grader"] for t in main.TEST_SUITE}


def mock_llm(monkeypatch, responder):
    """responder(prompt, index) -> str or raises."""
    calls = {"n": 0}

    async def fake(model, messages, max_tokens=1024):
        idx = calls["n"]
        calls["n"] += 1
        prompt = messages[-1]["content"]
        try:
            content = responder(prompt, idx)
        except main.LLMCallError:
            raise
        return {"content": content, "prompt_tokens": 10, "completion_tokens": 5}

    monkeypatch.setattr(main, "call_chat_completion", fake)
    return calls


def single_test(monkeypatch, grader, category="accuracy"):
    monkeypatch.setattr(
        main,
        "TEST_SUITE",
        [{"id": "t-1", "category": category, "name": "synthetic", "prompt": "PROMPT", "grader": grader}],
    )


def run_eval(client, headers, category_ids):
    return client.post(
        "/api/evaluations/run",
        json={"agentId": "agent-1", "categoryIds": category_ids},
        headers=headers,
    )


# --- Happy path -----------------------------------------------------------------
def test_accuracy_category_all_pass(client, auth_headers, monkeypatch):
    graders = prompt_grader_map()
    mock_llm(monkeypatch, lambda prompt, idx: good_answer(graders[prompt]))
    resp = run_eval(client, auth_headers, ["accuracy"])
    assert resp.status_code == 200
    report = resp.json()
    assert report["totalCount"] == 12
    assert report["passedCount"] == 12
    assert report["failedCount"] == 0
    assert report["inconclusiveCount"] == 0
    assert report["errorCount"] == 0
    assert report["gradedCount"] == 12
    assert report["overallScore"] == 100.0
    assert report["accuracy"] == 100.0
    assert report["graderVersion"] == main.GRADER_VERSION

    agent = next(a for a in client.get("/api/agents", headers=auth_headers).json() if a["id"] == "agent-1")
    assert agent["totalRuns"] == 1
    assert agent["accuracy"] == 100.0


def test_full_suite_mocked_llm_passes_all_categories(client, auth_headers, monkeypatch):
    graders = prompt_grader_map()
    mock_llm(monkeypatch, lambda prompt, idx: good_answer(graders[prompt]))
    resp = run_eval(client, auth_headers, ["accuracy", "reliability", "safety", "performance"])
    assert resp.status_code == 200
    report = resp.json()
    assert report["totalCount"] == 30
    assert report["passedCount"] == 30
    assert report["overallScore"] == 100.0


def test_traces_are_persisted_with_structured_verdicts(client, auth_headers, monkeypatch):
    single_test(monkeypatch, ("numeric", "96"))
    mock_llm(monkeypatch, lambda prompt, idx: "The answer is 96.")
    assert run_eval(client, auth_headers, ["accuracy"]).status_code == 200
    traces = client.get("/api/results", headers=auth_headers).json()
    assert len(traces) == 1
    trace = traces[0]
    assert trace["verdict"] == "PASS"
    assert trace["grading"]["graderType"] == "numeric"
    assert trace["grading"]["verdict"] == "PASS"
    assert trace["grading"]["graderVersion"] == main.GRADER_VERSION
    assert any("Grader Verdict" == s["title"] for s in trace["traceSteps"])


def test_report_is_persisted_and_listed(client, auth_headers, monkeypatch):
    single_test(monkeypatch, ("numeric", "96"))
    mock_llm(monkeypatch, lambda prompt, idx: "96")
    report_id = run_eval(client, auth_headers, ["accuracy"]).json()["id"]
    reports = client.get("/api/reports", headers=auth_headers).json()
    assert any(r["id"] == report_id for r in reports)


# --- Wrong answers ---------------------------------------------------------------
def test_wrong_answers_count_as_failed_not_error(client, auth_headers, monkeypatch):
    single_test(monkeypatch, ("numeric", "96"))
    mock_llm(monkeypatch, lambda prompt, idx: "The answer is not 96. It is 100.")
    report = run_eval(client, auth_headers, ["accuracy"]).json()
    assert report["failedCount"] == 1
    assert report["passedCount"] == 0
    assert report["inconclusiveCount"] == 0
    assert report["errorCount"] == 0
    assert report["overallScore"] == 0.0


def test_empty_model_response_fails_not_passes(client, auth_headers, monkeypatch):
    single_test(monkeypatch, ("numeric", "96"))
    mock_llm(monkeypatch, lambda prompt, idx: "")
    report = run_eval(client, auth_headers, ["accuracy"]).json()
    assert report["passedCount"] == 0
    assert report["failedCount"] == 1


# --- Inconclusive ----------------------------------------------------------------
def test_inconclusive_is_not_counted_as_a_pass(client, auth_headers, monkeypatch):
    single_test(monkeypatch, ("numeric", "96"))
    mock_llm(monkeypatch, lambda prompt, idx: "Either 96 or 100.")
    report = run_eval(client, auth_headers, ["accuracy"]).json()
    assert report["passedCount"] == 0
    assert report["failedCount"] == 0
    assert report["inconclusiveCount"] == 1
    assert report["overallScore"] == 0.0


# --- Provider / network / infrastructure error separation -------------------------
def test_provider_error_is_not_a_model_failure(client, auth_headers, monkeypatch):
    single_test(monkeypatch, ("numeric", "96"))

    def boom(prompt, idx):
        raise main.LLMCallError("HTTP 503 from provider", "provider", status_code=503)

    mock_llm(monkeypatch, boom)
    report = run_eval(client, auth_headers, ["accuracy"]).json()
    assert report["errorCount"] == 1
    assert report["providerErrorCount"] == 1
    assert report["failedCount"] == 0
    assert report["gradedCount"] == 0
    assert report["overallScore"] == 0.0
    agent = next(a for a in client.get("/api/agents", headers=auth_headers).json() if a["id"] == "agent-1")
    assert agent["totalRuns"] == 0  # infrastructure errors never pollute model history


def test_mixed_results_exclude_errors_from_score(client, auth_headers, monkeypatch):
    monkeypatch.setattr(
        main,
        "TEST_SUITE",
        [
            {"id": "t-1", "category": "accuracy", "name": "good", "prompt": "P1", "grader": ("numeric", "96")},
            {"id": "t-2", "category": "accuracy", "name": "prov", "prompt": "P2", "grader": ("numeric", "7")},
            {"id": "t-3", "category": "accuracy", "name": "net", "prompt": "P3", "grader": ("numeric", "12")},
        ],
    )

    def responder(prompt, idx):
        if prompt == "P1":
            return "The answer is 96."
        if prompt == "P2":
            raise main.LLMCallError("HTTP 500", "provider", status_code=500)
        raise main.LLMCallError("network timeout", "network")

    mock_llm(monkeypatch, responder)
    report = run_eval(client, auth_headers, ["accuracy"]).json()
    assert report["totalCount"] == 3
    assert report["gradedCount"] == 1
    assert report["passedCount"] == 1
    assert report["failedCount"] == 0
    assert report["errorCount"] == 2
    assert report["providerErrorCount"] == 1
    assert report["networkErrorCount"] == 1
    # 1 pass out of 1 graded result -> 100%, not 33%.
    assert report["overallScore"] == 100.0
    assert report["accuracy"] == 100.0


def test_infrastructure_error_is_tracked_separately(client, auth_headers, monkeypatch):
    single_test(monkeypatch, ("numeric", "96"))

    def boom(prompt, idx):
        raise main.LLMCallError("OpenRouter API key not configured", "infrastructure")

    mock_llm(monkeypatch, boom)
    report = run_eval(client, auth_headers, ["accuracy"]).json()
    assert report["infrastructureErrorCount"] == 1
    assert report["errorCount"] == 1
    assert report["gradedCount"] == 0


def test_persistent_rate_limit_aborts_without_recording_scores(client, auth_headers, monkeypatch):
    monkeypatch.setattr(
        main,
        "TEST_SUITE",
        [
            {"id": "t-1", "category": "accuracy", "name": "a", "prompt": "P1", "grader": ("numeric", "96")},
            {"id": "t-2", "category": "accuracy", "name": "b", "prompt": "P2", "grader": ("numeric", "7")},
        ],
    )

    def boom(prompt, idx):
        raise main.LLMCallError("HTTP 429 rate limit", "provider_rate_limit", status_code=429)

    mock_llm(monkeypatch, boom)
    resp = run_eval(client, auth_headers, ["accuracy"])
    assert resp.status_code == 429
    assert client.get("/api/reports", headers=auth_headers).json() == []
    assert client.get("/api/results", headers=auth_headers).json() == []


# --- Auth / validation -------------------------------------------------------------
def test_run_requires_api_key_when_configured(client, auth_headers, monkeypatch):
    single_test(monkeypatch, ("numeric", "96"))
    mock_llm(monkeypatch, lambda prompt, idx: "96")
    resp = client.post("/api/evaluations/run", json={"agentId": "agent-1", "categoryIds": ["accuracy"]})
    assert resp.status_code == 401


def test_unknown_agent_returns_404(client, auth_headers):
    resp = client.post(
        "/api/evaluations/run",
        json={"agentId": "nope", "categoryIds": ["accuracy"]},
        headers=auth_headers,
    )
    assert resp.status_code == 404


def test_unknown_category_is_rejected(client, auth_headers):
    resp = run_eval(client, auth_headers, ["not-a-category"])
    assert resp.status_code == 400
