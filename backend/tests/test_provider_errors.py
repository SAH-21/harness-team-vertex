"""Provider/network/infrastructure error classification (fully mocked HTTP)."""
from __future__ import annotations

import asyncio

import httpx
import pytest

import main


class FakeResponse:
    def __init__(self, status_code: int = 200, payload=None, *, json_error: Exception | None = None):
        self.status_code = status_code
        self._payload = payload
        self._json_error = json_error

    def json(self):
        if self._json_error:
            raise self._json_error
        return self._payload

    def raise_for_status(self):
        if self.status_code >= 400:
            request = httpx.Request("POST", "https://openrouter.ai/api/v1/chat/completions")
            response = httpx.Response(self.status_code, request=request)
            raise httpx.HTTPStatusError("status error", request=request, response=response)


def install_client(monkeypatch, factory):
    """factory(attempt_index) -> FakeResponse or raises."""
    calls = {"n": 0}

    class _Client:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

        async def post(self, *args, **kwargs):
            index = calls["n"]
            calls["n"] += 1
            return factory(index)

    async def _no_sleep(_seconds):
        return None

    monkeypatch.setattr(main.httpx, "AsyncClient", _Client)
    monkeypatch.setattr(main.asyncio, "sleep", _no_sleep)
    monkeypatch.setattr(main, "OPENROUTER_API_KEY", "test-openrouter-key")
    return calls


def ok_payload(content="96"):
    return {
        "choices": [{"message": {"content": content}}],
        "usage": {"prompt_tokens": 11, "completion_tokens": 7},
    }


def run(model="test/model:free"):
    return asyncio.run(main.call_chat_completion(model, [{"role": "user", "content": "hi"}]))


def test_missing_api_key_is_infrastructure_error(monkeypatch):
    monkeypatch.setattr(main, "OPENROUTER_API_KEY", "")
    with pytest.raises(main.LLMCallError) as exc:
        run()
    assert exc.value.category == "infrastructure"
    assert exc.value.status_code is None


def test_successful_call_returns_content_and_usage(monkeypatch):
    calls = install_client(monkeypatch, lambda i: FakeResponse(200, ok_payload("The answer is 96.")))
    out = run()
    assert out == {"content": "The answer is 96.", "prompt_tokens": 11, "completion_tokens": 7}
    assert calls["n"] == 1


def test_rate_limit_is_classified_and_retried(monkeypatch):
    calls = install_client(monkeypatch, lambda i: FakeResponse(429, {}))
    with pytest.raises(main.LLMCallError) as exc:
        run()
    assert exc.value.category == "provider_rate_limit"
    assert exc.value.status_code == 429
    assert calls["n"] == 3


def test_rate_limit_then_success_recovers(monkeypatch):
    def factory(i):
        if i == 0:
            return FakeResponse(429, {})
        return FakeResponse(200, ok_payload("ok"))

    calls = install_client(monkeypatch, factory)
    assert run()["content"] == "ok"
    assert calls["n"] == 2


def test_server_error_is_provider_category(monkeypatch):
    install_client(monkeypatch, lambda i: FakeResponse(502, {}))
    with pytest.raises(main.LLMCallError) as exc:
        run()
    assert exc.value.category == "provider"
    assert exc.value.status_code == 502


def test_auth_error_is_provider_and_not_retried(monkeypatch):
    calls = install_client(monkeypatch, lambda i: FakeResponse(401, {}))
    with pytest.raises(main.LLMCallError) as exc:
        run()
    assert exc.value.category == "provider"
    assert exc.value.status_code == 401
    assert calls["n"] == 1


def test_timeout_is_network_category(monkeypatch):
    def factory(i):
        raise httpx.ReadTimeout("slow")

    install_client(monkeypatch, factory)
    with pytest.raises(main.LLMCallError) as exc:
        run()
    assert exc.value.category == "network"


def test_request_error_is_network_category(monkeypatch):
    def factory(i):
        raise httpx.ConnectError("refused")

    install_client(monkeypatch, factory)
    with pytest.raises(main.LLMCallError) as exc:
        run()
    assert exc.value.category == "network"


def test_malformed_provider_body_is_provider_category(monkeypatch):
    install_client(monkeypatch, lambda i: FakeResponse(200, {"unexpected": True}))
    with pytest.raises(main.LLMCallError) as exc:
        run()
    assert exc.value.category == "provider"


def test_non_json_body_is_provider_category(monkeypatch):
    install_client(monkeypatch, lambda i: FakeResponse(200, json_error=ValueError("not json")))
    with pytest.raises(main.LLMCallError) as exc:
        run()
    assert exc.value.category == "provider"


def test_unexpected_local_exception_is_infrastructure(monkeypatch):
    def factory(i):
        raise RuntimeError("boom")

    install_client(monkeypatch, factory)
    with pytest.raises(main.LLMCallError) as exc:
        run()
    assert exc.value.category == "infrastructure"


def test_error_message_is_safe_and_never_contains_api_key(monkeypatch):
    monkeypatch.setattr(main, "OPENROUTER_API_KEY", "sk-or-v1-supersecretvalue123456")
    install_client(monkeypatch, lambda i: FakeResponse(500, {}))
    with pytest.raises(main.LLMCallError) as exc:
        run()
    assert "supersecret" not in str(exc.value)
