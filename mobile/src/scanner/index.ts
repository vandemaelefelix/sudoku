// The only entry point into the scanner (SUD-05). The Tectonic scanner lives in tectonic/ and has its own names here.
export { probeOpenCV } from './opencvProbe'
export {
  type CellResult,
  type Classifier,
  KIND_CLASSES,
  type Kind,
  ModelContractError,
  type RawOutputs,
  SUPPORTED_CONTRACTS,
} from './classifier'
export { loadClassifier } from './model'
export { checkModelParity, formatParity, type ParityReport, type ReferenceOutputs } from './parity'
export { INPUT_LENGTH, preprocessCells } from './preprocess'
export type { GridDetection } from './quad'
export { type CornerSource, NO_GRID, type RecogniseResult, type RecogniseTimings } from './recognise'
export { createScanner, type Scanner } from './scanner'
export { type GridDetector, type TrackedGrid, useGridDetector } from './useGridDetector'
export type { Cv as TectonicCv } from './tectonic/cv/cv'
export { fastOpencv as tectonicFastOpencv } from './tectonic/cv/fastOpencv'
export { type LatticeScan, scanLattice, scanPhoto } from './tectonic/grid/pipeline'
export type { Lattice } from './tectonic/types'
export { NO_LATTICE, type ShownLattice } from './tectonic/live/latticeTrack'
export {
  type GridDetector as TectonicGridDetector,
  type TrackedGrid as TectonicTrackedGrid,
  useGridDetector as useTectonicGridDetector,
} from './tectonic/live/useGridDetector'
export { cutCells as tectonicCutCells } from './tectonic/digits/cells'
export {
  type CellScores as TectonicCellScores,
  type CellValues as TectonicCellValues,
  decodeScores as tectonicDecodeScores,
  type DigitReading as TectonicDigitReading,
  toValues as tectonicToValues,
} from './tectonic/digits/classifier'
export {
  type DigitModel as TectonicDigitModel,
  loadDigitModel as loadTectonicDigitModel,
} from './tectonic/digits/model'
export { readCells as tectonicReadCells } from './tectonic/digits/read'
export {
  type Board as TectonicBoard,
  type BoardResult as TectonicBoardResult,
  readBoard as readTectonicBoard,
  readWalls as readTectonicWalls,
  type Walls as TectonicWalls,
  type WallsResult as TectonicWallsResult,
} from './tectonic/walls/read'
export {
  type Attempt as TectonicAttempt,
  type BoardScan as TectonicBoardScan,
  NO_GRID as TECTONIC_NO_GRID,
  type ScanOptions as TectonicScanOptions,
  scanBoard as scanTectonicBoard,
} from './tectonic/scan'
export { createTectonicScanner, type TectonicScanner } from './tectonic/scanner'
