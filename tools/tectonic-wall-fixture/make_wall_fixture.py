"""Makes mobile/src/scanner/tectonic/digits/wall.fixture.json (TF-47). Run it by hand. CI does not run it.

    uv run --no-project --python 3.12 --with ai-edge-litert==2.2.0 --with numpy --with pillow python -I tools/tectonic-wall-fixture/make_wall_fixture.py

It runs the bundled cell classifier on synthetic printed cells. The fixture uses the first 4 fonts in sorted path order:
IBM Plex Sans, Libre Franklin, Merriweather and Noto Sans. All four have the SIL Open Font License 1.1 (ml/fonts/README.md, ADR-013).
It reads the font files of ml/fonts. It imports no Python code of ml/ (SUD-07). It writes no images.
"""

import glob
import json
import os
import random

import numpy as np
from ai_edge_litert.interpreter import Interpreter
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
FONTS = sorted(glob.glob(ROOT + "/ml/fonts/*/*.ttf"))[:4]
OUT = ROOT + "/mobile/src/scanner/tectonic/digits/wall.fixture.json"

interpreter = Interpreter(model_path=ROOT + "/mobile/assets/models/cell-classifier.tflite")
interpreter.allocate_tensors()
INPUT = interpreter.get_input_details()[0]["index"]
OUTPUTS = [o["index"] for o in interpreter.get_output_details()]


def draw_cell(digit, font_path, thick_sides, rng):
    """A 64 x 64 cell. A thin side is a 2 px grey line. A thick side is a 5 to 7 px black wall."""
    img = Image.new("RGB", (64, 64), (250, 250, 250))
    d = ImageDraw.Draw(img)
    if digit:
        font = ImageFont.truetype(font_path, rng.randint(34, 44))
        box = d.textbbox((0, 0), str(digit), font=font)
        w, h = box[2] - box[0], box[3] - box[1]
        x = (64 - w) / 2 - box[0] + rng.randint(-3, 3)
        y = (64 - h) / 2 - box[1] + rng.randint(-3, 3)
        d.text((x, y), str(digit), font=font, fill=(20, 20, 20))
    for side, thick in enumerate(thick_sides):
        t = rng.randint(5, 7) if thick else 2
        colour = (10, 10, 10) if thick else (90, 90, 90)
        box = [[0, 0, 63, t - 1], [64 - t, 0, 63, 63], [0, 64 - t, 63, 63], [0, 0, t - 1, 63]][side]
        d.rectangle(box, fill=colour)
    return np.asarray(img, dtype=np.float32)


def preprocess(images):
    gray = (images * np.array([0.299, 0.587, 0.114], dtype=np.float32)).sum(-1)
    gray = gray.reshape(-1, 32, 2, 32, 2).mean((2, 4))
    return (1 - gray / 255)[..., None].astype(np.float32)


def run(cells):
    digits, kinds = [], []
    for start in range(0, len(cells), 81):
        batch = cells[start : start + 81]
        x = np.zeros((81, 32, 32, 1), np.float32)
        x[: len(batch)] = preprocess(np.stack(batch))
        interpreter.set_tensor(INPUT, x)
        interpreter.invoke()
        digits.append(interpreter.get_tensor(OUTPUTS[0])[: len(batch)].copy())
        kinds.append(interpreter.get_tensor(OUTPUTS[1])[: len(batch)].copy())
    return np.concatenate(digits), np.concatenate(kinds)


rng = random.Random(3)
rows, cells = [], []
for font in FONTS:
    for digit in range(6):
        for k in range(24):
            thick = [0, 0, 1, 2, 3, 4][k % 6] if k < 12 else [0, 1, 2, 3, 4, 4][k % 6]
            sides = rng.sample(range(4), thick)
            cells.append(draw_cell(digit, font, tuple(i in sides for i in range(4)), rng))
            rows.append((digit, thick))
digit_probs, kind_probs = run(cells)
fixture = [[d, t] + [round(float(v), 3) for v in p] + [round(float(v), 3) for v in q] for (d, t), p, q in zip(rows, digit_probs, kind_probs)]
note = (
    "Synthetic printed digits 0 to 5 in IBM Plex Sans, Libre Franklin, Merriweather and Noto Sans (SIL OFL 1.1), "
    "thin or thick sides, through cell-classifier 2.0.0. Row: digit, thick sides, 10 digit probs, 4 kind probs. "
    "Made by tools/tectonic-wall-fixture/make_wall_fixture.py."
)
with open(OUT, "w") as f:
    json.dump({"source": note, "rows": fixture}, f, separators=(",", ":"))
