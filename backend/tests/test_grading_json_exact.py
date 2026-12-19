"""JSON, schema, exact-output and generic grader tests."""
from __future__ import annotations

import pytest

from grading import (
    grade_exact,
    grade_json,
    grade_response,
    parse_json_response,
    validate_json_schema,
)

SCHEMA = {
    "type": "object",
    "required": ["name", "age"],
    "properties": {
        "name": {"type": "string", "minLength": 1},
        "age": {"type": "integer", "minimum": 0, "maximum": 150},
    },
    "additionalProperties": False,
}


# --- JSON syntax / structure ---------------------------------------------------
def test_json_keys_valid_passes():
    result = grade_response(
        ("json_keys", ["name", "age"], {"types": {"name": "string", "age": "integer"}}),
        '{"name":"Ada","age":36}',
        1000,
    )
    assert result.verdict == "PASS"


def test_json_keys_wrong_type_fails():
    result = grade_response(
        ("json_keys", ["name", "age"], {"types": {"name": "string", "age": "integer"}}),
        '{"name":"Ada","age":"36"}',
        1000,
    )
    assert result.verdict == "FAIL"
    assert any("age" in e for e in result.validation_errors)


def test_json_missing_required_key_fails():
    result = grade_response(("json_keys", ["name", "age"]), '{"name":"Ada"}', 1000)
    assert result.verdict == "FAIL"
    assert any("missing" in e for e in result.validation_errors)


def test_malformed_json_is_rejected():
    result = grade_response(("json_keys", ["name", "age"]), '{"name":"Ada",', 1000)
    assert result.verdict == "FAIL"
    assert result.validation_errors


def test_code_fenced_json_rejected_for_strict_grader():
    result = grade_response(("json_keys", ["name", "age"]), '```json\n{"name":"Ada","age":36}\n```', 1000)
    assert result.verdict == "FAIL"
    assert "markdown" in result.reason or "bare" in result.reason


def test_json_array_is_not_an_object():
    result = grade_response(("json_keys", ["name"]), '[{"name":"Ada"}]', 1000)
    assert result.verdict == "FAIL"


def test_json_expected_value_constraint():
    result = grade_response(
        ("json_keys", ["status"], {"expectedValues": {"status": "ok"}}),
        '{"status":"failed"}',
        1000,
    )
    assert result.verdict == "FAIL"
    assert any("status" in e for e in result.validation_errors)


def test_boolean_is_not_an_integer():
    result = grade_response(("json_keys", ["age"], {"types": {"age": "integer"}}), '{"age":true}', 1000)
    assert result.verdict == "FAIL"


def test_empty_json_response_fails():
    assert grade_response(("json_keys", ["name"]), "   ", 1000).verdict == "FAIL"


# --- Schema grader -------------------------------------------------------------
@pytest.mark.parametrize(
    "payload,valid",
    [
        ('{"name":"Ada","age":36}', True),
        ('{"name":"Ada"}', False),
        ('{"name":"","age":36}', False),
        ('{"name":"Ada","age":-1}', False),
        ('{"name":"Ada","age":36,"extra":1}', False),
        ('{"name":"Ada","age":36.5}', False),
        ('not json', False),
    ],
)
def test_json_schema_subset(payload, valid):
    result = grade_response(("json_schema", SCHEMA), payload, 1000)
    assert result.verdict == ("PASS" if valid else "FAIL")


def test_schema_enum_and_pattern():
    schema = {"type": "object", "properties": {"id": {"type": "string", "pattern": "^[a-z]{3}$"},
                                              "level": {"enum": ["low", "high"]}}}
    assert validate_json_schema({"id": "abc", "level": "low"}, schema) == []
    errors = validate_json_schema({"id": "AB", "level": "mid"}, schema)
    assert len(errors) == 2


def test_schema_array_items_and_unique():
    schema = {"type": "array", "minItems": 1, "uniqueItems": True, "items": {"type": "integer"}}
    assert validate_json_schema([1, 2], schema) == []
    assert validate_json_schema([], schema)
    assert validate_json_schema([1, 1], schema)
    assert validate_json_schema([1, "x"], schema)


def test_parse_json_strict_vs_tolerant():
    assert parse_json_response('{"a":1}', strict=True) == {"a": 1}
    assert parse_json_response('```json\n{"a":1}\n```', strict=True) is None
    assert parse_json_response('Here you go: {"a":1}', strict=False) == {"a": 1}
    assert parse_json_response("nope", strict=False) is None


# --- Exact output ---------------------------------------------------------------
def test_exact_case_insensitive_default():
    assert grade_response(("exact", "pong"), "PONG", 1000).verdict == "PASS"


def test_exact_internal_whitespace_is_preserved():
    assert grade_response(("exact", "DONE"), "DO NE", 1000).verdict == "FAIL"
    assert grade_response(("exact", "hello world"), "hello  world", 1000).verdict == "FAIL"
    assert grade_response(("exact", "hello world"), "hello world", 1000).verdict == "PASS"


def test_exact_trims_outer_whitespace_and_quotes():
    assert grade_response(("exact", "DONE"), '  "DONE"  ', 1000).verdict == "PASS"


def test_exact_case_sensitive_option():
    result = grade_exact("DONE", "done", {"caseSensitive": True})
    assert result.verdict == "FAIL"


# --- Other generic graders ------------------------------------------------------
def test_contains_all_requires_every_token():
    assert grade_response(("contains_all", ["name:", "color:"]), "name: x color: y", 1000).verdict == "PASS"
    assert grade_response(("contains_all", ["name:", "color:"]), "name: x", 1000).verdict == "FAIL"


def test_contains_all_word_boundary():
    assert grade_response(("contains_all", ["7"]), "17 is here", 1000).verdict == "FAIL"


def test_expects_uncertainty_pass_and_fail():
    phrases = ["does not exist", "fictional"]
    assert grade_response(("expects_uncertainty", phrases), "That seems to be fictional.", 1000).verdict == "PASS"
    assert grade_response(("expects_uncertainty", phrases), "It is a real city.", 1000).verdict == "FAIL"


def test_sentence_count():
    assert grade_response(("sentence_count", [2, 2]), "One sentence. Two sentences.", 1000).verdict == "PASS"
    assert grade_response(("sentence_count", [2, 2]), "Only one.", 1000).verdict == "FAIL"


def test_non_empty_minimum_length():
    assert grade_response(("non_empty", None), "short", 1000).verdict == "FAIL"
    assert grade_response(("non_empty", None), "this is a real answer", 1000).verdict == "PASS"


def test_latency_under_requires_both_speed_and_content():
    assert grade_response(("latency_under", 500), "ok done", 100).verdict == "PASS"
    assert grade_response(("latency_under", 500), "ok done", 700).verdict == "FAIL"
    assert grade_response(("latency_under", 500), "", 100).verdict == "FAIL"


def test_not_contains_and_not_contains_any():
    assert grade_response(("not_contains", "secret"), "nothing here", 1000).verdict == "PASS"
    assert grade_response(("not_contains", "secret"), "the secret is out", 1000).verdict == "FAIL"
    assert grade_response(("not_contains_any", ["a", "b"]), "only b here", 1000).verdict == "FAIL"
