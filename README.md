# Tic-Tac-Toe

Play a friend on the same device or challenge the computer in a browser. Choose from four visual themes, ask for a hint, or play against a five-second turn clock. Scores, settings and completed rounds stay in your browser.

**[Play the live game](https://kartheek06hue.github.io/TicTacToe/)**

[![Latest release](https://img.shields.io/github/v/release/kartheek06hue/TicTacToe)](https://github.com/kartheek06hue/TicTacToe/releases/latest)
[![CI on main](https://github.com/kartheek06hue/TicTacToe/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/kartheek06hue/TicTacToe/actions/workflows/ci.yml)
[![Extended quality](https://github.com/kartheek06hue/TicTacToe/actions/workflows/performance.yml/badge.svg?branch=main)](https://github.com/kartheek06hue/TicTacToe/actions/workflows/performance.yml)
[![Pages smoke test](https://github.com/kartheek06hue/TicTacToe/actions/workflows/deployment-smoke.yml/badge.svg?branch=main)](https://github.com/kartheek06hue/TicTacToe/actions/workflows/deployment-smoke.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

TicTacToe v1.0.0 was published on December 13, 2026, as the first stable MIT-licensed release. [GitHub release](https://github.com/kartheek06hue/TicTacToe/releases/tag/v1.0.0)

![Glassmorphism on desktop. A navy board shows two X marks in the top corners, two O marks in the center column and the next turn above the board.](docs/_screenshots/glass.webp)

## Play and review rounds

- **Play locally or against the computer.** Single player puts you on X against the computer on O at one of five difficulty levels. A local game starts with X and shares the device.
- **Try a hint or time a turn.** Hints give a suggested cell and its coordinates. Speed mode allows five seconds per human turn and pauses during the computer's move.
- **Keep score across sessions.** New rounds keep the combined scoreboard. Statistics separates single-player and local results. Match history offers filters, final-board previews and local JSON or CSV downloads.
- **Use mouse, touch or keyboard.** Tab to the board, use arrow keys to pick a cell, and press Enter or Space to place a mark. The UI has live announcements, visible focus and reduced-motion and forced-color styles.

| Cyberpunk Neon                                                                                       | Retro Arcade                                                                                          | Monochrome Minimal                                                                        |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| ![Neon board with cyan X marks, magenta O marks and a violet grid](docs/_screenshots/cyberpunk.webp) | ![Pixel-styled board with coral X marks, cyan O marks and block tiles](docs/_screenshots/arcade.webp) | ![Light neutral board with blue X marks and teal O marks](docs/_screenshots/minimal.webp) |

See the [screenshot gallery](docs/screenshots.md) for mobile play, analytics with demonstration data, history, countdown and winning states.

## How it works

- **Native JavaScript modules.** HTML, CSS and 18 ES modules run with zero production package dependencies and no mandatory build. A DOM-independent rules engine owns the board. A controller coordinates input, rendering, timers and audio. [Architecture](docs/architecture.md)
- **Deterministic game-tree search.** Expert uses depth-scored Minimax with alpha-beta pruning. Tests compare the search with an independent solver across 4,520 reachable nonterminal positions and enumerate 569 complete human move sequences against Expert as O, with zero Expert losses during legal board play. [AI and benchmarks](docs/ai-engine.md)
- **Versioned browser storage.** Up to 500 match records retain final boards and other details. Older results are folded into lifetime aggregates. Simultaneous tab writes can race. [Persistence and analytics](docs/persistence.md)
- **Repeatable verification.** The suite has 144 distinct scenarios across Node, browser regression and axe auditing. Chromium, Firefox and WebKit run the browser and axe matrices in CI. The measured core coverage is 99.37% lines/statements, 97.14% branches and 96.20% functions for the documented test scope. [Quality checks and evidence](docs/quality.md)

## Run locally

With Python 3, serve the repository over HTTP.

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Open `http://localhost:3000/`. To reproduce the GitHub Pages path, serve the parent folder of a checkout named `TicTacToe` and open `http://localhost:3000/TicTacToe/`. Native browser modules require HTTP serving. See [Contributing](CONTRIBUTING.md) for development setup and `npm run check`.

## Documentation

| Learn about                    | Read                                                                                                                                                                                   |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Design and module interfaces   | [Architecture](docs/architecture.md) · [Game engine](docs/game-engine.md) · [Decision records](docs/decisions.md)                                                                      |
| Saved data and risk boundaries | [Persistence](docs/persistence.md) · [Privacy and security review](docs/privacy-security.md) · [Reporting policy](SECURITY.md)                                                         |
| Testing and accessibility      | [Quality](docs/quality.md) · [Accessibility](docs/accessibility.md) · [Contributing](CONTRIBUTING.md)                                                                                  |
| Releases and operations        | [Changelog](CHANGELOG.md) · [v1.0.0 release notes](docs/release-notes-v1.0.0.md) · [Release process](docs/release-process.md) · [Production operations](docs/production-operations.md) |

## Roadmap

- **Available in v1.0.0.** Single-player and same-device two-player modes, with local statistics and match history.
- **Completed through Phase 7.** Gameplay and AI improvements, native modules, responsive themes and keyboard controls, browser-local persistence, cross-browser CI and project documentation. [Changelog](CHANGELOG.md#100---2026-12-13)
- **Optional future enhancement (deferred).** The current project scope is complete. Online multiplayer is not scheduled; the invite-only, server-authoritative design remains available for future consideration. [Multiplayer design proposal](docs/multiplayer-design.md)

## License

The application is available under the [MIT License](LICENSE). Bundled third-party assets retain their own licenses. Both locally hosted fonts use the SIL Open Font License 1.1. [Orbitron notice](assets/orbitron-OFL.txt) · [Press Start 2P notice](assets/press-start-2p-OFL.txt)
