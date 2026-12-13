# Tic-Tac-Toe v1.0.0 release notes (draft)

Tic-Tac-Toe is a static browser game for two players on the same device or one player against the computer. Its five computer difficulties range from random legal moves to Expert's depth-scored Minimax with alpha-beta pruning. Hints and a five-second-per-human-turn speed mode are available. [Play the live game](https://kartheek06hue.github.io/TicTacToe/)

Choose Glassmorphism, Cyberpunk Neon, Retro Arcade or Monochrome Minimal. The responsive layout supports mouse, touch and keyboard. The game offers named cells, arrow-key navigation, turn and outcome announcements, reduced-motion styling and forced-color styles. Mode changes apply button text and background colors together to preserve readable contrast.

Scores and preferences persist in the browser. Statistics groups play by mode and computer difficulty. Match history includes filters and read-only final boards. JSON includes lifetime aggregates and retained records. CSV exports retained records. The limit is 500 detailed rounds, with older outcomes folded into lifetime statistics.

## Engineering and verification

- 18 native ES modules, zero production package dependencies and no mandatory build. The developer guides describe the engine, browser services, storage and UI. [Architecture](architecture.md)
- 144 distinct automated scenarios across 86 Node tests, 55 browser regression scenarios and three axe scenarios. The two browser suites run in Chromium, Firefox and WebKit on GitHub-hosted Linux. With the Node tests run again for coverage, full CI executes 346 scenarios and completes 192 axe scans within the audit scenarios. [Quality checks](quality.md)
- Measured core coverage of 99.37% lines and statements, 97.14% branches and 96.20% functions. The CI Quality gate requires lint, formatting, unit tests, coverage, the two browser matrices and deterministic static and AI checks.
- The AI matches an independent oracle across 4,520 reachable nonterminal positions. Expert as O lost zero of 569 enumerated legal human sequences. The three benchmark positions produced 20,866, 104 and 4 alpha-beta search calls.
- Pages publishes from protected main. Production smoke testing checks served asset hashes against a selected main revision, loads local fonts and exercises play and navigation.

## Licensing and security

The application is available under MIT. Orbitron and Press Start 2P retain their SIL Open Font License 1.1 terms and notices. Report suspected vulnerabilities through the private GitHub advisory form. [MIT License](../LICENSE) · [Orbitron notice](../assets/orbitron-OFL.txt) · [Press Start 2P notice](../assets/press-start-2p-OFL.txt) · [Security policy](../SECURITY.md)

## Known limitations

LocalStorage is per origin and profile. Simultaneous writes across tabs can overwrite each other. Active boards and timers are session state. Expert's undefeated result covers legal board play. Speed mode can award rounds on timeouts. The browser matrix covers pinned Linux Playwright engines, and automated accessibility results leave device and assistive-technology testing open.

v1.0.0 is unpublished. The final notes must name the main commit verified after the release-preparation PR is squash merged and link that commit's successful CI, Pages deployment and production smoke runs. [Release process](release-process.md)
