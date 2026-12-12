# Tic Tac Toe Game

A browser-based Tic Tac Toe game built with HTML, CSS, and vanilla JavaScript.

## Features

- Local two-player play and single-player play against a computer opponent
- Five bot difficulties, move hints, and an optional five-second turn timer
- Round scores, winning-cell highlights, sound effects, and a bot dialogue bubble
- Four themes and a responsive layout

## Technologies Used

- HTML5
- CSS3
- JavaScript (ES6)

## How to Play

1. Open the `index.html` file in a web browser.
2. Choose local play or play as X against the computer, which plays as O.
3. The game automatically checks for a winner or a draw after each move.
4. Click the restart button to start a new game.

## Project Structure

/TicTacToe  
├── index.html  
├── style.css  
└── TicTacToe.js  


## Live Demo

[https://kartheek06hue.github.io/TicTacToe/]

## AI and hints

Minimax scores each position from the requesting player's perspective. A win scores `10 - depth`, a loss scores `depth - 10`, and a draw scores `0`. Depth counts the moves simulated from the current board. This makes a guaranteed win outrank a draw, a draw outrank a defeat, and a faster win or a later unavoidable defeat score higher. Equal scores use the first legal cell in row-major order.

Alpha-beta pruning tracks the best lower and upper bounds the two players can already guarantee. When those bounds meet or cross, the remaining moves in that branch cannot improve the decision. The search copies the live board once and undoes each simulated move before exploring another branch or cutting off the search.

The bot uses the selected difficulty when its pending move runs. The random branch samples uniformly from the empty cells.

| Difficulty | Minimax move | Random legal move |
| --- | ---: | ---: |
| Novice | 0% | 100% |
| Apprentice | 25% | 75% |
| Intermediate | 50% | 50% |
| Advanced | 75% | 25% |
| Expert | 100% | 0% |

Hints always use Minimax for the current player. In single-player mode, hints are available during the human's turn. Finished rounds have no hints. Expert's undefeated result covers legal moves on the board. Speed mode can also award a round on a timeout.

## Tests

Run both suites from the repository root.

```sh
node --test tests/ai.test.cjs
python3 -B -m unittest discover -s tests -v
```

The AI suite uses the built-in test runner in Node.js 20+. It compares scores and optimal moves against an independent unpruned solver on all 4,520 distinct reachable nonterminal positions. It also explores all 569 completed human move sequences against Expert as O and finds 386 O wins, 183 draws, and zero X wins.

The browser suite uses Python 3.11+, Playwright 1.45+ for Python, and Chromium. It starts a local HTTP server automatically and includes the five Phase 1 regressions. Set `CHROMIUM_PATH` if Chromium is installed somewhere other than `/usr/bin/chromium`. The tests use controlled random rolls and a virtual browser clock. Sound checks cover browser audio execution and oscillator scheduling.

## Minimax benchmark

```sh
node tests/benchmark-ai.cjs
```

The script reads the original search from Git commit `1fa17c6`, which must be available locally. The depth-based variants use the same scoring and row-major move order. The unpruned variant disables only the cutoff. Search calls include the root position. Each pruned branch is a skipped legal sibling move. Its descendants are excluded from the count. Instrumentation runs only in the benchmark.

Measured in Codex Cloud using Node.js v24.22.3. Times are median milliseconds per search over nine batches after warmup and will vary by machine and runtime.

| Position | Algorithm | Search calls | Terminal states | Pruned branches | Median ms | Fewer calls vs. depth-based unpruned |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Early | Original | 549,946 | 255,168 | 0 | 99.81020 | 0.00% |
| Early | Depth-based unpruned | 549,946 | 255,168 | 0 | 66.18240 | 0.00% |
| Early | Depth-based alpha-beta | 20,866 | 8,453 | 7,788 | 2.11873 | 96.21% |
| Mid | Original | 234 | 102 | 0 | 0.03537 | 0.00% |
| Mid | Depth-based unpruned | 234 | 102 | 0 | 0.02111 | 0.00% |
| Mid | Depth-based alpha-beta | 104 | 39 | 32 | 0.00896 | 55.56% |
| Late | Original | 4 | 2 | 0 | 0.00057 | 0.00% |
| Late | Depth-based unpruned | 4 | 2 | 0 | 0.00045 | 0.00% |
| Late | Depth-based alpha-beta | 4 | 2 | 0 | 0.00048 | 0.00% |

The early position is the empty board with X to move. The midgame position is `XOOEEEEXE` with X to move. The late position is `XOXOOXXEE` with O to move. The strings list cells in row-major order and use `E` for empty cells.
