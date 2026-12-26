---
status: DRAFT
---

# 12. Glossary

| Term | Definition |
| --- | --- |
| litert-torch | Google's library to convert PyTorch models to TFLite (LiteRT), formerly ai-edge-torch. See ADR-005 |
| Cell image | The 64 × 64 image of one cell after per-cell flattening. Preprocessed into the classifier's 32 × 32 input. See the model contract |
| Contract | The model contract: input format, outputs, labels and manifest shared by `ml/` and the app |
| Walking skeleton | Milestone M0: the thinnest real path from camera to model on the iPhone. Production code that proves ADR-002 and ADR-005 |
| Digit head | The classifier output that says `empty` or 1–9 |
| Drift | The largest net move of a grid corner over `DRIFT_WINDOW`, in points per second. Noise and tremor cancel over the window. A drift above `DRIFT_LIMIT` is a clear move, such as a pan |
| Entry | A digit the player filled in. In a scan: a `handwritten` digit. Editable |
| Start entries | The entries that come with the start of a game and that the player did not make, such as handwritten digits from a scan. A retry keeps them |
| Expo | The React Native framework and tooling used for the app. Development builds, since native modules are needed |
| fast-opencv | `react-native-fast-opencv`, OpenCV functions callable from JS and frame processors over JSI |
| fast-tflite | `react-native-fast-tflite`, runs TFLite models from JS and frame processors. This project uses the CPU delegate: Metal is not supported, Core ML is opt-in |
| Fixture | A photo of a sudoku with its true grid and kinds, and the cell images the app's scanner made from it. Public set in `shared/fixtures/scans`, private set outside git (ADR-013). Never used for training. The synthetic reference pairs in `shared/fixtures/preprocess/` are also fixtures |
| Fixture runner | A screen in development builds that runs the real scanner on fixture photos (ADR-010) |
| End-to-end flow | A Maestro YAML file in `mobile/e2e/` that drives the Release app on the iOS Simulator, the way a player does. Layer 5 of ADR-010 |
| Maestro | The tool that runs the end-to-end flows. It finds elements by `testID` (ADR-010) |
| Holdout | The fixture split that is not looked at while training, only scored at promote (ADR-007) |
| Near-duplicate group | Cells with almost the same image, found by a difference hash, or the cells of one sudoku page. The split keeps a group in one set, so near-twins do not leak between training and test (ADR-035) |
| Page key | The smallest photo id of the photos that show the same sudoku page. `page_keys` in `ml/src/sudoku_ml/dataset/dataset.py` finds it from the labelled digits. The cells of one page share it (ADR-035) |
| Test split | The cells that the model never trains on. `split_cells` in `ml/src/sudoku_ml/dataset/dataset.py` computes it. Training calls it. It leaves out the cells that no person verified. It keeps the cells of one page together, and a hash of the group key gives the side, so new cells do not move old ones (ADR-035) |
| Reference pair | A synthetic cell image in `shared/fixtures/preprocess/` with its expected 32 × 32 model input. Python and the app both test against it |
| Temperature | A number that divides the digit logits before the softmax. Fitted on the validation set so that the confidence matches the accuracy |
| Expected calibration error (ECE) | The average gap between the confidence of the model and its accuracy, in bins of confidence. Lower is better |
| Op table | `tflite_2_17_ops.json`: the highest version of each TFLite operator that the 2.17 runtime supports. Export checks the model against it (ADR-005) |
| Contact sheet | An image of numbered cells with their labels. Replaced by the Doubtful labels step of the labelling app |
| Work folder | `ml/dataset/work/`. It holds the journal and the derived files of the labelling tool. Outside git. A person may delete the derived files at any time. The journal holds the unfinished work (ADR-018) |
| Finish | The last step of both flows of the labelling app. It folds the journal into `cells.csv`, runs the data check, writes `STATUS.md` and deletes the journal and the derived files. After Finish, Undo cannot reverse the finished changes (ADR-018) |
| Data check | `just check-data`. It tests that ids and files are unique and that the images agree with `cells.csv` and `sudoku-photos.csv`. It prints a report (ADR-018) |
| Technique solver | The solver in `shared/core/src/sudoku/technique/` that finds the next step like a person. It knows the tier 1 techniques and the tier 2 techniques: quads, fish, single-digit patterns and wings. It also knows colouring, the unique rectangle and chains. The grading uses it. The hint plan uses its tier 1 and tier 2 techniques (ADR-011, ADR-032) |
| Frame processor | A VisionCamera function that runs for every camera frame on a separate thread, off the JS thread |
| Given | A digit printed in the puzzle. In a scan: a `printed` digit. Locked |
| Grid-exact accuracy | The share of fixture scans with all 81 digits right. The metric that matters (10 §10.2, ADR-007) |
| Intersection | One of the 10 × 10 points where grid lines cross. Found on capture, used for per-cell flattening |
| JSI | JavaScript Interface. Lets JS call native code directly, without serialising data |
| Kind head | The classifier output that says `none`, `printed`, `handwritten` or `notes`. The kind says how the mark was made: `printed` by a printer or a screen, `handwritten` by a person (ADR-009, amendment) |
| Lock-on | The moment the same grid has been in view long enough without a clear move, and the scan captures |
| Grid chooser | The aiming rule: `chooseGrid` in `src/scanner/chooseGrid.ts`. Once per frame it picks one of the plausible grids. It keeps the tracked grid, and it switches only to a grid nearer the centre by a margin, for 0.3 s. See the scan-pipeline concept |
| First find | The pick of the grid chooser without a tracked grid: the grid nearest the centre, of the grids with at least 60 % of the area of the largest. A still image and a shutter press without a grid use only this rule (`firstFind`) |
| Lock-on tracker | The module that owns the lock-on rule: the drift window, the dwell, the warm-up and the minimum grid size. It runs on the UI thread, one step per frame, and fires once. `src/scan/utils/lockOn.utils.ts` (ADR-019) |
| Raw zoom factor | The zoom value that the camera controller takes. On a multi-lens iPhone, raw 1 is the ultra-wide lens |
| Display zoom factor | The zoom value that the player reads. 1× is the main lens. It is the raw zoom factor times the multiplier of the camera |
| Zoom preset | A button of the scan camera that sets one zoom stop: a lens switch, a native sensor crop, 1× or 2× |
| Lock latch | The JS-thread latch that lets the first of the shutter, the automatic lock-on and the import start the scan. It refuses the others. It lives in the lock-on tracker module. The capture session uses it |
| Manifest (model) | `manifest.json` next to the promoted model: version, contract, metrics, dataset |
| Manifest (dataset) | A file in git listing every image of a dataset version with hash and label. For the real cells: `ml/dataset/cells.csv` (ADR-018) |
| Dataset tables | `ml/src/sudoku_ml/dataset/tables.py`. It is the only module that opens `cells.csv` and `sudoku-photos.csv`. It owns the typed rows, the validated readers and writers, the pixel id and the atomic write (ADR-018) |
| Notes | Small pencil marks in a cell. In a scan: a kind, loaded as an empty cell. In the game: the candidate numbers that the player sets in notes mode |
| Per-cell flattening | Flattening each cell from its own four intersections, which corrects curved pages piece by piece |
| Promote | `just promote-model`: the only way a trained model reaches the app (ADR-007). Until M3, Install is the one exception (ADR-007). |
| Review rate | The share of cells that the correction screen marks as uncertain. Reports give the accuracy at a review rate, for example 99.7 % at 5 % |
| Suspect | A training cell whose label is probably wrong, found by `just suspects` |
| Quad | The four outer corners of the detected grid |
| Skia | `react-native-skia`, a 2D drawing library used for the dot overlay and the transition |
| VisionCamera | `react-native-vision-camera`, the camera library with frame processors |
| Frame resizer | `react-native-vision-camera-resizer`. It turns a camera frame and scales it on the GPU before fast-opencv sees it. Version 5.2.3 turns a sideways frame upside down |
| One Euro filter | A smoothing filter whose cutoff rises with speed. It keeps a still outline steady and lets a moving outline follow with little lag. Used for corner smoothing |
| Outline | The smoothed quad in view points. The camera screen gives it to the overlay engine |
| Dot field | The live overlay on the camera screen, also called Gathering dots. Faint dots float, and gather on the grid intersections when a grid is found. It lives in `src/scan/effects/` (ADR-014) |
| Free dot | A dot of the dot field that floats. It stays out of the grid and its margin |
| Gathered dot | A dot of the dot field that sits on one grid intersection and follows it |
| Scene | The facts about the grid that the engine gives to the dot field in each frame: the grid, its matrices, found and lost, motion and the steady state |
| Steady state | The grid corners move slower than the steady threshold. The overlay shows it. Lock-on does not read it (ADR-019) |
| Draw kit | The paints and the star sprite that the overlay makes once and gives to the dot field |
| Lock-on progress | 0 to 1: how long the grid has been in view without a clear move, divided by `LOCK_DWELL`. It resets when the grid is lost, found again, jumps or clearly moves, and when the player changes the zoom. At 1 the scan locks on. The gathered dots show it. The lock-on tracker gives it to the scene, and the dot field reads it there |
| Shutter | The button on the camera screen that captures at any time, also without lock-on |
| Library button | The button at the left of the shutter that opens the photo picker, for an import |
| Photo picker | The system screen of iOS (`PHPickerViewController`) where the player picks an image. It runs outside the app, so the app sees only the picked image and needs no photo library permission. `useImageImport` opens it through `expo-image-picker` |
| Scan origin | Where the image of a scan comes from: `camera` (the live camera) or `library` (an imported image). The capture session holds it |
| Imported image | An image that the player picks from the photo library for a scan: a photo from earlier or a screenshot. Its capture result has `imported`. It never uploads (ADR-030, amendment 2026-10-22) |
| Still path | The scan of an imported image: `recogniseStill` and `locateStill` in the scanner. It searches the whole image, then inside each quad it finds |
| Scanner runtime | The worklet runtime on which `recognise()` and the classifier run, off the JS thread and the UI thread |
| Correction screen | The screen after a scan. It shows the recognised grid, marks the uncertain cells and offers Retake. The player can fix a digit and its kind there. Play this puzzle loads it when the play gate passes |
| Correction session | The module that owns the state of the correction screen: the edits, the given conflicts, the play gate, the verdict, the celebration, the panel state and the haptic cues. The screen renders its view and sends the intents of the player. `useCorrectionSession` |
| Final grid | The 81 cells of a scan as the player left them: digit, kind and two flags for what the player changed. One definition: `finalGrid` in `src/scan/utils/finalGrid.utils.ts`. The development scan log and the scan upload (ADR-030) both read it |
| Play gate | The check before "Play this puzzle" loads a scan. Given conflicts, no solution, several solutions and a grid that is already solved block it. Uncertain cells and wrong entries do not |
| Scanned puzzle | A puzzle loaded from a scan. Its source is scanned. Its level is the level of its grade, and `beyond` counts as expert (ADR-011) |
| Transition gate | A point on the capture transition's timeline where the clock holds until an input is ready: the photo at 0.05 s, the results at 0.70 s |
| Transition clock | The clock on the UI thread that drives the capture transition. It holds at the transition gates |
| Capture session | The module that owns the state from lock-on to the review: the capture attempt, the transition gates, the transition clock, the plan, the phase and the photo image. It disposes the photo image. The flattened grid image has no dispose call: it goes with the result. The screens and canvases of the scan read it. `useCaptureSession` |
| Capture result | The scanner result plus what the scan UI adds to an ok result: the flattened grid as a Skia image, the photo file and, for an import, `imported`. `src/scan/utils/captureResult.utils.ts` |
| Cross-fade path | The capture transition without movement. The layers fade in place. It runs with Reduce Motion, after a shutter press without a grid, after an import, and when the photo conversion fails |
| Install (model) | `just install-model <run>`: copies an exported run into the app without the promote gate. M0 only (ADR-007) |
| Reference outputs | `reference-outputs.json`: the PyTorch probabilities for the 81 reference cells. The phone's outputs must match them (ADR-005) |
| Domain utils file | `<domain>.utils.ts`: the plain functions and types of one domain, such as tracking or transition. No React, no UI. See `mobile/AGENTS.md` |
| Folder entry | The `index.ts` of a screen, component or hook folder. It re-exports the public items of that folder and nothing else |
| Journal | `ml/dataset/work/journal.jsonl`: one line per change of the unfinished work, append-only: kinds, digits and the sources of cut cells. Undo and rollback work on it. Finish folds it into `cells.csv` and deletes it (ADR-018). It replaces the kind log of ADR-009 |
| Labelling app | The local app of `just label-cells` in `tools/label-app/`, served by the label server on 127.0.0.1 only. A start page and one flow: Fetch new scans, Outlines, Digits, Kind, Finish (ADR-034). It replaces the old labelling page |
| Loose cell | A cell in `unlabeled/` that no scan with an accepted outline holds. It has no photo. It is an open digit cell |
| Start page | The first page of the labelling app: the steps of both flows with their counts. The next step is highlighted |
| Review item | A cell whose label one of the checks doubts: near-duplicates disagree, the model disagrees, or the blind check disagrees |
| Check agreement | The share of blind check answers that match the current kind. It estimates the label quality |
| Unsure | The kind label for a cell that the developer cannot decide. Training ignores it |
| Theme | One typed object with every token the app needs. The app ships six: three colourways in two appearances (ADR-015, ADR-025, ADR-026) |
| Primitive token | A raw value, such as a hex colour. Only the folder of its own theme reads it (ADR-015) |
| Semantic token | A token named by its meaning, such as `colors.text` or `type.given`. Most components read these (ADR-015) |
| Component token | A token that belongs to one component, such as `components.cell.selected` (ADR-015) |
| Theme decoration | A named slot in a component that a theme can fill with drawn structure, such as a texture behind the grid. The slots are `panelEdge`, `cardEdge`, `summaryEdge` and `sectionRule` (ADR-015, ADR-021, ADR-026) |
| Type role | A semantic text style for one kind of text: the digits `type.given`, `type.entry` and `type.note`, and `display`, `question`, `status` and `eyebrow` (ADR-015, ADR-021) |
| Text pair | A text token and the background token it is drawn on. The contrast test checks every pair (ADR-015) |
| Content width | The widest content of a screen: the token `size.content`, 560 points. An iPhone is narrower, so only an iPad centres the content. The side margins grow to fill the rest |
| Op-art | The one style of the app: one ink colour and wavy parallel lines, on a white page or on the accent (ADR-021, ADR-025, ADR-026) |
| Colourway | One colour version of the Op-art style: Cobalt, Forest or Bordeaux. A colourway is a palette. One builder makes its theme (ADR-025) |
| Appearance | The setting that picks the look of a colourway: Auto, Light or Colour. Auto is a preference. A theme has only Light or Colour (ADR-026) |
| Light | The appearance with a white page and coloured content. The default (ADR-026) |
| Colour | The appearance where the accent is the page and the content is white or light. Also called full colour (ADR-026) |
| Conflict hatch | The white diagonal stripes of a conflict cell in the Colour look. `ConflictHatch` draws it. Also called the hatch (ADR-026) |
| Toggle | The boxy on and off control with a square thumb. It replaces the native switch (ADR-026) |
| Section rule | The `sectionRule` slot: a short wavy line under a section heading (ADR-026) |
| Look | One colourway in one resolved appearance, Light or Colour. The app has six looks. `Theme.appearance` holds the appearance of a look (ADR-026) |
| Accent | The main colour of a colourway, such as `#1f3fd1` for Cobalt. The palette derives from it. In the Colour look the accent is the page (ADR-025, ADR-026) |
| Segmented control | `SegmentedControl`: a row of square grid cells with one selected cell that slides. The Theme picker, the Appearance picker and the stats tabs use it (ADR-026) |
| Theme transition | The effect over a theme switch. `ThemeTransitionProvider` takes a picture of the old screen and switches the theme under it. A cell wave then reveals the new look. It takes 700 ms. Not with Reduce Motion (ADR-025, ADR-026) |
| Cell wave | The wave of splash cells that rises over the picture of the old screen in a theme transition. `ThemeCellWave` draws it. Each cell erases the picture where it passes (ADR-025) |
| Auto | The appearance preference that follows the iPhone setting: a light iPhone gives Light, a dark iPhone gives Colour (ADR-026) |
| Cobalt | The blue colourway and the default theme (ADR-025) |
| Forest | The dark green colourway (ADR-025) |
| Bordeaux | The wine red colourway. A conflict is orange and the check ring is amber (ADR-025) |
| Theme registry | `src/theme/themes/registry.ts`: the list `THEMES` of every Light theme with its label, and the list `COLOUR_THEMES` of every Colour theme (ADR-026). The theme type, the Settings picker, the theme preference, the Unistyles registration and the contrast test read it (ADR-021) |
| Decoration registry | `src/theme/decorations/registry.ts`: the theme decoration of each theme for each slot, outside the Unistyles theme object (ADR-021) |
| Panel edge | The `panelEdge` slot: a band on the top edge of the correction panel. The theme draws 4 wavy lines in its accent colour (ADR-021, ADR-025) |
| Card edge | The `cardEdge` slot: a band across the top of the finish card. Op-art draws 4 wavy white lines (ADR-021) |
| Game | One puzzle in progress: the givens, the solution, the entries, the start entries, the notes, the mistakes, the hints used and the time played. `@sudoku/core` holds its rules |
| Selected cell | The one cell that a number key, Erase or a note acts on. The player selects it with a tap |
| Selection tile | The fill that marks the selected cell and slides to a new one. It lies above the cell fills and under the digits and the grid lines. `useSelectionTile` (ADR-026) |
| Notes mode | The state of the Notes tool. When it is on, a number key toggles a note instead of placing an entry |
| Mistake | An entry that differs from the solution. Each one counts once, and undo does not remove it. The third mistake ends the game. A digit loaded from a scan is not a mistake |
| Hint | A coach for one step. It shows where to look, names the technique, explains it and then shows the answer. It counts once, when it shows the answer (ADR-032) |
| Technique | A named way to solve a step, such as hidden single or X-wing. The technique solver knows it (ADR-032) |
| Fish | A technique on one digit. Some base lines (rows or columns) hold the digit in the same number of cover lines only. The digit then leaves the cover lines outside the base lines. Two lines make an X-wing, three a swordfish and four a jellyfish |
| Wing | A technique with two pincer cells that link through a pivot cell or a strong link. One of the pincers must hold a shared digit. The digit leaves the cells that see both pincers. For the XYZ-wing, the cells must also see the pivot. The XY-wing, XYZ-wing and W-wing are wings |
| Pivot | The cell of an XY-wing or XYZ-wing that sees both pincers. It holds two digits (XY-wing) or three digits (XYZ-wing) |
| Pincer | One of the two cells of a wing that hold the shared digit between them. A pincer has two digits |
| Base line | A row or column of a fish. The fish digit has two cells or more in it, and no more than the size of the fish |
| Cover line | A column of a fish with base rows, or a row of a fish with base columns. The fish digit leaves the cells of a cover line outside the base lines |
| Strong link | Two cells of a unit that are the only cells for a digit in that unit. Exactly one of them holds the digit. Skyscraper, two-string kite, W-wing, colouring and the X-chain use it |
| Weak link | Two cells of a unit that both hold the digit as a candidate. At most one of them holds the digit in the solution. The X-chain uses it between two strong links |
| Chain | A technique on a line of links. The digit leaves the cells that see both ends. The solver limits a chain to 12 cells and tries the shortest first. The X-chain uses one digit and alternates strong and weak links, from a strong link to a strong link. The XY-chain joins cells with two digits, and each next cell shares a digit with the cell before it. The last cell holds the digit that the step removes, if the first cell does not. |
| Colouring | A technique on one digit. The strong links of the digit join cells into a group. Two colours split the group, and exactly one colour holds the digit. If two cells of one colour see each other (colour wrap), the digit leaves that colour. If a cell sees both colours (colour trap), the digit leaves that cell |
| Unique rectangle | A technique for a puzzle with exactly one solution. Four cells lie in two rows, two columns and two boxes. Three of them hold the same two digits only. The fourth cell loses both digits, or the puzzle would have two solutions. The solver runs it only when the caller says that the puzzle has one solution (`unique: true`) |
| Hint plan | The steps that one hint shows, from the board to a placed digit. It has at most 6 steps |
| Rung | One level of detail in a step: look, technique, why or answer |
| Hint card | The card that covers the tools and the keypad, edge to edge, while the player reads a hint. It shows one rung |
| Dock | The bottom of the game screen: the tools and the keypad, or the hint card in their place. Its height never changes, so the grid does not move (ADR-032) |
| Role entrance | The fade of 150 ms with which a hint role comes onto the grid and goes. A role that stays through a rung change does not fade again. With Reduce Motion a role shows and goes at once (ADR-032) |
| Hint fill | The tint that a hint role lays over a cell: the focus fill, the pattern fill one step stronger and the target fill the strongest. A support cell takes the focus fill. `hintFill` of `CellView` (ADR-032) |
| Focus unit | The row, column or box that a hint tells the player to look at |
| Pattern cell | A cell that forms the pattern of a technique, such as a cell of a pair |
| Support digit | A digit that the pattern uses to prove the step |
| Struck candidate | A candidate that the technique removes. It shows only on a note that the player wrote |
| Target cell | The cell where the hint ends. It gets the digit |
| Hint highlight | The cells that an open hint marks on the grid: the focus units, the pattern cells, the support cells, the struck candidates and the target cells. A `Step` is a hint highlight as it is. `HintHighlight` in `src/sudoku/utils/cell.utils.ts` |
| Techniques screen | The screen that lists every technique that a hint of one game teaches, easiest first. A switch picks Sudoku or Tectonic and opens on the home game. Settings opens it. "Learn more" on a hint card opens one technique page |
| Tectonic Learn list | The list of the six Tectonic techniques, easiest first. It is the Tectonic side of the Techniques screen. "Learn more" on the Tectonic hint card opens the page of one technique |
| Technique page | The page of one technique: its definition, an explanation of at most four sentences, the first level where it appears and an example board. `TECHNIQUE_PAGES` in `@sudoku/core` holds the example. The catalogues hold the text (ADR-033) |
| Catalogue | The messages of one language: `mobile/src/i18n/messages/en.ts` or `nl.ts`. English is the source. Each message has an id and ICU syntax (ADR-033) |
| Message id | The name of a message in the catalogues: `<feature>.<part>.<name>`, for example `settings.language.title`. The typecheck refuses an id that `en.ts` does not have (ADR-033) |
| Language choice | The setting `app.language`: System, English or Dutch. System follows the languages of iOS (ADR-033) |
| Formatting locale | The locale of numbers, dates and plurals: the device tag of the chosen language, else `en-GB` or `nl-BE` (ADR-033) |
| Hint message | The text of one hint rung as data: an id from `HINT_MESSAGE_IDS` and its values. `hintMessage` in `@sudoku/core` gives it. The app's `hintText` writes it (ADR-033) |
| Hint part | A value of a hint message that each language writes its own way: a cell, cells, a unit, units, cells in a unit, lines or a list of digits |
| Word list | `mobile/src/i18n/messages/nl.words.md`: the one Dutch word for each term that the player sees |
| Complete number | A number with all nine placed correctly. Its key is disabled. Wrong placements do not count |
| Assist | A shade on the grid that helps the player see the board: row and column, box, selected cell or same numbers. Each one turns on or off in Settings |
| Puzzle number | The seed of a generated puzzle, shown on the finish card: "Puzzle 412 077". The app draws seeds below 1 000 000 (ADR-011) |
| Pulse | The short wave of colour that spreads from a cell when a correct number completes a row, column, box, number or the whole grid. A haptic tap goes with it |
| Haptic | One named vibration of the app: tick, tap, thud, soft, success, warning or error. Each name has one meaning. `src/utils/haptics.utils.ts` lists them |
| Haptics switch | The Settings switch that turns every haptic of the app on or off. It is on by default |
| Setting store | `src/preferences/settingStore.ts`. One store holds one saved setting: the value in memory, the save through `SettingsRepository`, the listeners and the default. A setting gives it a key, a parser and a serializer. `useSettingValue` reads the value in a component. Assists, the haptics switch, the scanned switch, the sharing switch and the notice flag use it (ADR-012) |
| Screen | `src/components/Screen`. The page of a secondary screen: the status bar, a scroll view, the safe-area insets and the side margin |
| Framed card | `src/components/FramedCard`. The frame of a group on a secondary screen. It draws a line between its children |
| Card row | `src/components/CardRow`. One row of a framed card: a label, an optional description, and a control or an arrow at the end |
| Section heading | `src/components/SectionHeading`. The heading of a group on a screen, with its wavy rule and an optional hint. Home shows it without the rule (ADR-026) |
| Preferences | `src/preferences/`. The folder of the saved settings: the repository, the setting store, `useSettingValue` and `useHaptics` |
| Cell mark | The short effect of the last move on one cell: a shake for a mistake, a glow for a hint and a flash for an undo |
| Lost hold | The 400 ms between the third mistake and the rise of the game over sheet, so the player sees the shake and the third dot |
| Game over sheet | The sheet that rises after the third mistake. It offers to try the puzzle again, start a new puzzle or go home |
| Finish card | The card that shows a solved puzzle: level, time, a small grid, mistakes, hints, best time, source and date |
| Level | The difficulty of a puzzle: easy, medium, hard or expert. ADR-011 decides how a puzzle gets its level. The grade of a puzzle sets it. The generator keeps only puzzles that grade as the wanted level (amendment 2026-10-21). Until #203, a scanned puzzle still gets its level from the number of givens |
| Technique level | The level of a technique: easy, medium, hard or expert. `TECHNIQUE_LEVEL` holds it. The technique level of the hardest technique that a solve uses is the level of the puzzle. Not the tier of ADR-032, which groups techniques for the hint rollout (ADR-011) |
| Tier | A group of techniques in the hint rollout of ADR-032: tier 1, tier 2 and tier 3. A tier is not a level. The place of a technique in the difficulty scale is its technique level (ADR-011, ADR-032) |
| Choice | The mean value of the first 25 moves of a solve in rounds. A round fills every cell that a single can fill, all at once. It counts one move per cell, with the number of cells of the round as value. A step that is not a single counts one move with the value 0. A low choice means that the next cell is hard to find (ADR-011) |
| Givens floor | The number of givens where the generator stops the removal. Easy 40, medium 34, hard 29, expert 25. It keeps an easy puzzle open. It does not set the level: the grade does (ADR-011) |
| Grade | The result of `grade(givens)`: the level (or `beyond`), the hardest technique, the score, the choice and the number of steps. The puzzle must have exactly one solution (ADR-011) |
| Score | The sum of the weights of the steps of a grade, in Sudoku Explainer points. It orders puzzles inside a level. The level does not use it (ADR-011) |
| Game status | The state of a game: playing, paused, lost or won. Only a playing game accepts moves, and only a playing game counts time |
| Undo step | The entries and notes before one move. Undo restores the last undo step. It does not restore the mistake count |
| Completion | What one move completed: rows, columns, boxes, complete numbers or the whole grid. A pulse shows it |
| Theme preference | The player's choice in Settings: Cobalt, Forest or Bordeaux. A saved value of an older version gives Cobalt (ADR-025). The appearance is a second preference (ADR-026) |
| Peer | A cell that shares a row, column or box with another cell. A cell has 20 peers |
| Unit | One row, one column or one 3×3 box. Each unit holds the digits 1 to 9 once |
| Solution | The full grid that the givens allow. A playable puzzle has exactly one |
| Seed | An integer that names one generated puzzle. The same seed and level give the same puzzle on every device (ADR-011). The seed gives one random stream, and the generator tries full grids from it until one grades as the level. The app stores it with the game (ADR-012) |
| Time played | The time a game counted while its status was playing. The app tells the core how much time passed. The core never reads a clock |
| Saved game | A game as a plain object with a version number, so the app can store it and load it again (ADR-012) |
| Game in progress | The one game that the app saves after every move, so the player can resume it. Starting a new game discards it (ADR-012) |
| History | The list of won, lost and abandoned games: level, source, result, time played, mistakes, hints and date (ADR-012) |
| Best time | The shortest time played of a won generated game without hints, at one level (ADR-012) |
| Counted game | A won generated game without hints. Only a counted game gives the best time and the average time. `countsForBestTime` in `@sudoku/core` is the one rule, and the SQL repeats it (ADR-023) |
| Clock format | Minutes and seconds of a time played, for example `04:12`. It rounds down to whole seconds, like the timer. `formatClock` in `@sudoku/core` writes it for the timer, the finish card and the stats screen (ADR-023) |
| Home screen | The first screen of the app. It lists the levels, offers Continue for the game in progress, and links to Scan and Settings |
| Continue | The home screen button that resumes the game in progress at its last move, with its time played |
| Route | One screen that the app can show, at one path, such as `/game`. A file in `src/app/` defines it (ADR-016) |
| Route file | A file in `src/app/` that renders one screen from a feature folder and nothing else (ADR-016) |
| Native stack | The stack of screens that uses the iOS screen stack: the push animation and the swipe back. Expo Router gives it (ADR-016) |
| Game session | One game in progress, as plain TypeScript without React: `createGameSession` in `mobile/src/sudoku/utils/gameSession.utils.ts`. It owns the session reducer, the clock, the pause when the app leaves the foreground and the save snapshot. `useGameSession` reads it and gives it the one `AppState` listener |
| Puzzle start | The one way to start a game, as plain TypeScript without React: `createPuzzleStart` in `mobile/src/sudoku/utils/puzzleStart.utils.ts`. It owns the busy guard, the Replace question, the seed, the level of a scanned grid, the start in the right order and the retry. The home, scan and game screens call it through `usePuzzleStart` and keep only their navigation |
| Retry | Try this puzzle again on the game over sheet. It starts the same puzzle from its first state as a new game in progress, with a new id and the same seed. The lost game stays one history entry |
| Save queue | The queue in front of `PuzzleRepository.save`. One write runs at a time, and only the newest game waits |
| Pause layer | The layer over the grid while a game is paused. It says "Paused" and "Tap to resume". It hides every digit and note |
| Suggested fix | The proposal of the Tectonic correction screen for walls that break a rule: the smallest set of edge flips (at most 3) that gives valid regions. The player applies it as one edit or sees the next one. `suggestFixes` |
| Correction pad | The digit pad of the correction panel: the keys 1 to 9 and Empty. The key of the current read is highlighted. Tectonic adds Given and Mine |
| Correction panel | The panel below the grid on the correction screen. It has three states: the failure state, the summary state and the check state |
| Summary state | The correction panel state that shows the count of cells to check, the level, Play this puzzle and Solve |
| Check state | The correction panel state for one cell or edge: its crop from the photo, a question and the answers. It has no Yes or No step |
| Check item | A cell or an edge that the Tectonic scan doubts. The panel counts both, in reading order |
| Check ring | The dashed ring around a cell that the scan doubts. The shared `BoardCell` draws it as an optional layer above the digit. Only the correction screens turn it on (ADR-037) |
| Ring threshold | The confidence below which a cell gets a dashed ring on the correction screen: `REVIEW_CONFIDENCE`, 0.8 |
| Dev menu | The sheet of the correction screen in a development build. It shows the debug views, the kind labels, the ring threshold slider and Save corrections |
| Given conflict | Two givens with the same digit in one row, column or box. The correction screen marks both |
| Assist preview | The small live grid on the settings screen. It shows the assists that are on |
| Display grid | The real game grid in read-only mode: no taps, no haptics, no pulse. The settings preview uses it, and later the finish card |
| Sudoku photo | A photo of a whole sudoku. A row of `ml/dataset/sudoku-photos.csv` lists it. The labelling tool cuts cells from it (ADR-018) |
| Cell | One square of a sudoku grid, cut from a sudoku photo or from a scan. A real cell is a row of `ml/dataset/cells.csv` and an image in `cells/<digit>/` (ADR-018) |
| Status (sudoku photo) | The decision on a sudoku photo: `pending`, `accepted`, `rejected`, `too-few-cells`, `legacy` or `unchecked`. A `legacy` sudoku photo was cut before photo checks existed (ADR-018). An `unchecked` one is an uploaded scan whose outline no person has checked (ADR-030) |
| Image store | The folder with `cells/` and `sudoku-photos/`: `ml/dataset/images/`, or the folder that `SUDOKU_IMAGES` names. Outside git (ADR-018) |
| Photo check | The outline check of an imported sudoku photo in the Outlines step: a person approves, corrects or rejects its grid outline. See ADR-018 and ADR-034 |
| Usable cell | A cell whose 4 corners lie inside the sudoku photo after the flatten. Only usable cells are cut |
| Pre-label | The model's proposed digit and kind for an open cell, with the full probabilities (10 digits, 4 kinds). The server makes it by itself. A proposal, not a label |
| Digit pass | The older name of the Digits step: a person confirms a gallery of cells per digit and corrects the exceptions |
| Discarded cell | A cell that a person rejected in the digit pass. It stays in `cells/discarded/`. Training ignores it |
| Cell source | The sudoku photo, row and column (0-8) that a cut cell comes from: the columns `photo_id`, `row` and `col` of `cells.csv` (ADR-018) |
| App variant | One of two builds of the app with its own bundle ID: the development variant and the production variant. `APP_VARIANT` selects it (ADR-022) |
| Development variant | The app variant for daily work: "Sudoku Dev", bundle ID `com.vandemaelefelix.sudoku.dev`, an icon with a DEV ribbon. The default (ADR-022) |
| UIScene life cycle | The iOS start-up in which a UIKit scene delegate creates the window. The scene delegate also gets the URL and life cycle events. The iOS 27 SDK requires it. The app uses Expo's `EXExpoAppSceneDelegate` as its scene delegate. Not the same as a Scene of the overlay engine (ADR-002) |
| Production variant | The app variant for real use and release: "Sudoku", bundle ID `com.vandemaelefelix.sudoku`, the clean icon (ADR-022) |
| DEV ribbon | The white band with "DEV" cut out of it on the development variant icon: across the bottom-left corner on iOS, a plate over the empty top-centre cell on Android |
| Abandoned game | A game that a new game replaces before it ends. It has the history result `abandoned`. It is not in the win rate. See ADR-023 |
| Flawless win | A won game with zero mistakes and zero hints. See ADR-023 |
| Day streak | The number of days in a row with at least one won game, in the time zone of the player. See ADR-023 |
| Verify | The check of a full scanned grid. `verifyGrid` says solved, wrong or clash. The button says "Check the grid". "Check" in code means the per-cell check of an uncertain cell |
| Splash ground | The plain colour of the native splash and of the first frame of the splash overlay. It is white for every look, because the native layer cannot read the saved theme. The overlay then fades it to the page colour of the saved look (ADR-024, ADR-025, ADR-026) |
| Splash overlay | The view at the top of `RootLayout` that draws the splash animation over the app. It passes every touch to the screen below (ADR-024) |
| Account | A Clerk account of a player. Optional: a player who is signed out plays as normal and nothing uploads (ADR-027) |
| Account section | The last section of Settings. Signed out, it offers "Sign in". Signed in, it shows the email and "Sign out". A build without a publishable key does not show it |
| Account lifecycle | `createAccountLifecycle` in `src/account/accountLifecycle.ts`. It owns the delete order, the lost answer, the reaction to 410 and the owner cache. The React code only calls it (ADR-028) |
| Clerk adapter | `ClerkAdapter` in `src/account/utils/`. It gives a token and a sign-out. `@clerk/expo` is the real one. A test gives a fake (ADR-028) |
| Owner cache | `OwnerCache`: the Keychain items for the cached owner and for the pending sign-out. A test uses a memory one (ADR-028) |
| Sign-in screen | The route `sign-in` (email, password and Google) or `sign-up` (create an account). The email code is a step inside each screen, not a route |
| Email code | The 6-digit code that Clerk sends to the email. Sign-up needs it to prove the email. Sign-in needs it on a new device (client trust) |
| Publishable key | The public Clerk key (`pk_test_…` or `pk_live_…`) that names the Clerk instance. It is in `app.config.ts` for the development variant. It grants no access |
| API token | The Clerk JWT of the template `sudoku-api` that each sync request sends. It lives 60 s. Clerk keeps and renews it. `getApiToken` on `AccountProvider` gives it (ADR-027) |
| User ID | Our own UUID for a player, on the server only. Every row of the player in DynamoDB uses it. An identity row maps a login to it. The phone never holds it (ADR-027) |
| Clerk user ID | The `sub` of a Clerk token, such as `user_2abc`. The app knows it at sign-in, also offline. It is the owner on the phone. The server maps it to a user ID (ADR-027, ADR-028) |
| Identity row | The DynamoDB row `IDENTITY#<provider>#<subject>` that maps one login to a user ID. A new sign-in provider adds identity rows (ADR-027) |
| Tombstone | The identity row of a deleted account: `deletedAt` and a TTL of 30 days. A sync with its `sub` gets 410 `account_deleted` and creates no new user ID (ADR-027) |
| Owner | The Clerk user ID of a history entry on the phone. Before Clerk loads, it is the cached Clerk user ID from the Keychain. Null for a game finished while signed out. The sync and the stats use only the entries of the signed-in owner (ADR-028) |
| Sync | The call `POST /v1/sync`. It pushes the waiting list and pulls the changes since the cursor (ADR-028) |
| Sync service | `SyncService` in `src/sync/`. It runs a sync on each trigger and stays silent on failure (ADR-028) |
| Sync run | One pass of the sync service: push the waiting list in batches, pull every page, save the cursor after each page (ADR-028) |
| Single-flight | The rule that one sync run goes at a time. A trigger during a run asks for one more run (ADR-028) |
| Backoff | The wait before the next sync trigger acts after a failure. It starts at 30 seconds, doubles and stops at 15 minutes (ADR-028) |
| Adopt prompt | The question "Add the games on this phone to your account?" at the first sign-in. It moves the entries without an owner to the account (ADR-028) |
| Synced line | The muted line "Synced 5 min ago" at the bottom of the stats screen, only when signed in (ADR-028) |
| Accepted | A pushed history entry is accepted when the server stored it, or already holds an equal or newer `updatedAt` for its id (ADR-028) |
| Waiting list | The history entries of the signed-in owner that the server has not accepted yet: `pushed_at` is null or differs from `updated_at`. `pushed_at` holds the accepted `updatedAt`, never a clock time (ADR-028) |
| Sync page | One answer of the server with the entries that the app pushed and the entries that it downloaded. `HistoryRepository.applySyncPage` applies it in one transaction: it marks the pushed entries, writes the downloaded entries and saves the cursor (ADR-028) |
| Cursor | An opaque value from the server that marks how far a device has pulled: the watermark and, during paging, the `LastEvaluatedKey`. A null cursor pulls everything (ADR-028) |
| Watermark | The highest `syncedAt` that a device has pulled. The server reads from 5 minutes before it (ADR-028) |
| Synced at | `syncedAt`: the server time when the server stored a history entry. Only the server clock sets it (ADR-028) |
| `bySynced` | The local index of the DynamoDB table with the sort key `syncedAt`. A pull reads it in ascending order (ADR-028) |
| Full pull | A pull with a null cursor or a null watermark. It reads every row of the player: on a new device, after another account signs in, or after a 400 `invalid_cursor` (ADR-028) |
| Daily count | The DynamoDB row `COUNT#<yyyy-mm-dd>` per player. It counts the stored history entries of the day, at most 200 (ADR-027, ADR-028) |
| History entry | One finished game in the history, with a UUID. Only its soft delete changes it after the finish (ADR-012) |
| Sync contract | The zod schemas of the sync API requests and responses in `shared/sync-contract/`. The app and the `sync-api` Lambda import it (ADR-027) |
| Schema version | `schemaVersion`: the format version of a history entry on the wire and in DynamoDB. It is `1` (ADR-028) |
| Stage | One deployed copy of the backend: `felix`, `dev` or `production` (ADR-027) |
| Spending cap | The limit of €10 a month on the AWS bill (SUD-11) |
| Kill switch | The Lambda that stops every stage when the budget alert at $9 fires. Deploys refuse a stopped stage. Only `just api-on <stage>` turns a stage on again (ADR-027) |
| Kill-switch flag | The SSM parameter `/sudoku/kill-switch/<stage>`. While it exists, every deploy of that stage refuses (ADR-027) |
| Stopped stage | A stage that the kill switch stopped: the route throttle and the concurrency of `sync-api` are 0, and the flag exists (ADR-027) |
| Account guard | The three checks that stop a deploy to any AWS account other than the personal one: the `just` recipes, `app()` and `run()` in `sst.config.ts` (ADR-027) |
| Profile `sudoku` | The AWS profile of the backend. It takes its credentials from the `aws login` session of the profile `sudoku-login` through `credential_process` (ADR-027) |
| Accepted id | The id of a history entry that the server stored, or for which it already holds an equal or newer `updatedAt`. The response of a sync lists it once, in request order (ADR-028) |
| DynamoDB Local | The AWS emulator of DynamoDB in a container. `just test-api` and CI run the `sync-api` DB tests against it. It never reaches the AWS account |
| Smoke test | `just smoke-api <stage> <user id>`: a short check of a deployed stage with real Clerk tokens. The developer runs it after a deploy |
| Account stage | The stage that creates the account-wide resources, such as the budget: `production` (ADR-027) |
| Budget alert | An AWS Budgets email at $3 forecast or at $6 actual. The kill switch adds the alert at $9 (SUD-11, ADR-027) |
| Development instance | The Clerk instance that the `felix` and `dev` stages and the development variant use. Its keys start with `pk_test_` and `sk_test_` (ADR-027) |
| Issuer | The `iss` of a Clerk token: the Frontend API URL of the Clerk instance. The JWT authorizer needs an exact match with `CLERK_ISSUER` in `backend/infra/config.ts` (ADR-027) |
| Publishable key | The public key of a Clerk instance. The app config of each variant holds it. It is not a secret (ADR-027) |
| JWT template | The Clerk template `sudoku-api`. It adds `"aud": "sudoku-api"` to a token that lives 60 seconds. The app asks for it before every request (ADR-027) |
| Production instance | The Clerk instance of the `production` stage and the production variant, on `sudoku.felixvandemaele.be`. Its keys start with `pk_live_` and `sk_live_` (ADR-027) |
| Operations runbook | `docs/operations/runbook.md`. The one entry point for the backend: where each part lives, how the parts connect and what to do when one breaks |
| Area | A top-level folder that holds one deliverable: `mobile`, `ml`, `backend` or `web` (ADR-029) |
| Shared | The folder for code and files that more than one area uses (ADR-029) |
| Contributor ID | A random ID that the app makes for the device. It names the owner of an uploaded scan. It has no link to a person, unless the player signs in (ADR-030) |
| Scan record | The data of one finished scan: the cropped photo, the corners, the model answers, the final grid and the `edited` flags. The app uploads it when the setting "Help improve the app" is on (ADR-030) |
| Label provenance | The origin of a cell label in `cells.csv`: `app-edited`, `app-unedited` or `verified`. Training takes only `verified` and legacy cells without a value (ADR-030) |
| Outlines step | The step of the labelling app that checks the outline of each uploaded scan and imported photo: a gallery of the unchecked outlines, the lowest outline fit first, and a large view to drag the corners or reject the photo (ADR-030, ADR-034) |
| Outline fit | A score from 0 to 1: how well the grid lines inside an outline sit at the 9 × 9 places. 1 is a perfect fit. The Outlines step shows the lowest fit first |
| Unchecked scan | An uploaded scan whose outline no person has checked: the status `unchecked` in `sudoku-photos.csv`. Its cells never train the model |
| Rejected scan | An uploaded scan that the developer rejected in the Outlines step: the status `rejected`. All of its cells move to `discarded/`, so training leaves them out |
| Cell detail | The side panel of the Digits and Kind steps: the whole sudoku of the cell under the pointer with the cell marked, the cell large, its label, the model's guess and the fix on the page |
| Digits step | The step of the labelling app that shows the open digit cells in one gallery per tab (Empty, 1 to 9, No guess), the highest doubt score first. A confirm writes a digit line. Finish then writes `verified` |
| Kind step | The step of the labelling app that shows the open kind cells per digit 1 to 9, the highest doubt score first. A confirm writes a kind line |
| Doubt score | A number from 0 (sure) to 1 (doubtful) for one cell. It adds the signals of the model and of the sudoku. It only sets the order of the checks (ADR-030) |
| Open digit cell | A cell that waits for the Digits step: an open cell of a scan with an accepted outline, or a loose cell. An open cell of a scan is in `unlabeled/`, or it is an `app-*` cell that no person labelled |
| Open kind cell | A cell in 1 to 9 whose digit a person confirmed in the journal and that has no kind line of a person after it. A cell in 1 to 9 without any kind is open too |
| Sure cells | The cells of one tab that the model reads as labelled with a probability of at least the threshold. A cell that the player changed, that breaks a sudoku rule or that has no probabilities is never sure |
| Threshold | The lowest probability for a sure cell. The default is 98 % in the Digits step and 95 % in the Kind step. The player can change it |
| Candidate | A digit that can still go in an empty cell. The givens and the entries decide it. The notes of the player never do |
| Candidate mask | The candidates of one cell as a 9-bit number. Bit `d - 1` is set when digit `d` is a candidate. A placed cell has the mask 0 |
| Technique | A rule that a person uses to place a digit or to remove candidates, such as a hidden single or a naked pair |
| Step | One use of a technique. It lists the placements, the eliminations, the units, the pattern cells and the support cells. A chain step also lists its links. A colouring step also lists its two colour groups |
| Pattern cell | A cell that forms the technique in a step, such as one cell of a naked pair |
| Support cell | A cell with a digit on the board that causes a step, such as the cell that blocks a digit in a hidden single |
| Test kit | A file named `<name>.testkit.ts` or `<name>.testkit.tsx`. It holds fixtures and fakes that more than one test file uses. Jest does not collect it. Only a test or another test kit imports it |
| Service module | A module without UI that sits at the root of a feature folder: a repository, a store, a queue or an API client. A hook never counts as one |
| Tectonic | The second game. A grid of regions of 1 to 9 cells. A region of size n holds each digit 1 to n once. Cells that touch, also on the diagonal, never hold the same digit. ADR-036 |
| Region | A group of 1 to 9 connected cells in a Tectonic grid. Thick walls mark its edge. The player reads "area": the app texts never say "region". The code and these documents keep "region" |
| Wall | A thick line between two Tectonic cells that belong to different regions. The player reads "thick line", and "thin line" for the other edges |
| Lattice | The grid of (rows + 1) × (columns + 1) intersections that the Tectonic scanner finds. The Sudoku grid has 100 |
| Game type | Sudoku or Tectonic. Each has one live game, its own best times and its own sizes |
| Size | The rows × columns of a Tectonic grid: Small 5 × 4, Medium 8 × 7, Large 11 × 9. ADR-036 |
| Pair | A size and a level that the Tectonic generator offers together, such as 8 × 7 and Expert. ADR-036 |
| Maximum region size | The most cells that one region of a generated Tectonic game may have, from 4 to 9 (from 5 on a grid over 64 cells). Default: 5, or 6 when a side is over 12. It is a ceiling: smaller regions occur, down to 1 cell. Each puzzle has at least one region of this size, or of the largest size that fits the grid |
| Hard step | A solving step that is not a naked single or a hidden single |
| Level hit | A generated Tectonic puzzle whose level is the level that the player asked for |
| Range hit | A level hit whose hard steps per 100 cells fall inside the range for its level and maximum region size |
| Level that exists | A level that a Tectonic setting (rows, columns, maximum region size) reaches at least once in 100 puzzles, without a work limit |
| Attempt | One try of the Tectonic generator: a layout, a carve and an adjustment. Each has its own random sequence from the seed and its index (ADR-038) |
| Work limit | The fixed amount of work after which the generator stops the search. It counts steps in the order of the attempts, not time. So the same seed gives the same puzzle on every device and on any number of threads |
| Tectonic generator | The Rust code that makes a Tectonic puzzle, in `shared/tectonic-generator/`. It lays out the regions, carves the givens and grades the puzzle (ADR-038) |
| Preset game | A generated Tectonic game with the rows, columns and maximum region size of Small, Medium or Large (maximum 5), at a real level offered for that size. The settings decide, not the button. It counts for best times and stats |
| Custom game | A generated Tectonic game that is not a preset game. It shows in History and counts for the streak. It does not count for best times, win rate or games played |
| Board preview | The board of the Custom sheet. It shows the chosen rows and columns with example areas and no digits (ADR-036) |
| Example areas | Random areas of the board preview. They show the size of the areas. They are not the areas of the puzzle (ADR-036) |
| Tectonic techniques | The six techniques of Tectonic: naked single, hidden single, shared neighbour, naked subset, hidden subset and trial and error. Trial and error is Expert. ADR-036 |
| Tectonic hint | The hint of a Tectonic game. It has the four rungs of the Sudoku hint: look, technique, why and answer. Trial and error has the answer rung only. The core gives message ids with region parts, the app writes the text (ADR-032, ADR-033, TF-24, TF-25) |
| Tectonic assists | The three shades of a Tectonic game: region, neighbours and same numbers. They have their own setting key `tectonic.assists`. The Sudoku key `game.assists` does not change (TF-22) |
| Neighbours | The 8 cells that touch a Tectonic cell, also on the diagonal. The neighbours assist shades them |
| Region tint | The fill of a Tectonic region. A theme holds five of them in `components.cell.regionTints`. The colouring function gives no two touching regions the same tint (TF-10) |
| Board model | The shape of a grid for the shared board grid: `rows`, `cols` and `regionOf`, the region of each cell. Sudoku builds it from a box size. Tectonic builds it from its layout (ADR-037) |
| Cell view | The plain data that tells one `BoardCell` what to show: its digit, notes, shade, role, conflict and hint extras. A connector makes it from the game state (ADR-037) |
| Layer stack | The fixed order of the layers in one cell: base, shade, selection tile, hint role, conflict, pulse, mark flash, then the digit or the notes (ADR-037) |
| Connector | The thin component of one game that turns the game state into the board model and the cell views for the shared board grid (ADR-037) |
| Camera | The zoom and pan state `{ scale, tx, ty }` of `ZoomableBoard` for large boards. Scale `1` fits the board. Panning clamps the board to the viewport, with a little slack past its frame |
| Area focus | While a cell on the screen is under 32 pt, a tap on a large board selects the cell and zooms to the area around it, because the cell is too small to see well |
| Fit cell | The side of one cell in points when the whole board fits inside its measured viewport. Zoom turns on only when the fit cell is under 32 pt |
| Edge fade | A soft fade to the page colour on a side of the camera view that has hidden board |
