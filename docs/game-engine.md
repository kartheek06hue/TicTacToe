# Game engine

[gameEngine.js](../src/core/gameEngine.js) maintains one round at a time. It uses a flat array of nine cells in row-major order, indexed from 0 through 8. An empty cell is `E`. X moves first and X and O alternate after each accepted, nonterminal move. In single-player mode the human plays X and the computer plays O. The controller implements that mode.

[boardRules.js](../src/core/boardRules.js) checks three rows, three columns and two diagonals. A final move can complete two lines. The result contains the unique indices from all completed lines, and both lines can be highlighted. A winning line takes precedence over a full-board draw.

## Engine interface

| API                               | Behavior                                                                                                                                                                                                                |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createGameEngine(initialScores)` | Creates an empty board with X to move, optionally restoring `X`, `O` and `ties` totals.                                                                                                                                 |
| `getState()`                      | Returns `{board, currentPlayer, scores, result}` with copies of the board, scores, result and winning indices. An active result is `null`.                                                                              |
| `play(index)`                     | Returns a boolean. Rejects an index outside 0–8, a non-integer, an occupied cell, or a move after completion. An accepted move writes the mark and checks for a win, then a draw, then changes turns if play continues. |
| `expireTurn()`                    | Accepts an active round and awards the point to the current player's opponent, with reason `timeout` and no winning cells. It returns `false` for a finished round. The controller owns clock policy.                   |
| `restart()`                       | Clears board and result, resets the turn to X and retains totals. The controller handles cancellation and fresh deadlines.                                                                                              |
| `setScores(scores)`               | Replaces score totals from validated progress. Each invalid, negative or out-of-range field becomes zero. Board and result stay intact.                                                                                 |

Each finish has a reason (`win`, `draw` or `timeout`), winner (`X`, `O` or `null`) and winning-cell array. The engine increments exactly one counter per finish. Terminal guards reject repeated moves or expiry calls. The controller stops pending effects, then calls the app's match recorder once. The app reconciles scores with persisted lifetime results and handles stale-generation rejection separately.

The model works in Node and the browser because it only reads JavaScript data and shared rule functions. The UI and AI consume copies. Rendering a mark, highlighting a winning line, or showing a hint cannot mutate engine state. See [engine tests](../tests/gameEngine.test.js), [lifecycle tests](../tests/lifecycle.test.js), and [AI](ai-engine.md).
