"""The kinds of the labelled cells and the newest blind check, for the training model card. It
reads the tables and the journal, never a cell image."""

from collections import Counter
from datetime import UTC, datetime

from sudoku_ml.dataset.data_paths import DataPaths
from sudoku_ml.dataset.tables import DIGIT_FOLDERS
from sudoku_ml.labelling.kind_check import summary
from sudoku_ml.labelling.label_state import LabelState


def read_label_state(paths: DataPaths) -> dict:
    """Raises ValueError when cells.csv is stale."""
    state = LabelState(paths, lambda: datetime.now(UTC))
    state.refresh()
    counts = Counter(state.kinds().get(c) for c, f in state.folder.items() if f in DIGIT_FOLDERS)
    return {
        "printed": counts["printed"],
        "handwritten": counts["handwritten"],
        "unsure": counts["unsure"],
        "check": summary(state.checks),
    }
