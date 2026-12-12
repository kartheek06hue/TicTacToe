# Tic Tac Toe

A lightweight browser game for two people on the same device or one person against the computer. Play with a mouse, touch, or keyboard.

## The game screen

The board stays square as the layout changes. Round scores, the current turn, and the board controls sit together. Game settings and computer dialogue sit beside the board on wider screens and below it on phones. Completed rounds stay on screen until you start the next round.

| Theme | Appearance |
| --- | --- |
| Glassmorphism | Midnight-blue glass surfaces with periwinkle X marks and teal O marks. |
| Cyberpunk Neon | A violet grid, cyan X marks, magenta O marks, and Orbitron headlines. |
| Retro Arcade | Pixel headlines, block-shaped tiles, coral X marks, and cyan O marks. |
| Monochrome Minimal | Light neutral surfaces, blue X marks, and teal O marks. |

One stylesheet defines shared tokens for surfaces, text, player marks, focus, feedback, and motion. Theme classes replace those tokens. Glass limits backdrop blur to the settings card to reduce rendering work. Solid surfaces provide the fallback when backdrop filters are unavailable. Orbitron and Press Start 2P are local Latin WOFF2 display fonts with system fallbacks and SIL Open Font License notices in `assets/`. The default theme uses the system font stack and starts without a font download.

## Controls and accessibility

- **Single player** puts you on X against the computer on O. Choose from five computer difficulties in Game settings. **Two players** lets you share this device.
- **Hint** marks a suggested cell and names its row and column. It is available during a human turn in an unfinished round.
- **New round** clears the board and keeps the scores. Switching game modes also starts a new round and keeps the scores. **Theme** changes the appearance while the current round continues.
- **Speed mode** starts a new round and allows five seconds per human turn. The countdown pauses while the computer moves. A timeout awards the round to the other player.
- Use **Tab** and **Shift + Tab** to enter or leave the board and move among controls. Inside the board, use the **arrow keys** to move and **Enter** or **Space** to place a mark. Occupied cells can still receive arrow-key focus. New round keeps focus on the activated control.
- Each cell exposes its row, column, and mark. Live regions announce turn changes, outcomes and the updated score, and requested hints. Countdown ticks stay outside the turn announcements. The interface honors reduced motion and includes styles for forced colors.

The responsive layout has been exercised in Chromium from 320 to 1920 CSS pixels, with touch emulation, a short landscape viewport, and 200% desktop zoom. Screen-reader behavior still needs verification with a dedicated assistive technology client.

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
│   │   └── gameEngine.js
│   ├── services/
│   │   ├── audioManager.js
│   │   ├── botDialogue.js
│   │   └── timerManager.js
│   └── ui/
│       ├── renderer.js
│       └── themeManager.js
└── tests/
    ├── ai.test.js
    ├── benchmark-ai.js
    ├── fixtures/
    │   └── originalMinimax.js
    ├── gameEngine.test.js
    ├── lifecycle.test.js
    ├── test_game.py            # Original Chromium scenarios and shared harness
    └── test_premium_ui.py      # Keyboard, status, accessibility, and layout regressions
```

## Architecture

Before Phase 3, one classic script owned board, turn, move count, scores, and mode flags alongside DOM references, timer handles, sound, and dialogue. A move changed DOM and rules in the same function. Win checks shared a line table but implemented matching separately. Restart reattached the board listener and reset several loose variables. Testing Minimax depended on evaluating the entire browser script with a fake DOM.

```text
index.html -> main.js
main.js -> gameController, gameEngine, renderer, themeManager
        -> timerManager, audioManager, botDialogue
gameController -> aiEngine, config
gameEngine     -> boardRules, config
aiEngine       -> boardRules, config
renderer       -> config

main.js passes gameEngine, renderer, timerManager, audioManager,
and botDialogue to gameController.
```

| Module | Responsibility |
| --- | --- |
| `main.js` | Constructs the game and its collaborators, binds controls and themes once, and renders the initial board. |
| `config.js` | Defines board size, empty-cell marker, countdown length, and computer move delay. |
| `boardRules.js` | Keeps the eight winning lines private and provides line matching, winning-cell calculation, and player switching. |
| `gameEngine.js` | Validates moves, owns round and score state, resolves wins, draws and timeouts, and resets rounds. |
| `aiEngine.js` | Searches a board snapshot for optimal moves and selects uniformly among empty cells on the random difficulty branch. |
| `gameController.js` | Coordinates human input, delayed computer turns, difficulty reads, hints, restarts, mode changes, and effects. |
| `renderer.js` | Binds gameplay inputs and renders marks, scores, announcements, countdown, controls, and CSS animation classes. |
| `themeManager.js` | Applies the selected body class without affecting gameplay. |
| `timerManager.js` | Runs one countdown at a time and invalidates replaced intervals. |
| `audioManager.js` | Reuses one lazily activated Web Audio context and schedules and cleans up synthesized notes. |
| `botDialogue.js` | Manages dialogue visibility and selects messages for the controller's triggers. |

The browser runs the module entry point after parsing the markup. Control events call the controller directly. The engine keeps board, current player, outcome, and scores in private state and returns detached snapshots. The renderer and AI consume snapshots. A result is recorded once with a reason, winner, and deduplicated winning cells. A restart resets round state to an empty board with X to move and keeps the same scores.

The controller owns mode flags and the pending computer move. It derives computer-turn eligibility from the mode and engine snapshot. The 500 ms callback checks the identity of its request before reading the current difficulty and attempting a move. Restart, mode changes, and round completion cancel pending work. The timer service uses the same identity check for each countdown. Speed mode shows five seconds at the start of each turn and schedules ticks only for human turns. When it reaches zero, the engine awards the point to the other player and the renderer displays the timeout result. CSS classes drive the existing animations without JavaScript animation timers.

When extending the game, add state transitions to the engine, effects and input coordination to the controller, and markup updates to the renderer or theme manager. Use snapshots and the existing service interfaces when adding tests. The replaceable clock and random function support deterministic tests of time and AI move selection.

## AI and hints

Minimax scores positions from the requesting player's perspective. A win scores `10 - depth`, a loss scores `depth - 10`, and a draw scores `0`. Depth counts simulated moves from the current board. The search prefers faster wins and later unavoidable defeats. When scores are equal, it chooses the earliest legal cell in row-major order. Alpha-beta pruning cuts off branches whose remaining moves cannot improve the choice. The search copies the input once and undoes each simulated move before proceeding.

| Difficulty | Minimax move | Random legal move |
| --- | ---: | ---: |
| Novice | 0% | 100% |
| Apprentice | 25% | 75% |
| Intermediate | 50% | 50% |
| Advanced | 75% | 25% |
| Expert | 100% | 0% |

Hints use Minimax for the player to move. They are available in active rounds and during the human turn in single-player mode. Expert's undefeated result applies to legal board moves. Speed mode can also award rounds on timeouts.

## Tests

Use Node.js 20+ for the dependency-free unit tests. The Chromium suite uses Python 3.11+, Playwright for Python 1.45+, and Chromium. By default it uses `/usr/bin/chromium`. Set `CHROMIUM_PATH` to a different executable if needed. All commands run from the repository root.

```sh
npm test
npm run test:browser
```

The AI tests import `aiEngine.js` directly. The independent, unpruned oracle covers 4,520 reachable nonterminal boards, including exact row-major tie-breaking. The Expert test uses the computer selection function and explores 569 completed human move sequences against Expert as O. It found 386 O wins, 183 draws, and zero X wins.

The browser suite starts a static server at an ephemeral port and loads `/TicTacToe/`. It uses a virtual clock and controlled random rolls. Network checks cover local styles, all 11 modules, and the two display fonts. A font failure scenario exercises the fallback. Sound checks exercise Web Audio with a real Chromium pointer gesture and observe oscillator types and context state.

### Phase 4 test mapping

All 38 existing unit and lifecycle scenarios and all 16 original Chromium scenarios remain in the suite. The browser assertions below follow the updated interface.

| Original coverage | Phase 4 assertion |
| --- | --- |
| Results in `#announce` and score elements | Assert the visible result, using human and computer labels in single player. The added suite checks the score announcement, outcome styling, and winning-cell names. |
| `popIn` and `hintPulse` on the card | Assert the same named animations on the mark or hint pseudo-element. Added checks cover retained move animation identity on theme changes and reduced motion. |
| Existing theme font families | Check the heading's computed family. Added checks verify local font loads and successful play with the font requests blocked. |
| Desktop and mobile control positions | Scroll to each control and verify it fits in the viewport. The added suite checks square boards, equal cells, unclipped text, target sizes and horizontal overflow across eight sizes and four themes. |
| Blank announcement in an active round | Check the current turn text. The added suite checks game status, thinking, timer progress and urgency, keyboard play and focus, legal-move prevention, hint announcements, and touch controls. |

| Coverage on `main` | Phase 3 coverage |
| --- | --- |
| 15 AI tests covering tactics, terminal positions, board protection, the exhaustive oracle, and Expert | All 15 retained, with exact tie-breaking and production Expert selection. Added random empty-cell sampling and terminal selection tests. |
| 14 browser scenarios covering cancellation, stale rounds, timeout, multiple wins, all difficulties, hints, draws, scoring, themes, audio, and dialogue | All 14 retained. Observable marks, scores, announcements, timer handles, and oscillator contexts replace classic script globals. Two new scenarios cover nested-path layout and timer and listener lifecycle. |
| No standalone engine or controller tests | 18 engine tests and three controller and timer lifecycle tests. |

## Minimax benchmark

```sh
npm run benchmark
```

The benchmark runs the original Phase 1 search as a local fixture from commit `1fa17c6` and calls the extracted Minimax directly. The depth-based runs use the same scoring, row-major move order, and bound updates. The unpruned run disables the cutoff through an option. Counter collection is separate from timing, and the benchmark checks the depth-based counts against Phase 2.

The early position is the empty board with X to move. The midgame position is `XOOEEEEXE` with X to move. The late position is `XOXOOXXEE` with O to move. `E` indicates an empty cell. Search calls include the root, and pruned branches count skipped legal siblings without their descendants.

| Position | Depth-based variant | Search calls | Terminal states | Pruned branches | Fewer calls with pruning |
| --- | --- | ---: | ---: | ---: | ---: |
| Early | Unpruned | 549,946 | 255,168 | 0 | |
| Early | Alpha-beta | 20,866 | 8,453 | 7,788 | 96.21% |
| Mid | Unpruned | 234 | 102 | 0 | |
| Mid | Alpha-beta | 104 | 39 | 32 | 55.56% |
| Late | Unpruned | 4 | 2 | 0 | |
| Late | Alpha-beta | 4 | 2 | 0 | 0% |

The original search had the same call and terminal counts as the depth-based unpruned search on these positions. The archived Phase 2 report for the original search measured 99.81020 ms early, 0.03537 ms mid, and 0.00057 ms late. That report measured the Phase 2 unpruned search at 66.18240, 0.02111, and 0.00045 ms, and alpha-beta at 2.11873, 0.00896, and 0.00048 ms.

For the Phase 3 comparison, both revisions ran in Codex Cloud on Node.js v24.22.3. Each run warms up the search and reports the median milliseconds per search over nine batches. The table uses the median from three paired runs. Millisecond values can vary with machine load, runtime, and JIT warmup, especially at sub-microsecond timings.

| Position | Variant | Phase 2 median ms | Phase 3 median ms |
| --- | --- | ---: | ---: |
| Early | Original fixture | 39.83382 | 40.41254 |
| Early | Depth-based unpruned | 30.98820 | 34.88741 |
| Early | Depth-based alpha-beta | 1.08367 | 1.26188 |
| Mid | Original fixture | 0.01301 | 0.01360 |
| Mid | Depth-based unpruned | 0.00931 | 0.01087 |
| Mid | Depth-based alpha-beta | 0.00408 | 0.00466 |
| Late | Original fixture | 0.00025 | 0.00024 |
| Late | Depth-based unpruned | 0.00019 | 0.00020 |
| Late | Depth-based alpha-beta | 0.00020 | 0.00020 |

Early alpha-beta timings ranged from 1.08302 to 1.13737 ms in Phase 2 and from 1.25787 to 1.33611 ms in Phase 3. Search counts, selected moves, and scores stayed consistent. The refactored early and midgame searches took longer in these runs, with a median increase below 0.2 ms for the pruned search.
