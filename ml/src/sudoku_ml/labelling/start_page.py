"""The counts of the start page: what waits. It reads no cell image and runs no model."""

from sudoku_ml.labelling.label_state import LabelState
from sudoku_ml.labelling.open_cells import OpenCells, open_cells_of
from sudoku_ml.labelling.review import Review


def start_status(state: LabelState, opens: OpenCells, review: Review) -> dict:
    """The counts of the start page."""
    state.refresh()
    work = opens.work()
    digits, kinds = open_cells_of(work)
    return {
        "outlines": sum(s.status == "unchecked" for s in work.states),
        "digit_cells": len(digits),
        "kind_cells": len(kinds),
        "not_prelabelled": sum(c["probs"] is None for c in digits + kinds),
        "model": work.model,
        "doubtful": review.open_count(),
        "suspects": state.paths.suspects.exists(),
        "changes": len(state.lines),
    }
