"""The blind re-label: the developer labels old cells again. Agreement estimates label quality."""

from dataclasses import dataclass


@dataclass(frozen=True)
class CheckLine:
    t: str
    session: str
    cell: str
    label: str  # the current kind when the check ran
    answer: str  # printed, handwritten or unsure


def summary(checks: list[CheckLine]) -> dict | None:
    """Agreement and confusion of the newest check session. None before the first check."""
    if not checks:
        return None
    newest = [c for c in checks if c.session == checks[-1].session]
    confusion: dict[str, dict[str, int]] = {}
    for c in newest:
        row = confusion.setdefault(c.label, {})
        row[c.answer] = row.get(c.answer, 0) + 1
    agree = sum(c.label == c.answer for c in newest)
    return {
        "n": len(newest),
        "agreement": round(agree / len(newest), 4),
        "confusion": confusion,
        "date": newest[-1].t[:10],
    }
