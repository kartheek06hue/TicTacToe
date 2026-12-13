import {MODES} from '../../src/config.js';
import {createGameEngine} from '../../src/core/gameEngine.js';
import {createMatch} from '../../src/core/matchHistory.js';

export const sequences = {
    X: [0, 3, 1, 4, 2],
    O: [0, 3, 1, 4, 8, 5],
    draw: [0, 1, 2, 4, 3, 5, 7, 6, 8],
    double: [0, 1, 2, 3, 6, 5, 8, 7, 4],
    timeout: [4, 0],
    emptyTimeout: []
};

export function matchFixture(
    id,
    {
        mode = MODES.local,
        outcome = 'X',
        difficulty = 1,
        speedMode = false,
        elapsedMs = 4600,
        time = Date.UTC(2026, 0, 1),
        levels
    } = {}
) {
    const game = createGameEngine();
    for (const move of sequences[outcome]) game.play(move);
    const timeout = outcome.toLowerCase().includes('timeout');
    if (timeout) game.expireTurn();
    const state = game.getState();
    const computerLevels =
        mode === MODES.single
            ? (levels ?? Array(state.board.filter((mark) => mark === 'O').length).fill(difficulty))
            : [];
    return createMatch(state, {
        id: `round-${id}`,
        now: () => time,
        mode,
        speedMode: timeout || speedMode,
        computerLevels,
        durationMs: elapsedMs
    });
}
