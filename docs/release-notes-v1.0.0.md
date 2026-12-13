# Tic-Tac-Toe v1.0.0 release notes (draft)

Tic-Tac-Toe is a static browser game for two players on the same device or one player against the computer. It supports five computer difficulty levels, from random legal moves to Expert's optimal Minimax search. Hints and a five-second-per-human-turn speed mode are available.

Choose Glassmorphism, Cyberpunk Neon, Retro Arcade or Monochrome Minimal. The responsive layout supports mouse, touch and keyboard. The game offers named cells, arrow-key navigation, turn and outcome announcements, reduced-motion styling and forced-color styles. Mode changes apply button text and background colors together to preserve readable contrast.

Scores and preferences persist in the browser. Statistics groups play by mode and computer difficulty. Match history includes filters and read-only final boards. JSON includes lifetime aggregates and retained records. CSV exports retained records. The limit is 500 detailed rounds, with older outcomes folded into lifetime statistics.

## Engineering and verification

- 18 native ES modules, zero production package dependencies and no mandatory build.
- 144 distinct automated scenarios across 86 Node tests, 55 browser regression scenarios and three axe scenarios. The two browser suites run in Chromium, Firefox and WebKit on GitHub-hosted Linux.
- Measured core coverage of 99.37% lines and statements, 97.14% branches and 96.20% functions. The CI Quality gate requires lint, formatting, unit tests, coverage, the two browser matrices and deterministic static and AI checks.
- The AI matches an independent oracle across 4,520 reachable nonterminal positions. Expert as O lost zero of 569 enumerated legal human sequences. The three benchmark positions produced 20,866, 104 and 4 alpha-beta search calls.
- Pages publishes from protected main. Production smoke testing checks served asset hashes against a selected main revision, loads local fonts and exercises play and navigation.

## Known limitations

LocalStorage is per origin and profile. Simultaneous writes across tabs can overwrite each other. Active boards and timers are session state. Expert's undefeated result covers legal board play. Speed mode can award rounds on timeouts. The browser matrix covers pinned Linux Playwright engines, and automated accessibility results leave device and assistive-technology testing open.

These are draft notes. The final release should name the verified main commit and link its exact CI, Pages deployment and production smoke runs. See [Quality](quality.md) for scope and [the release process](release-process.md) for approval and publication.
