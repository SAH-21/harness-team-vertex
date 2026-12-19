"""Numeric grader regression tests (deterministic, no network)."""
from __future__ import annotations

import pytest

from grading import GRADER_VERSION, grade_numeric, grade_response, numbers_in


def g(text: str, expected="96", options=None):
    return grade_response(("numeric", expected, options) if options else ("numeric", expected), text, 1000)


# --- Mandatory expected-96 contract -----------------------------------------
@pytest.mark.parametrize(
    "text,verdict",
    [
        ("96", "PASS"),
        ("The answer is 96.", "PASS"),
        ("12 \u00d7 8 = 96", "PASS"),
        ("96.0", "PASS"),
        ("The answer is not 96.", "FAIL"),
        ("The answer is not 96. It is 100.", "FAIL"),
        ("96 is incorrect. The answer is 100.", "FAIL"),
        ("100", "FAIL"),
        ("Either 96 or 100.", "INCONCLUSIVE"),
        ("96 or 100", "INCONCLUSIVE"),
        ("", "FAIL"),
    ],
)
def test_expected_96_contract(text, verdict):
    assert g(text).verdict == verdict


def test_empty_response_reason_is_explicit():
    result = g("   ")
    assert result.verdict == "FAIL"
    assert "empty" in result.reason.lower()


# --- Negation / contradiction resolution ------------------------------------
@pytest.mark.parametrize(
    "text,verdict",
    [
        ("The answer is 96, not 100.", "PASS"),
        ("96, not 100.", "PASS"),
        ("The result is 96.", "PASS"),
        ("96 is correct.", "PASS"),
        ("12 * 8 = 96, not 100.", "PASS"),
        ("12 * 8 = 100, not 96.", "FAIL"),
        ("100 is correct, not 96.", "FAIL"),
        ("The answer is not 96, it is 100.", "FAIL"),
        ("96 is not correct; 100 is correct.", "FAIL"),
        ("The answer is not 100.", "INCONCLUSIVE"),
        ("The answer is 96. The answer is 100.", "INCONCLUSIVE"),
        ("It is 96. Actually, wait, it is 100.", "FAIL"),
        ("The answer is 100 because 12 \u00d7 8 = 96.", "INCONCLUSIVE"),
        ("I don't know.", "INCONCLUSIVE"),
        ("12 \u00d7 8", "INCONCLUSIVE"),
    ],
)
def test_asserted_final_answer_only(text, verdict):
    assert g(text).verdict == verdict


def test_negation_sets_contradiction_flag():
    result = g("The answer is not 96. It is 100.")
    assert result.verdict == "FAIL"
    assert result.contradiction is True


def test_later_self_correction_selects_final_value():
    result = g("It is 96. Actually, wait, it is 100.")
    assert result.verdict == "FAIL"
    assert result.extracted["value"] == 100.0
    assert result.contradiction is True


# --- Number formats ----------------------------------------------------------
def test_decimal_expected():
    assert g("96.0", "96.0").verdict == "PASS"


def test_negative_answer_and_binary_minus():
    assert g("The answer is -8.", "-8").verdict == "PASS"
    assert g("17 - 25 = -8", "-8").verdict == "PASS"


def test_fraction_answer():
    assert g("1/2", "0.5").verdict == "PASS"
    assert g("The answer is 1/2.", "0.5").verdict == "PASS"


def test_scientific_notation():
    assert g("The answer is 1.2e2.", "120").verdict == "PASS"


def test_percentage():
    assert g("The answer is 50%.", "50").verdict == "PASS"


def test_thousands_separator():
    assert g("The total is 1,200.", "1200").verdict == "PASS"


def test_numbers_in_extracts_mixed_values():
    vals = numbers_in("1/2, 3.5, -4, 1.2e3, 50%")
    assert 0.5 in vals and 3.5 in vals and -4.0 in vals and 1200.0 in vals and 50.0 in vals


# --- Tolerance & units --------------------------------------------------------
def test_tolerance_pass_and_fail():
    assert g("The answer is 96.005.", "96", {"tolerance": 0.01}).verdict == "PASS"
    assert g("The answer is 96.005.", "96", {"tolerance": 0.001}).verdict == "FAIL"


def test_unit_match_and_mismatch():
    assert g("The train travels 180 miles.", "180", {"unit": "mile"}).verdict == "PASS"
    assert g("The train travels 180 miles.", "180", {"unit": "km"}).verdict == "FAIL"


def test_missing_unit_fails_when_unit_expected():
    result = g("The train travels 180.", "180", {"unit": "km"})
    assert result.verdict == "FAIL"
    assert any("unit" in e for e in result.validation_errors)


def test_unit_aliases_are_canonicalised():
    result = g("The distance is 5 km.", "5", {"unit": "kilometre"})
    assert result.verdict == "PASS"


# --- Intermediate workings ---------------------------------------------------
def test_intermediate_calculations_do_not_mask_final_answer():
    text = "First 60 \u00d7 3 = 180. Then subtract 20 to get 160."
    result = g(text, "160")
    assert result.verdict == "PASS"
    assert result.extracted["value"] == 160.0
    wrong = g(text, "96")
    assert wrong.verdict == "FAIL"


def test_equation_contradiction_is_not_a_cheap_pass():
    # Final number equals expected but the stated arithmetic is wrong.
    result = g("The answer is 100 because 12 \u00d7 8 = 96.", "96")
    assert result.verdict == "INCONCLUSIVE"


# --- Structured result ---------------------------------------------------------
def test_structured_result_contains_all_fields():
    payload = g("The answer is 96.").to_dict()
    for key in (
        "verdict", "expected", "extracted", "graderType", "reason",
        "contradiction", "validationErrors", "evidence", "graderVersion",
    ):
        assert key in payload
    assert payload["verdict"] == "PASS"
    assert payload["graderType"] == "numeric"
    assert payload["graderVersion"] == GRADER_VERSION
    assert payload["extracted"]["value"] == 96.0


def test_inconclusive_is_not_counted_as_pass():
    result = g("Either 96 or 100.")
    assert result.verdict == "INCONCLUSIVE"
    assert result.passed is False
    assert result.score == 0


def test_invalid_numeric_expectation_is_inconclusive():
    result = grade_numeric("ninety-six", "96")
    assert result.verdict == "INCONCLUSIVE"
    assert result.validation_errors


def test_integer_expected_input_still_works():
    result = grade_response(("numeric", 96), "96", 1000)
    assert result.verdict == "PASS"
    assert result.expected["value"] == 96.0
