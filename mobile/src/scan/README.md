# Scan UI

Camera screen, outline, transition and correction screen. Imports the scanner only through
`src/scanner/index.ts` (SUD-05). The folder layout follows `mobile/AGENTS.md`.

| Folder | Holds |
| --- | --- |
| `screens/` | `ScanFlow` (the scene and the actions that leave the scan), `CameraScreen`, `TectonicScanScreen`, `CorrectionScreen` |
| `components/` | `ScanCamera` (the camera of both scan screens, with the permission screens and the controls), `CameraPermission`, `LibraryButton`, `TransitionCanvas`, `CorrectionCell`, `CorrectionRing`, `CorrectionPad`, `CorrectionBar`, `CorrectionPanel`, `FailurePanel` |
| `hooks/` | `useScanCameraSetup` (the camera, the photo output and the frame tracking of a scan screen), `useCaptureSession` (the state from lock-on to the review), `useCorrectionSession` (the state of the correction screen), `useFrameTracking`, `useImageImport` (the photo picker), `useCorrectionEdits`, `useScannedStart`, `useTransitionClock` (the transition clock), `useCorrectionCues`, `useExitReport`, `useSaveState`, `useCorrectionBoard`, `useDigitSizes`, `useDevOverlay` |
| `utils/` | `tracking`, `lockOn` (the lock-on tracker), `preview`, `transition`, `captureResult`, `photoImage`, `correction`, `correctionEdit`, `correctionLabels`, `correctionSession`, `failureCopy`, `finalGrid` and `play` helpers |
| feature root | The service modules: `photoFile` (the saved photo and the picked image) and `correctionStore` (the saved scan correction) |
| `constants/` | The tuning values of those helpers |
| `effects/` | The dot field overlay, its scene and its engine |
