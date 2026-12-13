# Tic Tac Toe

[![CI](https://github.com/kartheek06hue/TicTacToe/actions/workflows/ci.yml/badge.svg)](https://github.com/kartheek06hue/TicTacToe/actions/workflows/ci.yml)
[![Extended quality](https://github.com/kartheek06hue/TicTacToe/actions/workflows/performance.yml/badge.svg)](https://github.com/kartheek06hue/TicTacToe/actions/workflows/performance.yml)

A lightweight browser game for two people on the same device or one person against the computer. Play with a mouse, touch, or keyboard.

## The game screen

The board stays square as the layout changes. Round scores, the current turn, and the board controls sit together. Game settings and computer dialogue sit beside the board on wider screens and below it on phones. Completed rounds stay on screen until you start the next round.

| Theme              | Appearance                                                             |
| ------------------ | ---------------------------------------------------------------------- |
| Glassmorphism      | Midnight-blue glass surfaces with periwinkle X marks and teal O marks. |
| Cyberpunk Neon     | A violet grid, cyan X marks, magenta O marks, and Orbitron headlines.  |
| Retro Arcade       | Pixel headlines, block-shaped tiles, coral X marks, and cyan O marks.  |
| Monochrome Minimal | Light neutral surfaces, blue X marks, and teal O marks.                |

One stylesheet defines shared tokens for surfaces, text, player marks, focus, feedback, and motion. Theme classes replace those tokens. Glass limits backdrop blur to the settings card to reduce rendering work. Solid surfaces provide the fallback when backdrop filters are unavailable. Orbitron and Press Start 2P are local Latin WOFF2 display fonts with system fallbacks and SIL Open Font License notices in `assets/`. The default theme uses the system font stack and starts without a font download.

## Controls and accessibility

- **Single player** puts you on X against the computer on O. Choose from five computer difficulties in Game settings. **Two players** lets you share this device.
- **Hint** marks a suggested cell and names its row and column. It is available during a human turn in an unfinished round.
- **New round** clears the board and keeps the scores. Switching game modes also starts a new round and keeps the scores. **Theme** changes the appearance while the current round continues.
- **Speed mode** starts a new round and allows five seconds per human turn. The countdown pauses while the computer moves. A timeout awards the round to the other player.
- Use **Tab** and **Shift + Tab** to enter or leave the board and move among controls. Inside the board, use the **arrow keys** to move and **Enter** or **Space** to place a mark. Occupied cells can still receive arrow-key focus. New round keeps focus on the activated control.
- Each cell exposes its row, column, and mark. Live regions announce turn changes, outcomes and the updated score, and requested hints. Countdown ticks stay outside the turn announcements. The interface honors reduced motion and includes styles for forced colors.

The responsive layout has been exercised in Chromium from 320 to 1920 CSS pixels, with touch emulation, a short landscape viewport, and 200% desktop zoom. Screen-reader behavior still needs verification with a dedicated assistive technology client.

## Scores, statistics and match history

The Play scoreboard carries the combined X, O and draw totals across rounds, modes and browser sessions. Only completed wins, draws and timeouts add a point. Reopening an interrupted game starts with an empty board. Theme, game mode, computer difficulty and speed mode restore from the same browser. The defaults are Glassmorphism, local two-player, Expert and speed mode off.

A restored speed-mode round waits for a valid first move or **New round**. Explicit mode and speed changes still start a fresh timed round. Once a timed round starts, switching among Play, Statistics and Match history leaves its countdown and any computer turn running.

**Statistics** has separate lifetime views for single-player and local play. In single-player the human plays X. Win, loss and draw rates divide each outcome by all completed single-player matches, including draws. A winning streak ends on a loss or draw. An unbeaten streak includes wins and draws and ends on a loss. Local streaks and rates are specific to X or O, and a draw ends both local winning streaks. Each mode’s lifetime streaks use its recorded completion order. Empty rates and averages display a dash.

Each successful computer move records the difficulty selected when its callback runs. All moves at one level give the match that level. Two or more levels give it **Mixed difficulty**. Rounds that end before the computer moves use **No computer move**. Difficulty changes take effect on the next computer move and leave the round in progress. The pace comparison groups single-player results by their round’s speed setting.

The dashboard’s recent outcome sequence uses the latest 12 retained matches for the selected mode. Its calendar chart shows seven local dates, including dates with zero activity. Recent trends use retained history. Match history shows the most recent records first, with labeled filters, ten results per page and expandable read-only final boards. Timestamps display in the browser’s local time.

### Saved data and privacy

The static app uses LocalStorage under `kartheek06hue/TicTacToe:saved-game`. The **Saved data** controls in Match history require confirmation. Cancel and Escape close the dialog and return focus to the initiating control.

| Control              | Effect                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Reset progress       | Clears the scoreboard, lifetime statistics and match history together. Keeps preferences and restarts the board safely. |
| Reset preferences    | Restores the four defaults and starts a fresh board. Keeps completed matches and totals.                                |
| Clear all saved data | Clears scores, lifetime statistics, match history and customized preferences. Restores a fresh board and defaults.      |

Clear all replaces this project’s snapshot with zero totals, an empty history, default preferences and a fresh random reset identifier. The identifier is non-personal and lets open tabs recognize the reset even if they first sync after a new match has been saved.

**Export JSON** downloads the schema version, UTC export time, validated preferences, lifetime aggregates, retained details and their retention metadata. **Export CSV** downloads only retained details. CSV quotes fields and neutralizes spreadsheet formulas. Downloads are generated locally. Export is also available for progress held in memory after a storage error.

Data belongs to the browser profile and website origin. Clearing browser site data removes the saved snapshot. The app collects the board and game outcomes locally. It uses no accounts, tracking, network uploads, import, or cross-device sync.

### Schema and recovery

Schema **1** uses a single JSON snapshot with `preferences`, `archivedStatistics`, `recentMatches` and `persistenceMetadata.progressId`. It keeps up to **500** detailed matches. When a record ages out, its counters and streak effects move into the archived aggregate in the same write. Lifetime totals combine this prefix with the retained suffix in completion order, so counts, rates, means and streaks survive pruning. Detail queries and the CSV cannot recover pruned boards.

Each match has a random ID, canonical UTC completion time, mode, executed computer difficulties, derived difficulty category, winner, reason, human outcome when applicable, speed flag, move count, final board, winning indices and duration when available. Duration uses a monotonic clock from the first move or the start of an explicitly timed round. Time spent reading before the first move of an untimed round is excluded. Durations outside zero to seven days are unavailable. Speed timeouts may legitimately have zero moves after explicitly starting a timed round.

Reads validate preference enums, the schema and counters, UTC dates, board and winning lines, outcomes, and consistency of computer moves. Corrupt portions use defaults or are dropped while valid portions are recovered. If an archived aggregate is damaged, valid retained matches still count. Recovery announces when part of a snapshot was unreadable. Schema 0 is a transitional structure with the same record shape under an oldest-first `matches` array and no archive. It upgrades in memory and writes schema 1 on the next mutation. Add future migrations as explicit version steps. Newer schema data stays untouched during ordinary use. A confirmed **Clear all saved data** can replace it with an empty snapshot. If browser access or a write fails, gameplay and analytics continue in memory with a status message. The tab keeps this session in memory until reload, and an unsuccessful reset reports that scope.

Each write re-reads the latest snapshot and updates only the affected data. Open tabs reconcile scoreboard and history through storage events. Score-only updates preserve the active board, countdown and hint. **Reset progress** and **Clear all saved data** invalidate rounds from the previous generation. Other tabs pick up saved preferences on reload, which avoids changing settings in their current rounds. Ordinary writes preserve unrelated preference fields. LocalStorage has no transactional read-modify-write across tabs. Truly concurrent writes can race and the latest write can replace an earlier result. The app flags a detectable missing recent result. The retention target does not assume a universal browser quota.

## Run the game

From the checkout, serve the project over HTTP using Python 3.

```sh
python3 -m http.server 3000 --bind 0.0.0.0
```

Open `http://localhost:3000/` locally or use the Cloud HTTP preview for port 3000 when available. Native browser modules need HTTP serving. Opening `index.html` as a local file is unsupported.

To simulate GitHub Pages, run the same command from the parent directory of a checkout named `TicTacToe`, then open `http://localhost:3000/TicTacToe/`. The HTML and JavaScript use relative URLs, so GitHub Pages can serve the repository root directly. The site needs no bundler, compilation, or installed runtime packages. [GitHub Pages project](https://kartheek06hue.github.io/TicTacToe/)

## Project structure

```text
TicTacToe/
├── README.md
├── index.html
├── package.json
├── style.css
├── assets/                     # Local display fonts and licenses
├── src/
│   ├── main.js
│   ├── config.js
│   ├── controllers/
│   │   └── gameController.js
│   ├── core/
│   │   ├── aiEngine.js
│   │   ├── boardRules.js
│   │   ├── gameEngine.js
│   │   ├── matchHistory.js
│   │   └── statisticsEngine.js
│   ├── services/
│   │   ├── audioManager.js
│   │   ├── botDialogue.js
│   │   ├── exportManager.js
│   │   ├── storageManager.js
│   │   └── timerManager.js
│   └── ui/
│       ├── analyticsElements.js
│       ├── historyView.js
│       ├── renderer.js
│       ├── statisticsView.js
│       └── themeManager.js
└── tests/
    ├── ai.test.js
    ├── benchmark-ai.js
    ├── fixtures/
    │   ├── matches.js
    │   └── originalMinimax.js
    ├── gameEngine.test.js
    ├── lifecycle.test.js
    ├── persistence.test.js
    ├── test_persistence.py
    ├── test_game.py            # Original Chromium scenarios and shared harness
    └── test_premium_ui.py      # Keyboard, status, accessibility, and layout regressions
```

## Architecture

Before Phase 3, one classic script owned board, turn, move count, scores, and mode flags alongside DOM references, timer handles, sound, and dialogue. A move changed DOM and rules in the same function. Win checks shared a line table but implemented matching separately. Restart reattached the board listener and reset several loose variables. Testing Minimax depended on evaluating the entire browser script with a fake DOM.

```text
index.html -> main.js
main.js -> gameController, gameEngine, renderer, themeManager
        -> timerManager, audioManager, botDialogue
        -> storageManager, statisticsView, historyView, exportManager
gameController -> aiEngine, matchHistory, config
storageManager -> matchHistory, statisticsEngine, config
statisticsView, historyView, exportManager -> validated snapshots from main.js
gameEngine, aiEngine, matchHistory -> boardRules, config

main.js restores scores from lifetime outcomes and gives the controller
a completion callback. The callback records one match, reconciles scores
with the saved snapshot and updates the open views.
```

| Module                                   | Responsibility                                                                                                       |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `main.js`                                | Constructs the app, restores saved progress, binds controls once and coordinates view updates.                       |
| `config.js`                              | Defines gameplay constants, supported preference values and defaults.                                                |
| `boardRules.js`                          | Keeps the eight winning lines private and provides line matching, winning-cell calculation, and player switching.    |
| `gameEngine.js`                          | Validates moves, owns round and score state, resolves wins, draws and timeouts, and resets rounds.                   |
| `aiEngine.js`                            | Searches a board snapshot for optimal moves and selects uniformly among empty cells on the random difficulty branch. |
| `gameController.js`                      | Coordinates human input, delayed computer turns, difficulty reads, hints, restarts, mode changes, and effects.       |
| `renderer.js`                            | Binds gameplay inputs and renders marks, scores, announcements, countdown, controls, and CSS animation classes.      |
| `themeManager.js`                        | Applies the selected body class without affecting gameplay.                                                          |
| `timerManager.js`                        | Runs one countdown at a time and invalidates replaced intervals.                                                     |
| `audioManager.js`                        | Reuses one lazily activated Web Audio context and schedules and cleans up synthesized notes.                         |
| `botDialogue.js`                         | Manages dialogue visibility and selects messages for the controller's triggers.                                      |
| `matchHistory.js`                        | Creates and validates detached results, classifies difficulty and filters or sorts records.                          |
| `statisticsEngine.js`                    | Folds results into pure aggregates, validates archive counters and computes lifetime and recent metrics.             |
| `storageManager.js`                      | Owns versioned LocalStorage, migration, atomic snapshot writes within a tab, fallback and scoped resets.             |
| `exportManager.js`                       | Serializes validated snapshots and prepares local downloads.                                                         |
| `analyticsElements.js`                   | Shares DOM helpers and locale-aware display formats.                                                                 |
| `statisticsView.js` and `historyView.js` | Render lifetime metrics, retained history, chart text and filters.                                                   |

The browser runs the module entry point after parsing the markup. Control events call the controller directly. The engine keeps board, current player, outcome, and scores in private state and returns detached snapshots. The renderer and AI consume snapshots. A result is recorded once with a reason, winner, and deduplicated winning cells. A restart resets round state to an empty board with X to move and keeps the same scores.

The controller owns mode flags and the pending computer move. It derives computer-turn eligibility from the mode and engine snapshot. The 500 ms callback checks the identity of its request before reading the current difficulty and attempting a move. Restart, mode changes, and round completion cancel pending work. The timer service uses the same identity check for each countdown. Speed mode shows five seconds at the start of each turn and schedules ticks only for human turns. When it reaches zero, the engine awards the point to the other player and the renderer displays the timeout result. CSS classes drive the existing animations without JavaScript animation timers.

When extending the game, add state transitions to the engine, effects and input coordination to the controller, and markup updates to the renderer or theme manager. Use snapshots and the existing service interfaces when adding tests. The replaceable clock and random function support deterministic tests of time and AI move selection.

## AI and hints

Minimax scores positions from the requesting player's perspective. A win scores `10 - depth`, a loss scores `depth - 10`, and a draw scores `0`. Depth counts simulated moves from the current board. The search prefers faster wins and later unavoidable defeats. When scores are equal, it chooses the earliest legal cell in row-major order. Alpha-beta pruning cuts off branches whose remaining moves cannot improve the choice. The search copies the input once and undoes each simulated move before proceeding.

| Difficulty   | Minimax move | Random legal move |
| ------------ | -----------: | ----------------: |
| Novice       |           0% |              100% |
| Apprentice   |          25% |               75% |
| Intermediate |          50% |               50% |
| Advanced     |          75% |               25% |
| Expert       |         100% |                0% |

Hints use Minimax for the player to move. They are available in active rounds and during the human turn in single-player mode. Expert's undefeated result applies to legal board moves. Speed mode can also award rounds on timeouts.

## Tests

Development and QA run in the TicTacToe Codex Cloud workspace. Use Node 24.22.3 and Python 3.12. Install tooling with `npm ci` and `python3 -m pip install -r requirements-dev.txt` in a Cloud virtual environment. See the [quality guide](docs/quality.md) for the browser matrix, lint, formatting, coverage, accessibility, benchmarks, CI artifacts, Pages smoke testing, and branch protection.

```sh
npm test
npm run test:browser
npm run benchmark
npm run check
```

The AI tests import `aiEngine.js` directly. The independent, unpruned oracle covers 4,520 reachable nonterminal boards, including exact row-major tie-breaking. The Expert test uses the computer selection function and explores 569 completed human move sequences against Expert as O. It found 386 O wins, 183 draws, and zero X wins.

The browser suite starts a static server at an ephemeral port and loads `/TicTacToe/`. It uses a virtual clock and controlled random rolls. Network checks cover local styles, all 18 modules, and the two display fonts. A font failure scenario exercises the fallback. Sound checks exercise Web Audio with a real pointer gesture and observe oscillator types and context state.

### Phase 4 test mapping

All 38 existing unit and lifecycle scenarios and all 16 original Chromium scenarios remain in the suite. The browser assertions below follow the updated interface.

| Original coverage                         | Phase 4 assertion                                                                                                                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Results in `#announce` and score elements | Assert the visible result, using human and computer labels in single player. The added suite checks the score announcement, outcome styling, and winning-cell names.                                   |
| `popIn` and `hintPulse` on the card       | Assert the same named animations on the mark or hint pseudo-element. Added checks cover retained move animation identity on theme changes and reduced motion.                                          |
| Existing theme font families              | Check the heading's computed family. Added checks verify local font loads and successful play with the font requests blocked.                                                                          |
| Desktop and mobile control positions      | Scroll to each control and verify it fits in the viewport. The added suite checks square boards, equal cells, unclipped text, target sizes and horizontal overflow across eight sizes and four themes. |
| Blank announcement in an active round     | Check the current turn text. The added suite checks game status, thinking, timer progress and urgency, keyboard play and focus, legal-move prevention, hint announcements, and touch controls.         |

| Coverage on `main`                                                                                                                                     | Phase 3 coverage                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 15 AI tests covering tactics, terminal positions, board protection, the exhaustive oracle, and Expert                                                  | All 15 retained, with exact tie-breaking and production Expert selection. Added random empty-cell sampling and terminal selection tests.                                                                      |
| 14 browser scenarios covering cancellation, stale rounds, timeout, multiple wins, all difficulties, hints, draws, scoring, themes, audio, and dialogue | All 14 retained. Observable marks, scores, announcements, timer handles, and oscillator contexts replace classic script globals. Two new scenarios cover nested-path layout and timer and listener lifecycle. |
| No standalone engine or controller tests                                                                                                               | 18 engine tests and three controller and timer lifecycle tests.                                                                                                                                               |

## Minimax benchmark

```sh
npm run benchmark
```

The benchmark runs the original Phase 1 search as a local fixture from commit `1fa17c6` and calls the extracted Minimax directly. The depth-based runs use the same scoring, row-major move order, and bound updates. The unpruned run disables the cutoff through an option. Counter collection is separate from timing, and the benchmark checks the depth-based counts against Phase 2.

The early position is the empty board with X to move. The midgame position is `XOOEEEEXE` with X to move. The late position is `XOXOOXXEE` with O to move. `E` indicates an empty cell. Search calls include the root, and pruned branches count skipped legal siblings without their descendants.

| Position | Depth-based variant | Search calls | Terminal states | Pruned branches | Fewer calls with pruning |
| -------- | ------------------- | -----------: | --------------: | --------------: | -----------------------: |
| Early    | Unpruned            |      549,946 |         255,168 |               0 |                          |
| Early    | Alpha-beta          |       20,866 |           8,453 |           7,788 |                   96.21% |
| Mid      | Unpruned            |          234 |             102 |               0 |                          |
| Mid      | Alpha-beta          |          104 |              39 |              32 |                   55.56% |
| Late     | Unpruned            |            4 |               2 |               0 |                          |
| Late     | Alpha-beta          |            4 |               2 |               0 |                       0% |

The original search had the same call and terminal counts as the depth-based unpruned search on these positions. The archived Phase 2 report for the original search measured 99.81020 ms early, 0.03537 ms mid, and 0.00057 ms late. That report measured the Phase 2 unpruned search at 66.18240, 0.02111, and 0.00045 ms, and alpha-beta at 2.11873, 0.00896, and 0.00048 ms.

For the Phase 3 comparison, both revisions ran in Codex Cloud on Node.js v24.22.3. Each run warms up the search and reports the median milliseconds per search over nine batches. The table uses the median from three paired runs. Millisecond values can vary with machine load, runtime, and JIT warmup, especially at sub-microsecond timings.

| Position | Variant                | Phase 2 median ms | Phase 3 median ms |
| -------- | ---------------------- | ----------------: | ----------------: |
| Early    | Original fixture       |          39.83382 |          40.41254 |
| Early    | Depth-based unpruned   |          30.98820 |          34.88741 |
| Early    | Depth-based alpha-beta |           1.08367 |           1.26188 |
| Mid      | Original fixture       |           0.01301 |           0.01360 |
| Mid      | Depth-based unpruned   |           0.00931 |           0.01087 |
| Mid      | Depth-based alpha-beta |           0.00408 |           0.00466 |
| Late     | Original fixture       |           0.00025 |           0.00024 |
| Late     | Depth-based unpruned   |           0.00019 |           0.00020 |
| Late     | Depth-based alpha-beta |           0.00020 |           0.00020 |

Early alpha-beta timings ranged from 1.08302 to 1.13737 ms in Phase 2 and from 1.25787 to 1.33611 ms in Phase 3. Search counts, selected moves, and scores stayed consistent. The refactored early and midgame searches took longer in these runs, with a median increase below 0.2 ms for the pruned search.

### Phase 5 performance and browser coverage

Cloud benchmarks used Chromium 156 at 1440×900 on the nested HTTP path. These are medians from seven fresh browser contexts per dataset. Initialization is navigation through DOMContentLoaded. The move and Statistics times include synchronous event handling and any synchronous layout it triggers. Snapshot writes include JSON serialization and the LocalStorage call.

| Dataset             | Initialization | Ordinary move | Completing move | Snapshot write | Statistics view | Statistics calculation | UTF-8 snapshot after completion |
| ------------------- | -------------: | ------------: | --------------: | -------------: | --------------: | ---------------------: | ------------------------------: |
| Phase 4, empty      |       401.0 ms |       1.68 ms |          1.2 ms |              — |               — |                      — |                               — |
| Phase 5, empty      |       332.6 ms |       0.56 ms |          8.5 ms |         0.3 ms |         42.8 ms |               0.046 ms |                         1,086 B |
| Phase 5, 10 rounds  |       267.2 ms |       0.87 ms |          3.8 ms |         0.2 ms |         28.3 ms |               0.064 ms |                         3,971 B |
| Phase 5, 100 rounds |       253.7 ms |       0.50 ms |          3.0 ms |         0.5 ms |         32.2 ms |               0.044 ms |                        29,986 B |
| Phase 5, 500 rounds |       255.7 ms |       0.58 ms |          6.4 ms |         1.9 ms |         48.2 ms |               0.028 ms |                       146,109 B |

Raw HTML, CSS and production JavaScript grew from 9,137, 20,709 and 24,479 bytes to 15,554, 30,966 and 74,397 bytes. The default theme requests 20 local resources including HTML and CSS, up from 13. The 500-record case also advances the archived aggregate on completion. The measured footprint is a UTF-8 serialization size and browser quota accounting can differ. Timings vary with browser and Cloud load.

Chromium passed 52 scenarios and Node passed 79, including the cross-tab clear-all and live-hint regressions. The Phase 5 visual verification exercised eight requested viewports across four themes, real 200% Chromium zoom, keyboard and dialog interaction, touch, a browser restart, and the nested deployment path. Axe-core reported zero violations across 12 dashboard, history and dialog scans. Glassmorphism contrast required a manual calculation for translucent surfaces. The verification used Chromium. Screen-reader and other browser engine checks remain pending.
