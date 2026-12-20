from sudoku_ml.labelling.kind_check import CheckLine, summary

OLD, NEW = "2026-10-01T09:00:00Z", "2026-10-10T09:00:00Z"


def test_summary_covers_the_newest_session_only():
    checks = [
        CheckLine(OLD, "c1", "x", "printed", "handwritten"),
        CheckLine(NEW, "c2", "a", "printed", "printed"),
        CheckLine(NEW, "c2", "b", "printed", "handwritten"),
        CheckLine(NEW, "c2", "c", "handwritten", "handwritten"),
        CheckLine(NEW, "c2", "d", "handwritten", "handwritten"),
    ]
    assert summary(checks) == {
        "n": 4,
        "agreement": 0.75,
        "confusion": {
            "printed": {"printed": 1, "handwritten": 1},
            "handwritten": {"handwritten": 2},
        },
        "date": "2026-10-10",
    }
    assert summary([]) is None
