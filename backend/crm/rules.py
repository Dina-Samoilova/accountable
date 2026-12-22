"""Saving rules, keys and stage constants. Pure functions, no database."""

import re
from datetime import date

from backend.core.errors import RuleError

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES = ["won", "lost"]
STAGE_LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
DEFAULT_PROBABILITY = {
    "new": 5,
    "qualified": 20,
    "proposal": 50,
    "negotiation": 70,
    "won": 100,
    "lost": 0,
}

STATUSES = ["lead", "qualified", "customer"]
STATUS_LABELS = {"lead": "Lead", "qualified": "Qualified", "customer": "Customer"}
LOGGED_KINDS = ["note", "call", "email"]
AUTOMATIC_KINDS = ["stage_change", "status_change", "deleted_link"]

MAX_VALUE = 100_000_000

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_WEBSITE_RE = re.compile(r"^(https?://)?[^\s/@:]+\.[^\s/@:]+(:\d+)?(/\S*)?$", re.IGNORECASE)


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def clean(value) -> str | None:
    """Trim text; blank becomes None. Zero bytes go, because Postgres can't store them."""
    if value is None:
        return None
    text = str(value).replace("\x00", "").strip()
    return text or None


def name_key(name: str) -> str:
    return name.strip().lower()


def email_key(email: str | None) -> str | None:
    text = clean(email)
    return text.lower() if text else None


def normalize_website(value: str) -> str:
    return value if re.match(r"^https?://", value, re.IGNORECASE) else f"https://{value}"


def parse_date(value) -> date | None:
    """Accepts a date or an ISO string. Raises ValueError when it isn't one."""
    if value is None or value == "":
        return None
    if isinstance(value, date):
        return value
    text = str(value).strip()
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", text):
        raise ValueError(text)
    return date.fromisoformat(text)


def _date_field(data: dict, field: str, errors: dict, message: str) -> date | None:
    try:
        return parse_date(data.get(field))
    except ValueError:
        errors[field] = message
        return None


def _whole_number(value) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def validate_organization(data: dict) -> dict:
    errors: dict[str, str] = {}
    name = clean(data.get("name"))
    if not name:
        errors["name"] = "Add a name"
    website = clean(data.get("website"))
    if website:
        if _WEBSITE_RE.match(website):
            website = normalize_website(website)
        else:
            errors["website"] = "Enter a website like example.com"
    if errors:
        raise RuleError(errors)
    return {
        "name": name,
        "website": website,
        "industry": clean(data.get("industry")),
        "notes": clean(data.get("notes")),
    }


def validate_contact(data: dict) -> dict:
    errors: dict[str, str] = {}
    name = clean(data.get("name"))
    if not name:
        errors["name"] = "Add a name"
    status = data.get("status")
    if status not in STATUSES:
        errors["status"] = "Pick a status"
    email = clean(data.get("email"))
    phone = clean(data.get("phone"))
    if email:
        if not _EMAIL_RE.match(email):
            errors["email"] = "Enter a valid email like name@example.com"
    elif not phone:
        errors["email"] = "Add an email or a phone number"
    if errors:
        raise RuleError(errors)
    return {
        "name": name,
        "email": email,
        "phone": phone,
        "job_title": clean(data.get("job_title")),
        "organization_id": data.get("organization_id"),
        "status": status,
    }


def validate_deal(data: dict) -> dict:
    """Form-level rules. `data` is the whole deal as it would be saved."""
    errors: dict[str, str] = {}
    name = clean(data.get("name"))
    if not name:
        errors["name"] = "Add a name"
    if data.get("organization_id") is None:
        errors["organization_id"] = "Pick an organization"
    stage = data.get("stage")
    if stage not in STAGES:
        errors["stage"] = "Pick a stage"
    value = data.get("value")
    if value is None or value == "":
        errors["value"] = "Add a value"
    elif not _whole_number(value):
        errors["value"] = "Enter a whole number"
    elif value < 0 or value > MAX_VALUE:
        errors["value"] = "Value must be between $0 and $100,000,000"
    probability = data.get("probability")
    if probability is not None:
        if not _whole_number(probability):
            errors["probability"] = "Enter a whole number"
        elif probability < 0 or probability > 100:
            errors["probability"] = "Probability must be between 0 and 100"
    close_date = _date_field(data, "close_date", errors, "Enter a valid date")
    if "close_date" not in errors and close_date is None and stage in OPEN_STAGES:
        errors["close_date"] = "Add an expected close date"
    if errors:
        raise RuleError(errors)
    return {
        "name": name,
        "organization_id": data.get("organization_id"),
        "contact_id": data.get("contact_id"),
        "stage": stage,
        "value": value,
        "probability": probability,
        "close_date": close_date,
    }


def validate_activity(data: dict) -> dict:
    errors: dict[str, str] = {}
    kind = data.get("kind")
    if kind not in LOGGED_KINDS:
        errors["kind"] = "Pick a type"
    description = clean(data.get("description"))
    if not description:
        errors["description"] = "Add a description"
    when = _date_field(data, "date", errors, "Enter a valid date")
    if "date" not in errors and when is None:
        errors["date"] = "Add a date"
    follow_up = _date_field(data, "follow_up_date", errors, "Enter a valid date")
    contact_id, deal_id = data.get("contact_id"), data.get("deal_id")
    if contact_id is None and deal_id is None:
        errors["contact_id"] = "Pick a contact or a deal"
    elif contact_id is not None and deal_id is not None:
        errors["contact_id"] = "Pick either a contact or a deal, not both"
    done = bool(data.get("done"))
    if done and follow_up is None and "follow_up_date" not in errors:
        errors["done"] = "Add a follow-up date first"
    if errors:
        raise RuleError(errors)
    return {
        "kind": kind,
        "description": description,
        "date": when,
        "follow_up_date": follow_up,
        "contact_id": contact_id,
        "deal_id": deal_id,
        "done": done,
    }


def whole_dollars_half_up(numerator: int, denominator: int = 100) -> int:
    """Integer division rounded half up (for expected revenue)."""
    return (numerator * 2 + denominator) // (denominator * 2)
