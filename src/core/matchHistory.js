import {AI_LEVELS, BOARD_SIZE, EMPTY_CELL, MODES} from '../config.js';
import {getWinningCells} from './boardRules.js';

export const MAX_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;

export function createId() {
    return (
        globalThis.crypto?.randomUUID?.() ??
        `match-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
    );
}

export function classifyDifficulty(levels) {
    const distinct = new Set(levels);
    if (distinct.size === 0) return 'none';
    if (distinct.size > 1) return 'mixed';
    return String(levels[0]);
}

function humanOutcome(winner) {
    return winner === null ? 'draw' : winner === 'X' ? 'win' : 'loss';
}

export function createMatch(state, {id, now, mode, speedMode, computerLevels, durationMs}) {
    if (!state.result) return null;
    const {reason, winner, winningCells} = state.result;
    return {
        id,
        completedAt: new Date(now()).toISOString(),
        mode,
        difficulty: mode === MODES.single ? classifyDifficulty(computerLevels) : null,
        computerLevels: computerLevels.slice(),
        winner,
        reason,
        humanOutcome: mode === MODES.single ? humanOutcome(winner) : null,
        speedMode,
        moveCount: state.board.filter((mark) => mark !== EMPTY_CELL).length,
        durationMs:
            Number.isInteger(durationMs) && durationMs >= 0 && durationMs <= MAX_DURATION_MS
                ? durationMs
                : null,
        board: state.board.slice(),
        winningCells: winningCells.slice()
    };
}

function validResult({reason, winner, speedMode, winningCells, mode}, xCount, oCount, xCells, oCells) {
    const noLine = xCells.length === 0 && oCells.length === 0;
    if (!Array.isArray(winningCells)) return false;
    if (reason === 'draw') {
        return winner === null && xCount + oCount === BOARD_SIZE && noLine && winningCells.length === 0;
    }
    if (winner !== 'X' && winner !== 'O') return false;
    if (reason === 'timeout') {
        const waitingPlayer = xCount === oCount ? 'O' : 'X';
        return (
            speedMode &&
            winner === waitingPlayer &&
            noLine &&
            xCount + oCount < BOARD_SIZE &&
            winningCells.length === 0 &&
            (mode === MODES.local || winner === 'O')
        );
    }
    const cells = winner === 'X' ? xCells : oCells;
    const opponentCells = winner === 'X' ? oCells : xCells;
    const correctTurn = winner === 'X' ? xCount === oCount + 1 : xCount === oCount;
    return (
        reason === 'win' &&
        correctTurn &&
        opponentCells.length === 0 &&
        cells.length !== 0 &&
        winningCells.length === cells.length &&
        cells.every((index) => winningCells.includes(index))
    );
}

export function validateMatch(data) {
    if (!data || typeof data !== 'object') return null;
    const {
        id,
        completedAt,
        mode,
        difficulty,
        computerLevels,
        winner,
        reason,
        humanOutcome: outcome,
        speedMode,
        moveCount,
        board,
        winningCells
    } = data;
    const durationMs = data.durationMs ?? null;
    if (
        typeof id !== 'string' ||
        !idPattern.test(id) ||
        typeof completedAt !== 'string' ||
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(completedAt)
    )
        return null;
    const timestamp = new Date(completedAt);
    if (!Number.isFinite(timestamp.valueOf()) || timestamp.toISOString() !== completedAt) return null;
    if (
        (mode !== MODES.single && mode !== MODES.local) ||
        typeof speedMode !== 'boolean' ||
        !Array.isArray(board) ||
        board.length !== BOARD_SIZE ||
        Array.from(board).some((mark) => !['X', 'O', EMPTY_CELL].includes(mark)) ||
        (durationMs !== null &&
            (!Number.isSafeInteger(durationMs) || durationMs < 0 || durationMs > MAX_DURATION_MS))
    )
        return null;

    const xCount = board.filter((mark) => mark === 'X').length;
    const oCount = board.filter((mark) => mark === 'O').length;
    if (moveCount !== xCount + oCount || xCount < oCount || xCount > oCount + 1) return null;
    const xCells = getWinningCells(board, 'X');
    const oCells = getWinningCells(board, 'O');
    if (!validResult(data, xCount, oCount, xCells, oCells)) return null;
    if (
        reason === 'win' &&
        !winningCells.some((index) => {
            const prior = board.slice();
            prior[index] = EMPTY_CELL;
            return getWinningCells(prior, winner).length === 0;
        })
    )
        return null;
    if (
        !Array.isArray(computerLevels) ||
        (mode === MODES.single
            ? computerLevels.length !== oCount ||
              Array.from(computerLevels).some((level) => !AI_LEVELS.includes(level)) ||
              difficulty !== classifyDifficulty(computerLevels) ||
              outcome !== humanOutcome(winner)
            : computerLevels.length !== 0 || difficulty !== null || outcome !== null)
    )
        return null;

    return {
        id,
        completedAt,
        mode,
        difficulty,
        computerLevels: computerLevels.slice(),
        winner,
        reason,
        humanOutcome: outcome,
        speedMode,
        moveCount,
        durationMs,
        board: board.slice(),
        winningCells: winningCells.slice()
    };
}

export function newestFirst(matches) {
    return matches
        .slice()
        .reverse()
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}

export function filterMatches(matches, {mode = '', difficulty = '', outcome = '', speed = ''} = {}) {
    return newestFirst(
        matches.filter(
            (match) =>
                (!mode || match.mode === mode) &&
                (!difficulty || match.difficulty === difficulty) &&
                (!speed || (speed === 'speed') === match.speedMode) &&
                (!outcome ||
                    (outcome === 'timeout'
                        ? match.reason === 'timeout'
                        : outcome === 'draw'
                          ? match.reason === 'draw'
                          : outcome === 'X' || outcome === 'O'
                            ? match.mode === MODES.local && match.winner === outcome
                            : match.humanOutcome === outcome))
        )
    );
}
