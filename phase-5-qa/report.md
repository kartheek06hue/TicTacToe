# Phase 5 delivery report

## Baseline and architecture

The Phase 4 scoreboard lived in the game engine for the life of the page. Reloading discarded its scores, selected controls and unfinished round. There was no history, retained data or dashboard. Remote main resolved to `c33576d`. The baseline passed 38 Node tests and 32 Chromium tests. The timeout hint regression passed for both local and single-player speed rounds.

The controller now emits a detached match only when the engine confirms a win, draw or timeout. The game engine remains authoritative for the live board and scoreboard. Browser storage is owned by the storage service. Its validated snapshot restores initial scores and preferences, and the completion callback reconciles the engine scoreboard with the same lifetime outcomes that feed analytics. The pure statistics engine and match utilities use no DOM or LocalStorage. The existing game, AI, timer, sound and UI modules retain their roles. The dependency graph has no cycles.

| Layer | Modules |
| --- | --- |
| Gameplay | `gameEngine.js`, `boardRules.js`, `aiEngine.js`, `gameController.js` |
| Match model and analytics | `matchHistory.js`, `statisticsEngine.js` |
| Browser services | `storageManager.js`, `exportManager.js`, existing timer, audio and dialogue services |
| UI | `renderer.js`, `themeManager.js`, `analyticsElements.js`, `statisticsView.js`, `historyView.js` |
| Composition | `main.js`, `config.js`, `index.html`, `style.css` |

## Storage, scoring and statistics

- The key is `kartheek06hue/TicTacToe:saved-game`. Schema 1 stores validated preferences, an aggregate for pruned matches, up to 500 detailed matches and a reset generation. The version 0 migration reads oldest-first details and folds overflow into the archive. The next mutation writes schema 1. Unknown newer versions stay intact during normal use.
- Match data contains a random ID, UTC completion time, mode, executed AI difficulties and their classification, human result when applicable, winner, outcome reason, speed flag, move count, duration, detached final board and the full set of winning cells. The controller records only successful computer moves. Duration uses a monotonic clock from the first move or from the explicit start of a timed round.
- The combined X, O and draw scoreboard persists across reloads and browser restarts. Terminal results add one point, including timeouts and double-line wins. Restoring preferences, cancelling callbacks and abandoning boards add zero. Lifetime counts, rates, averages and streaks include the archive. The calendar chart, recent sequence, history and CSV use retained details.
- Single-player rates divide wins, losses and draws by all completed single-player matches. Draws and losses end a winning streak. Losses end an unbeaten streak. Local modes report X and O independently. A draw ends both local winning streaks. General lifetime metrics include both modes, timeouts, average moves and average recorded duration.
- Computer difficulty remains selectable during a round. A single executed level is attributed to that level, multiple executed levels to Mixed difficulty, and zero executed moves to No computer move. The five probabilities are 0%, 25%, 50%, 75% and 100%.
- Tabs reread the latest snapshot before writes. Storage events reconcile progress, and progress resets invalidate active rounds. Preferences from other tabs apply on reload. LocalStorage has no atomic compare-and-swap across tabs. Simultaneous writes can race, and a detectable missing recent record raises a warning.
- Defaults are Glassmorphism, local two-player, Expert and speed mode off. A restored speed-mode round waits for an explicit new round or a valid first move. Changing views leaves an active countdown running. Unfinished boards are discarded on reload.
- Statistics has lifetime KPI cards, outcome and streak views, difficulty and pace breakdowns, recent activity, and a seven-day retained-history chart. History has labeled filters, counts, ten-item pages and read-only final boards. Charts provide text equivalents and use dates in local time.
- JSON exports validated preferences, lifetime aggregates and retained matches. CSV exports retained records, with quoting and formula neutralization. Confirmed progress reset clears scores and matches together. Preference reset keeps progress, and clear-all removes only the project key. Storage failures keep the current tab playable in memory and show the failed save or reset. Corrupt fields fall back to defaults, while valid details are retained.

## Verification

| Suite | Phase 4 | Phase 5 | Scope |
| --- | ---: | ---: | --- |
| Node | 38 | 76 | AI and oracle, game engine, lifecycle, storage, history, statistics and exports |
| Chromium | 32 | 50 | All original scenarios plus persistence, restoration, reset, exports, filtering, fallback and tab sync |
| Total | 70 | 126 | All passing |

The independent Minimax oracle agrees on all 4,520 reachable nonterminal boards. Expert as O completed all 569 legal human move sequences with 386 computer wins, 183 draws and zero human wins. Alpha-beta search calls remain 20,866, 104 and 4 for the early, middle and late benchmark boards. Phase 4 hint cleanup, 500 ms AI delay, five-second turns and the original probabilities remain covered.

The application was served over HTTP at `/TicTacToe/` in Cloud. The native modules, stylesheet and both local display fonts loaded under that path. Chromium reported zero failed local resource requests and zero uncaught JavaScript errors during the visual sweep. Production GitHub Pages deploys from its configured branch and has not been used to verify this unmerged feature.

The visual matrix included Play, Statistics, Match history and confirmation at 320×568, 360×800, 390×844, 768×1024, 844×390, 1280×800, 1440×900 and 1920×1080 across four themes. It also covered a 500-record dataset, large totals, empty states and mobile touch. The measured 134 view checks had no page overflow or undersized visible buttons, selects or board summaries. An independent persistent Chromium profile restored a score, theme and record across process shutdown and restart. Actual browser zoom was set to 200% and verified in the three views. Keyboard checks exercised view focus, fields, dialog entry, Escape and focus restoration. Reduced motion, accessible names, status regions and chart text alternatives were checked.

Axe-core 4.14.1 ran 12 WCAG-tagged scans across the four themes, Statistics, History and reset confirmation. It reported zero violations and requested manual contrast review for the translucent Glassmorphism surfaces. The manually calculated Glassmorphism ratios were at least 8.52:1 for the sampled text colors over the gradient and 12.91:1 for its focus color. Sampled control borders against their tile backgrounds measured at least 3.55:1 across all themes. No dedicated screen reader or Safari/Firefox run was performed. Automated results do not establish accessibility conformance.

## Performance measurements

Cloud benchmarks used Chromium 156 at 1440×900 on the nested HTTP path. These are medians from seven fresh browser contexts per dataset. Initialization is navigation through DOMContentLoaded. The move and Statistics times include synchronous event handling and any synchronous layout it triggers. Snapshot writes include JSON serialization and the LocalStorage call.

| Dataset | Initialization | Ordinary move | Completing move | Snapshot write | Statistics view | Statistics calculation | UTF-8 snapshot after completion |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Phase 4, empty | 401.0 ms | 1.68 ms | 1.2 ms | — | — | — | — |
| Phase 5, empty | 332.6 ms | 0.56 ms | 8.5 ms | 0.3 ms | 42.8 ms | 0.046 ms | 1,086 B |
| Phase 5, 10 rounds | 267.2 ms | 0.87 ms | 3.8 ms | 0.2 ms | 28.3 ms | 0.064 ms | 3,971 B |
| Phase 5, 100 rounds | 253.7 ms | 0.50 ms | 3.0 ms | 0.5 ms | 32.2 ms | 0.044 ms | 29,986 B |
| Phase 5, 500 rounds | 255.7 ms | 0.58 ms | 6.4 ms | 1.9 ms | 48.2 ms | 0.028 ms | 146,109 B |

Raw HTML, CSS and production JavaScript grew from 9,137, 20,709 and 24,479 bytes to 15,554, 30,966 and 74,397 bytes. The default theme requests 20 local resources including HTML and CSS, up from 13. The 500-record case also advances the archived aggregate on completion. The measured footprint is a UTF-8 serialization size and browser quota accounting can differ. Timings vary with browser and Cloud load.

The LocalStorage call alone took a median 0.9 ms at 500 retained records. Alpha-beta times in milliseconds were 2.785, 0.031 and 0.00046 before the change and 2.754, 0.010 and 0.00046 after it. See the [timing samples](performance.json) and [visual and accessibility measurements](visual-checks.json).

## Files

- Modified `README.md`, `index.html`, `style.css`, `src/config.js`, `src/main.js`, `src/controllers/gameController.js`, `src/core/gameEngine.js`, `src/ui/renderer.js`, `src/ui/themeManager.js`, `tests/test_game.py` and `tests/test_premium_ui.py`.
- Added `src/core/matchHistory.js`, `src/core/statisticsEngine.js`, `src/services/storageManager.js`, `src/services/exportManager.js`, `src/ui/analyticsElements.js`, `src/ui/historyView.js`, `src/ui/statisticsView.js`, `tests/fixtures/matches.js`, `tests/persistence.test.js` and `tests/test_persistence.py`.
- Removed zero files. Added zero production dependencies. Added zero build steps.

## Trade-offs

A single synchronous snapshot write keeps detail retention, archive totals and preferences consistent within the tab. At capacity this writes more bytes than a per-record store, but write work occurs only on match completion or an explicit settings or data action. The bounded detail list is inspectable and the pruned aggregate preserves exact lifetime metrics. Live scores and validated user preferences stay with the browser and origin. Browser quotas vary. Retained details cannot reconstruct older boards once pruned. A permanently unavailable browser store leaves a session-only game. Static serving requires no backend or server-side routing.

## Delivery

The feature branch is `feature/persistent-statistics` at `e3a79a4bb97de52b13fe73cecc4299d3dae81cc8`. The pull request is a draft targeting `main`. [GitHub pull request #5](https://github.com/kartheek06hue/TicTacToe/pull/5)
