import {EMPTY_CELL} from '../config.js';
import {hasWinningLine, otherPlayer} from './boardRules.js';

// The benchmark can disable cutoffs and collect counters on this same search.
export function minimax(board, player, {prune = true, metrics} = {}) {
    const opponent = otherPlayer(player);
    const simulatedBoard = board.slice();
    let bestIndex;

    function search(currentPlayer, depth, alpha, beta) {
        if (metrics) metrics.calls++;
        // Scores are relative to the requesting player. Depth counts simulated moves.
        if (hasWinningLine(simulatedBoard, player)) {
            if (metrics) metrics.terminals++;
            return 10 - depth;
        }
        if (hasWinningLine(simulatedBoard, opponent)) {
            if (metrics) metrics.terminals++;
            return depth - 10;
        }
        if (!simulatedBoard.includes(EMPTY_CELL)) {
            if (metrics) metrics.terminals++;
            return 0;
        }

        const maximizing = currentPlayer === player;
        const nextPlayer = maximizing ? opponent : player;
        let bestScore = maximizing ? -Infinity : Infinity;

        for (let index = 0; index < simulatedBoard.length; index++) {
            if (simulatedBoard[index] !== EMPTY_CELL) continue;

            simulatedBoard[index] = currentPlayer;
            const score = search(nextPlayer, depth + 1, alpha, beta);
            simulatedBoard[index] = EMPTY_CELL;

            if (maximizing ? score > bestScore : score < bestScore) {
                bestScore = score;
                if (depth === 0) bestIndex = index;
            }

            if (maximizing) {
                alpha = Math.max(alpha, bestScore);
            } else {
                beta = Math.min(beta, bestScore);
            }
            // The other player already has an alternative at least as good.
            if (prune && alpha >= beta) {
                if (metrics) {
                    // Count skipped legal siblings, excluding their descendants.
                    for (let sibling = index + 1; sibling < simulatedBoard.length; sibling++) {
                        if (simulatedBoard[sibling] === EMPTY_CELL) metrics.pruned++;
                    }
                }
                break;
            }
        }

        return bestScore;
    }

    const score = search(player, 0, -Infinity, Infinity);
    return {index: bestIndex, score};
}

export function chooseComputerMove(board, player, perfectPlayProbability, random = Math.random) {
    if (hasWinningLine(board, player) || hasWinningLine(board, otherPlayer(player))) return undefined;

    const emptyCells = [];
    for (let i = 0; i < board.length; i++) {
        if (board[i] === EMPTY_CELL) emptyCells.push(i);
    }
    if (emptyCells.length === 0) return undefined;

    if (random() < perfectPlayProbability) return minimax(board, player).index;
    return emptyCells[Math.floor(random() * emptyCells.length)];
}
