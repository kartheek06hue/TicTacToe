import {BOARD_SIZE, EMPTY_CELL} from '../config.js';
import {getWinningCells, otherPlayer} from './boardRules.js';

export function createGameEngine(initialScores) {
    const scores = {X: 0, O: 0, ties: 0};

    function setScores(next) {
        for (const key of Object.keys(scores)) {
            const value = next?.[key];
            scores[key] =
                Number.isSafeInteger(value) && value >= 0 && value < Number.MAX_SAFE_INTEGER ? value : 0;
        }
    }

    setScores(initialScores);
    let board;
    let currentPlayer;
    let result;

    function restart() {
        board = Array(BOARD_SIZE).fill(EMPTY_CELL);
        currentPlayer = 'X';
        result = null;
    }

    function getState() {
        return {
            board: board.slice(),
            currentPlayer,
            scores: {...scores},
            result: result && {...result, winningCells: result.winningCells.slice()}
        };
    }

    function finish(reason, winner, winningCells = []) {
        result = {reason, winner, winningCells};
        scores[winner ?? 'ties']++;
    }

    function play(index) {
        if (
            result ||
            !Number.isInteger(index) ||
            index < 0 ||
            index >= BOARD_SIZE ||
            board[index] !== EMPTY_CELL
        ) {
            return false;
        }

        board[index] = currentPlayer;
        const winningCells = getWinningCells(board, currentPlayer);
        if (winningCells.length > 0) {
            finish('win', currentPlayer, winningCells);
        } else if (!board.includes(EMPTY_CELL)) {
            finish('draw', null);
        } else {
            currentPlayer = otherPlayer(currentPlayer);
        }
        return true;
    }

    function expireTurn() {
        if (result) return false;
        finish('timeout', otherPlayer(currentPlayer));
        return true;
    }

    restart();
    return {getState, play, expireTurn, restart, setScores};
}
