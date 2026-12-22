# Research: the Tectonic scan on the 52 research photos (walls only)

Date: 2026-12-17. This record holds the desktop half of the digit bar of TF-46. The corner jitter and the lock-on time
(TF-60) need the reference Android phone. They are open.

Status: the walls are measured. The digits are not. The bar of TF-46 is not decided.

## Result in short

| Question | Answer |
| --- | --- |
| Corrections per scan, digits plus walls | Not measurable. No digit labels exist |
| Share playable after correction | Not measurable. The play gate needs the digits |
| Share with all digits right | Not measurable |
| Wall fixes per scan | 10 fixes over 52 photos, 0.19 per photo, but see the limits below |
| Is the bar met | Not decided. The walls alone are well inside the bar. The digits decide it |

Corrections per scan needs the digit labels. That is the human label task (#342). Do not read the wall
numbers as the digit bar.

## Method

- Set: 52 research photos of Tectonic puzzles, kept outside git (SUD-08, TF-100). No photo, derived image or label of
  them is in the repository.
- Truth: the region labels of the research project. Each of the 52 has the grid size and the regions, status
  "labeled". No label has digits.
- Scanner: `scanBoard` of `mobile/src/scanner/tectonic/scan.ts` with the default settings, the full retry ladder and no
  time budget. OpenCV is opencv.js 4.12, as the Jest tests use it.
- Input: each photo is turned upright and scaled to 2000 px on the long side (the app limit MAX_SIDE) with ffmpeg
  (area filter). The app resizes with Skia, so the pixels differ a little.
- Digit model: not run. Node has no tflite runner here. A stub model returned zero scores. The digits are ignored.
- Wall fix: one edge between two neighbour cells whose thick or thin state differs from the truth. The truth is thick
  when the two cells are in different regions. The count is made only when the scanned grid size equals the true size.
- One run, a one-off script outside the repository. The code is commit `e63e097f`. No scanner code changed.

Machine: Intel Core i7-8750H, 32 GB, Windows 11, Node 26.8.1, Jest. The times are not phone times.

## Results

| Measure | Value |
| --- | --- |
| Scans with `ok: true` | 48 of 52 (92 %) |
| Scans with the right grid size | 49 of 52 |
| Scans with every wall edge right | 46 of 52 (88 %) |
| Wall fixes, photos with the right size | 10 over 49 photos, mean 0.20 |
| Photos with at most 2 wall fixes | 48 of 52 |
| Uncertain edges flagged | 51 over 52 photos, mean 0.98 |
| Wrong edges that were flagged uncertain | 5 of 10 |
| Scan time, median / mean / slowest | 3.6 s / 10.8 s / 79 s |

Photos that need more than a few fixes or fail:

| Photo | Grid | What happened |
| --- | --- | --- |
| 02 | 9 x 7 | Scan ok with confidence 1. 8 wall fixes, 4 of them flagged. The only photo with more than 1 |
| 36 | 14 x 14 | Scan ok, confidence 0.48 (last-resort read). 1 wall fix, flagged |
| 44 | 11 x 4 | Not ok: a region has more than 9 cells. 1 wall fix. The walls are kept, so Fix by hand opens |
| 27 | 20 x 7 | Not ok: fewer than 2 edges measurable. No walls. The player starts from nothing |
| 47 | 8 x 7 | Not ok: fewer than 2 edges measurable. No walls |
| 52 | 8 x 7 | Not ok: no grid found in 0.2 s |

Photos 27, 47 and 52 give no walls. A player would build the whole board by hand. They are not in the 10 wall fixes.
They do cost far more than 2 corrections each.

## What was not measured

- Digit fixes. No digit labels exist. The research project has unchecked draft digits from a Sudoku model run. They are
  not truth, so they are not used.
- The playable share. `checkTectonicPlay` needs the givens. A board with wrong or missing digits cannot pass it.
- The all-right share.
- The phone: corner jitter, lock-on time (TF-60), and the camera path.
- The 15 holdout photos. They have no labels.
- The Skia resize of the app. The ffmpeg resize is a stand-in.

## What this shows

- The wall step is good on this set: 46 of 52 boards have every wall right.
- A wall error is often flagged. 5 of 10 wrong edges are in the uncertain list, so the correction screen shows them first.
- Three photos give no grid or no walls. The cause is not investigated.
- Photo 02 reads with confidence 1 and has 8 wrong walls. The confidence does not see this error. The cause is not
  investigated.
- The scan takes up to 79 s on a laptop with opencv.js. The phone uses native OpenCV. The ladder time on the phone is not measured.
- The bar of TF-46 stays open until the digit labels exist. Run the same set again with the model and the labels, then
  add the digit fixes to these wall fixes.
