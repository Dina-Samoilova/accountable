import pytest

from backend.core.auth import initials, person


@pytest.mark.parametrize(
    "email,name,letters",
    [
        ("jane@acme.com", "Jane", "J"),
        ("jane.smith@acme.com", "Jane Smith", "JS"),
        ("mary.ann.jones@acme.com", "Mary Ann Jones", "MJ"),
        ("jean-luc_picard@acme.com", "Jean Luc Picard", "JP"),
        ("JANE.Smith@acme.com", "JANE Smith", "JS"),
        ("ronald.mcDonald@acme.com", "Ronald McDonald", "RM"),
        (".jane..smith.@acme.com", "Jane Smith", "JS"),
        ("émile.zola@acme.com", "Émile Zola", "ÉZ"),
        ("_@acme.com", "_@acme.com", "_"),
    ],
)
def test_names_and_initials_come_from_the_email(email, name, letters):
    assert person(email) == {"name": name, "email": email}
    assert initials(email) == letters


def test_no_email_is_the_sample_data():
    assert person(None) == {"name": "Sample data", "email": None}
