import json
from pathlib import Path

import pytest

from backend.core.errors import RuleError
from backend.crm import rules

CASES = json.loads(
    (Path(__file__).resolve().parents[2] / "shared" / "validation-cases.json").read_text()
)["cases"]
VALIDATORS = {
    "organization": rules.validate_organization,
    "contact": rules.validate_contact,
    "deal": rules.validate_deal,
    "activity": rules.validate_activity,
}


@pytest.mark.parametrize("case", CASES, ids=lambda c: f"{c['type']}: {c['name']}")
def test_shared_validation_cases(case):
    validate = VALIDATORS[case["type"]]
    if case["errors"]:
        with pytest.raises(RuleError) as caught:
            validate(case["input"])
        assert caught.value.errors == case["errors"]
    else:
        validate(case["input"])


def test_name_and_email_keys_ignore_case_and_outer_spaces():
    assert rules.name_key("  Acme CORP ") == "acme corp"
    assert rules.email_key("  Jane@ACME.com ") == "jane@acme.com"
    assert rules.email_key("   ") is None
    assert rules.email_key(None) is None


def test_website_gets_https():
    assert (
        rules.validate_organization({"name": "A", "website": "acme.com"})["website"]
        == "https://acme.com"
    )
    assert (
        rules.validate_organization({"name": "A", "website": "http://acme.com"})["website"]
        == "http://acme.com"
    )
    assert (
        rules.validate_organization({"name": "A", "website": "HTTPS://acme.com"})["website"]
        == "HTTPS://acme.com"
    )


def test_value_and_probability_ranges():
    base = {"name": "A", "organization_id": 1, "stage": "new", "close_date": "2026-01-01"}
    assert rules.validate_deal({**base, "value": 0})["value"] == 0
    assert (
        rules.validate_deal({**base, "value": 100_000_000, "probability": 100})["probability"]
        == 100
    )
    for value in (-1, 100_000_001):
        with pytest.raises(RuleError):
            rules.validate_deal({**base, "value": value})
    for probability in (-1, 101):
        with pytest.raises(RuleError):
            rules.validate_deal({**base, "value": 1, "probability": probability})


def test_half_up_rounding():
    assert rules.whole_dollars_half_up(150) == 2
    assert rules.whole_dollars_half_up(149) == 1
    assert rules.whole_dollars_half_up(250) == 3
    assert rules.whole_dollars_half_up(0) == 0


def test_a_zero_byte_is_dropped_because_postgres_cannot_store_it():
    assert rules.clean("Ac\x00me") == "Acme"
    assert rules.clean("\x00") is None
