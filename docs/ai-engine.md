# AI engine

Tic-Tac-Toe is a finite, deterministic, two-player, zero-sum, perfect-information game. The entire board is visible, each legal move has a predictable result, and the eventual win for one player is the other player's loss.

## Search and difficulty

[minimax](../src/core/aiEngine.js) treats the requesting player as the maximizer and the opponent as the minimizer. The terminal values from the requester's perspective are `10 - depth` for a win, `depth - 10` for a loss, and `0` for a draw. Depth counts simulated moves from the input position. This prefers faster wins and makes an unavoidable loss less costly when it occurs later. The function copies the board once, marks one empty cell, recurses, then restores the cell before considering another move or taking a cutoff.

Alpha tracks a score the maximizer can already secure and beta tracks a score the minimizer can already enforce. When alpha reaches beta, further siblings cannot improve the decision along that path. The search considers cells from index 0 to 8 and updates the root choice only for a strictly better score, so ties choose the earliest legal cell in row-major order. A terminal position has no suggested index.

The percentages below select the Minimax branch. The other branch samples uniformly among legal empty cells and can coincidentally choose the same move. The selector returns no move for terminal boards. Computer turns read the selected level at callback time. Hints always use Minimax for the current human player and report a suggested row and column. They are available only during active human turns.

| Difficulty   | Minimax branch | Random branch |
| ------------ | -------------: | ------------: |
| Novice       |             0% |          100% |
| Apprentice   |            25% |           75% |
| Intermediate |            50% |           50% |
| Advanced     |            75% |           25% |
| Expert       |           100% |            0% |

## Exhaustive verification

[The test suite](../tests/ai.test.js) generates all **4,520 reachable nonterminal board positions** from legal alternate moves and compares the production search with an independent unpruned reference solver, including score and exact tie-breaking. A second test enumerates **569 completed legal human move sequences** with Expert as O, using the production selector for every computer turn. It observes **386 computer wins, 183 draws and zero human wins**. Expert is unbeatable under legal board play. Speed-mode timeout decisions and external interference are outside that proof. The sequence counts describe the enumerated tree, and the 386/569 fraction does not estimate a human player's real-world loss probability.

## Search benchmark

Run `npm run benchmark`. The benchmark uses the original Phase 1 outcome-only search fixture from [commit 1fa17c6](https://github.com/kartheek06hue/TicTacToe/commit/1fa17c6) and both settings of the production depth-based search. The unpruned and alpha-beta variants use the same scoring and row-major order. The former disables cutoff. Each recursive count includes the root. A pruned branch is a skipped legal sibling, with descendants excluded. The original fixture has the same search call and terminal counts as the depth-based unpruned variant on these cases.

| Position and next turn  | Original / unpruned calls | Alpha-beta calls | Unpruned / alpha-beta terminals | Pruned siblings | Reduction in calls |
| ----------------------- | ------------------------: | ---------------: | ------------------------------: | --------------: | -----------------: |
| Early, `EEEEEEEEE`, X   |                   549,946 |           20,866 |                 255,168 / 8,453 |           7,788 |             96.21% |
| Midgame, `XOOEEEEXE`, X |                       234 |              104 |                        102 / 39 |              32 |             55.56% |
| Late, `XOXOOXXEE`, O    |                         4 |                4 |                           2 / 2 |               0 |                 0% |

These counts are deterministic for the given search order, positions and scoring. They were carried from Phase 2 through the Phase 6 CI gate and reproduced during Phase 7. The late position shows no reduction. In a generalized tree with branching factor `b` (moves per node) and depth `d` (moves searched), exhaustive Minimax has an `O(b^d)` worst-case time bound. Cutoffs depend on move order and position. This game has at most nine plies, with fewer candidates at each successive position.

### Historical timings

The archived Phase 2 original/unpruned/alpha-beta results were **99.81020 / 66.18240 / 2.11873 ms** early, **0.03537 / 0.02111 / 0.00896 ms** midgame and **0.00057 / 0.00045 / 0.00048 ms** late. The preserved record for those initial results does not specify the runner or timing sample details.

The later paired comparison ran both Phase 2 and Phase 3 revisions in Codex Cloud on Node 24.22.3. Each process warmed up the search and took the median per search over nine batches. The table is the median of three paired runs. Counters and timing are measured separately.

| Position | Algorithm              | Phase 2 median ms | Phase 3 median ms |
| -------- | ---------------------- | ----------------: | ----------------: |
| Early    | Original fixture       |          39.83382 |          40.41254 |
| Early    | Depth-based unpruned   |          30.98820 |          34.88741 |
| Early    | Depth-based alpha-beta |           1.08367 |           1.26188 |
| Midgame  | Original fixture       |           0.01301 |           0.01360 |
| Midgame  | Depth-based unpruned   |           0.00931 |           0.01087 |
| Midgame  | Depth-based alpha-beta |           0.00408 |           0.00466 |
| Late     | Original fixture       |           0.00025 |           0.00024 |
| Late     | Depth-based unpruned   |           0.00019 |           0.00020 |
| Late     | Depth-based alpha-beta |           0.00020 |           0.00020 |

Early alpha-beta medians across those runs ranged from 1.08302 to 1.13737 ms for Phase 2 and 1.25787 to 1.33611 ms for Phase 3. Moves, scores and search counts agreed. The early and midgame refactor deltas for the pruned search were below 0.2 ms. The [Phase 6 main CI](https://github.com/kartheek06hue/TicTacToe/actions/runs/49073363060) verified the deterministic counts again. Wall time varies with host load, runtime version and JIT warmup, especially for sub-microsecond samples. Use the call counts when comparing search-tree size, and measure wall time in a controlled environment for any latency claim.
