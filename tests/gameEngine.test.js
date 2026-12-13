import assert from 'node:assert/strict';
import test from 'node:test';
import {createGameEngine} from '../src/core/gameEngine.js';

const emptyBoard = Array(9).fill('E');
const zeroScores = {X: 0, O: 0, ties: 0};

function playSequence(game, ...moves) {
    for (const index of moves) assert.equal(game.play(index), true);
}

test('a new game starts with an empty board, X to move, and zero scores', () => {
    assert.deepEqual(createGameEngine().getState(), {
        board: emptyBoard,
        currentPlayer: 'X',
        scores: zeroScores,
        result: null
    });
});

test('valid moves apply marks and alternate the turn', () => {
    const game = createGameEngine();
    assert.equal(game.play(0), true);
    assert.deepEqual(game.getState().board, [...'XEEEEEEEE']);
    assert.equal(game.getState().currentPlayer, 'O');
    assert.equal(game.play(8), true);
    assert.deepEqual(game.getState().board, [...'XEEEEEEEO']);
    assert.equal(game.getState().currentPlayer, 'X');
});

test('invalid input and out-of-range moves leave all state intact', () => {
    const game = createGameEngine();
    const before = game.getState();
    for (const index of [undefined, null, '0', true, {}, NaN, Infinity, 1.5, -1, 9]) {
        assert.equal(game.play(index), false);
        assert.deepEqual(game.getState(), before);
    }
});

test('playing an occupied cell leaves all state intact', () => {
    const game = createGameEngine();
    playSequence(game, 4);
    const before = game.getState();
    assert.equal(game.play(4), false);
    assert.deepEqual(game.getState(), before);
});

for (const [a, b, c] of ['012', '345', '678', '036', '147', '258', '048', '246'].map((line) =>
    [...line].map(Number)
)) {
    test(`X wins on line ${a}${b}${c} and scores once`, () => {
        const game = createGameEngine();
        const [firstO, secondO] = [...emptyBoard.keys()].filter((index) => ![a, b, c].includes(index));
        playSequence(game, a, firstO, b, secondO, c);
        assert.deepEqual(game.getState().result, {reason: 'win', winner: 'X', winningCells: [a, b, c]});
        assert.deepEqual(game.getState().scores, {X: 1, O: 0, ties: 0});
    });
}

test('two simultaneous lines return all five distinct cells and award one point', () => {
    const game = createGameEngine();
    playSequence(game, 0, 1, 2, 3, 6, 5, 8, 7, 4);
    const {result, scores} = game.getState();
    assert.equal(result.reason, 'win');
    assert.equal(result.winner, 'X');
    assert.deepEqual(result.winningCells.sort(), [0, 2, 4, 6, 8]);
    assert.deepEqual(scores, {X: 1, O: 0, ties: 0});
});

test('O can win and the finished round ignores further moves and timeouts', () => {
    const game = createGameEngine();
    playSequence(game, 0, 3, 1, 4, 8, 5);
    const before = game.getState();
    assert.deepEqual(before.result, {reason: 'win', winner: 'O', winningCells: [3, 4, 5]});
    assert.deepEqual(before.scores, {X: 0, O: 1, ties: 0});
    assert.equal(game.play(2), false);
    assert.equal(game.expireTurn(), false);
    assert.deepEqual(game.getState(), before);
});

test('a full board without a winner awards a tie once', () => {
    const game = createGameEngine();
    playSequence(game, 0, 1, 2, 4, 3, 5, 7, 6, 8);
    assert.deepEqual(game.getState().result, {reason: 'draw', winner: null, winningCells: []});
    assert.equal(game.expireTurn(), false);
    assert.deepEqual(game.getState().scores, {X: 0, O: 0, ties: 1});
});

test('restart resets the round and carries scores into subsequent rounds', () => {
    const game = createGameEngine();
    playSequence(game, 0, 1, 3, 4, 6);
    game.restart();
    assert.deepEqual(game.getState(), {
        board: emptyBoard,
        currentPlayer: 'X',
        scores: {X: 1, O: 0, ties: 0},
        result: null
    });
    playSequence(game, 0, 1, 3, 4, 6);
    assert.deepEqual(game.getState().scores, {X: 2, O: 0, ties: 0});
});

test('timeout awards the point to the waiting player without highlighting or placing a mark', () => {
    const game = createGameEngine();
    assert.equal(game.expireTurn(), true);
    assert.deepEqual(game.getState().result, {reason: 'timeout', winner: 'O', winningCells: []});
    assert.deepEqual(game.getState().board, emptyBoard);
    assert.equal(game.play(0), false);
    assert.equal(game.expireTurn(), false);
    game.restart();
    playSequence(game, 0);
    assert.equal(game.expireTurn(), true);
    assert.deepEqual(game.getState(), {
        board: [...'XEEEEEEEE'],
        currentPlayer: 'O',
        scores: {X: 1, O: 1, ties: 0},
        result: {reason: 'timeout', winner: 'X', winningCells: []}
    });
});

test('snapshots and engine instances have independent state', () => {
    const game = createGameEngine();
    const anotherGame = createGameEngine();
    playSequence(game, 0, 3, 1, 4, 2);
    const before = game.getState();
    const snapshot = game.getState();
    snapshot.board.fill('O');
    snapshot.scores.X = 99;
    snapshot.result.winner = 'O';
    snapshot.result.winningCells.length = 0;
    assert.deepEqual(game.getState(), before);
    assert.deepEqual(anotherGame.getState(), {
        board: emptyBoard,
        currentPlayer: 'X',
        scores: zeroScores,
        result: null
    });
    game.restart();
    assert.deepEqual(before.board, [...'XXXOOEEEE']);
});
