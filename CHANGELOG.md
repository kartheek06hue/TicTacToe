# Changelog

## 1.0.0 (prepared, unpublished)

### Added

- Local two-player and single-player gameplay with hints, five computer difficulties, four responsive themes, a five-second speed mode and accessible controls. [Phase 4, PR #4](https://github.com/kartheek06hue/TicTacToe/pull/4)
- Browser-local scores, preferences, lifetime analytics, filtered match history, final-board previews, JSON and CSV exports and confirmed resets. [Phase 5, PR #5](https://github.com/kartheek06hue/TicTacToe/pull/5)
- Cross-browser regression and axe audits, core coverage, deterministic budgets, an aggregate Quality gate and revision-aware Pages smoke testing. [Phase 6, PR #6](https://github.com/kartheek06hue/TicTacToe/pull/6)
- Portfolio README and application screenshots, architecture and accessibility guides, release and recovery procedures, and a multiplayer design proposal. [Phase 7, PR #7](https://github.com/kartheek06hue/TicTacToe/pull/7)
- MIT licensing for the application, with the original SIL Open Font License notices preserved for both bundled fonts. [Application license](LICENSE)
- A vulnerability reporting policy that directs reporters to the verified private GitHub advisory form. [Security policy](SECURITY.md)

### Changed

- Added depth-scored Minimax with alpha-beta pruning and legal random selection in the difficulty mix. [Phase 2, PR #2](https://github.com/kartheek06hue/TicTacToe/pull/2)
- Extracted native ES modules for the game model, AI, controller, presentation and services. [Phase 3, PR #3](https://github.com/kartheek06hue/TicTacToe/pull/3)

### Fixed

- Corrected round lifecycle issues including stale computer callbacks, countdown cleanup, repeated scoring and final board handling. [Phase 1, PR #1](https://github.com/kartheek06hue/TicTacToe/pull/1)
- Changed the mode buttons to apply their text and background colors together, resolving transient low contrast during a switch. [Phase 7, PR #7](https://github.com/kartheek06hue/TicTacToe/pull/7)

See the [draft release notes](docs/release-notes-v1.0.0.md) and [release process](docs/release-process.md).
