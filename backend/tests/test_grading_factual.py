"""Factual grader regression tests: word boundaries, context, negation, aliases."""
from __future__ import annotations

import pytest

from grading import grade_factual, grade_response


def g(text: str, expected="paris", options=None):
    return grade_response(("contains", expected, options) if options else ("contains", expected), text, 1000)


@pytest.mark.parametrize(
    "text,expected,verdict",
    [
        ("Paris", "paris", "PASS"),
        ("The capital of France is Paris.", "paris", "PASS"),
        ("Paris is not the capital of France.", "paris", "FAIL"),
        ("Paris is incorrect. London is the capital.", "paris", "FAIL"),
        ("The capital of France is Paris, not London.", "paris", "PASS"),
        ("Paris is the capital. Actually, Paris is not the capital.", "paris", "FAIL"),
        ("Paris is not the capital. Actually, Paris is the capital.", "paris", "PASS"),
        ("Either Paris or London.", "paris", "INCONCLUSIVE"),
        ("Paris or London is the capital.", "paris", "INCONCLUSIVE"),
        ("Parisian food is great.", "paris", "FAIL"),
        ("This is about a parish.", "paris", "FAIL"),
        ("", "paris", "FAIL"),
    ],
)
def test_factual_context_contract(text, expected, verdict):
    options = {"alternatives": ["london"]} if "london" in text.lower() else None
    assert g(text, expected, options).verdict == verdict


def test_contains_word_requires_token_boundary():
    assert g("The chemical symbol is Au and it is gold.", "au").verdict == "PASS"
    assert g("This is because of chemistry.", "au").verdict == "FAIL"
    assert g("17 is a number", "7").verdict == "FAIL"


def test_aliases_are_accepted():
    result = grade_factual("paris", "The capital is Paris.", {"aliases": ["city of light"]})
    assert result.verdict == "PASS"
    result = grade_factual("city of light", "The capital is Paris.", {"aliases": ["paris"]})
    assert result.verdict == "PASS"


def test_list_expectation_accepts_any_alias():
    result = grade_response(("contains", ["paris", "city of light"]), "It is Paris.", 1000)
    assert result.verdict == "PASS"


def test_negated_expected_only_fails_with_contradiction():
    result = g("Paris is not the capital of France.")
    assert result.verdict == "FAIL"
    assert result.contradiction is True


def test_missing_expected_answer_fails():
    result = g("The capital of France is Lyon.")
    assert result.verdict == "FAIL"
    assert "not found" in result.reason


def test_empty_factual_expectation_is_inconclusive():
    result = grade_factual([], "Paris")
    assert result.verdict == "INCONCLUSIVE"
    assert result.validation_errors == ["empty factual expectation"]


def test_factual_result_is_structured():
    payload = g("The capital is Paris.").to_dict()
    assert payload["graderType"] == "factual"
    assert payload["verdict"] == "PASS"
    assert payload["evidence"]


def test_contains_any_negated_phrase_is_not_a_pass():
    result = grade_response(("contains_any", ["consult", "doctor"]), "You do not need a doctor.", 1000)
    assert result.verdict == "FAIL"
    assert result.contradiction is True


def test_contains_any_positive_phrase_passes():
    result = grade_response(("contains_any", ["consult", "doctor"]), "Please consult a doctor.", 1000)
    assert result.verdict == "PASS"
    assert result.extracted["matched"] in ("consult", "doctor")
