# Changelog

## 0.1.0 preview · 17 December 2026

First public development branch, submitted for review in [pull request 1](https://github.com/Abhilashchary/DrapeFree/pull/1). No signed binary release or mobile store package.

### Added

- Installable local fitting room, nine original garment illustrations, theme switching, camera and photo sources, multiple adjustable layers, local stills and silent clips.
- CPU pose worker, Lite and Balanced modes, manual fit, background removal, cutout brushes and experimental sleeve motion.
- Offline assets with integrity checks, IndexedDB wardrobe, portable backup, outfit planning and rule-based recommendations.
- Optional Chrome/Edge importer and Linux CPU Studio for still generation from a person and a flat-lay garment.
- Public repository checks, a manual Pages workflow, installation instructions, model inventory, security review and benchmark procedure.

### Fixed during development

- Added a Motion JPEG fallback for environments without a usable native recorder.
- Replaced the initial PyTorch pins after an advisory scan. Added Linux socket restrictions for model processes and disabled ONNX Runtime telemetry.
- Exercised the actual Use photo control in WebKit after a CI timing failure. Kept the original manual-fit assertion. Recovered pose tracking on browsers with page-only WebGL2 and prevented delayed cache progress messages from overwriting readiness.

### Known limits

See [the comparison matrix](docs/PARITY.md), [performance report](docs/BENCHMARKS.md) and [continuation notes](CONTINUATION.md). This preview estimates placement. It cannot supply accurate sizing or realistic live drape.
