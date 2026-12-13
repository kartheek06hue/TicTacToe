import assert from 'node:assert/strict';
import test from 'node:test';
import {chooseComputerMove, minimax} from '../src/core/aiEngine.js';

const lines = ['012', '345', '678', '036', '147', '258', '048', '246'];
const otherPlayer = (player) => (player === 'X' ? 'O' : 'X');
const legalMoves = (board) => [...board.keys()].filter((index) => board[index] === 'E');

function outcome(board) {
    for (const [a, b, c] of lines) {
        if (board[a] !== 'E' && board[a] === board[b] && board[b] === board[c]) {
            return board[a];
        }
    }
    return board.includes('E') ? undefined : 'draw';
}

function withMove(board, index, player) {
    const next = [...board];
    next[index] = player;
    return next;
}

// Unpruned negamax oracle. It copies each child and scores for the side to move.
function referenceScore(board, player, depth) {
    const result = outcome(board);
    if (result === 'draw') return 0;
    if (result) return result === player ? 10 - depth : depth - 10;

    return (
        Math.max(
            ...legalMoves(board).map(
                (index) => -referenceScore(withMove(board, index, player), otherPlayer(player), depth + 1)
            )
        ) || 0
    );
}

function referenceMoves(board, player) {
    return legalMoves(board).map((index) => ({
        index,
        score: -referenceScore(withMove(board, index, player), otherPlayer(player), 1) || 0
    }));
}

const tacticalCases = [
    ['takes an immediate win as X', 'XOXOXEEOE', 'X', [6, 8], 9],
    ['takes an immediate win as O', 'XOXEOEXEE', 'O', [7], 9],
    ['blocks an immediate win and saves a draw', 'XXEEOEEEE', 'O', [2], 0],
    ['takes a win in three plies over a win in five', 'XOOEEEEXE', 'X', [6, 8], 7],
    ['delays an unavoidable defeat as O', 'XOEXEEEEE', 'O', [6], -6],
    ['delays an unavoidable defeat as X', 'XXOEEOEEE', 'X', [8], -6],
    ['creates a fork', 'XOXOEEXEE', 'O', [4], 7],
    ['defends opposite corners by taking an edge', 'XEEEOEEEX', 'O', [1, 3, 5, 7], 0],
    ['finds a legal drawing move on an empty board', 'EEEEEEEEE', 'X', [0, 1, 2, 3, 4, 5, 6, 7, 8], 0],
    ['takes a win over a draw on a nearly full board', 'XOXOOXXEE', 'O', [7], 9],
    ['takes the only remaining move for a draw', 'XOXOXXOEO', 'X', [7], 0]
];

for (const [name, position, player, indices, expectedScore] of tacticalCases) {
    test(name, () => {
        const {index, score} = minimax([...position], player);
        assert.ok(indices.includes(index), `Expected a move in [${indices}], got ${index}`);
        assert.equal(score, expectedScore);
    });
}

test('terminal positions return a score with no move', () => {
    for (const [position, player, score] of [
        ['XXXOOEEEE', 'X', 10],
        ['XXXOOEEEE', 'O', -10],
        ['XOXEOEXOE', 'O', 10],
        ['XOXEOEXOE', 'X', -10],
        ['XOXOXXOOO', 'X', -10],
        ['XOXOXXOOO', 'O', 10],
        ['XOXOXXOXO', 'O', 0]
    ]) {
        assert.deepEqual(minimax([...position], player), {index: undefined, score}, position);
    }
});

test('search leaves the caller board intact across calls and accepts frozen input', () => {
    const board = [...'XOOEEEEXE'];
    const before = [...board];
    const result = minimax(board, 'X');
    assert.deepEqual(board, before);
    assert.deepEqual(minimax(Object.freeze(board), 'X'), result);
});

test('alpha-beta agrees with the oracle on every reachable nonterminal board', (t) => {
    const visited = new Set();

    function visit(board, player) {
        const position = board.join('');
        if (outcome(board) || visited.has(position)) return;
        visited.add(position);

        const moves = referenceMoves(board, player);
        const expectedScore = Math.max(...moves.map((move) => move.score));
        const {index, score} = minimax(board, player);
        assert.equal(score, expectedScore, `${position}, ${player} to move`);
        assert.ok(
            moves.some((move) => move.index === index && move.score === expectedScore),
            `${position}, ${player} to move, selected index ${index}`
        );

        assert.equal(
            index,
            moves.find((move) => move.score === expectedScore).index,
            `${position}, ${player} to move, first optimal move`
        );

        for (const move of moves) {
            visit(withMove(board, move.index, player), otherPlayer(player));
        }
    }

    visit(Array(9).fill('E'), 'X');
    assert.equal(visited.size, 4520);
    t.diagnostic(`Verified ${visited.size} distinct reachable nonterminal boards.`);
});

test('Expert as O never loses against any legal sequence of X moves', (t) => {
    const results = {X: 0, O: 0, draw: 0};

    function play(board, player) {
        const result = outcome(board);
        if (result) {
            results[result]++;
            return;
        }

        if (player === 'O') {
            const index = chooseComputerMove(board, player, 1, () => 0.999);
            assert.equal(board[index], 'E');
            play(withMove(board, index, player), 'X');
            return;
        }

        for (const index of legalMoves(board)) {
            play(withMove(board, index, player), 'O');
        }
    }

    play(Array(9).fill('E'), 'X');
    assert.equal(results.X, 0);
    assert.ok(results.O > 0 && results.draw > 0);
    t.diagnostic(`${results.X} X wins, ${results.O} O wins, ${results.draw} draws.`);
});

test('the random branch samples each empty cell in row-major order', () => {
    const board = Object.freeze([...'XEOEEXEOE']);
    const empty = [1, 3, 4, 6, 8];
    for (const [bucket, index] of empty.entries()) {
        const rolls = [0, (bucket + 0.5) / empty.length];
        assert.equal(
            chooseComputerMove(board, 'X', 0, () => rolls.shift()),
            index
        );
    }
});

test('computer selection returns no move in completed positions', () => {
    for (const position of ['XXXOOEEEE', 'XOXOXXOXO']) {
        assert.equal(
            chooseComputerMove([...position], 'O', 0, () => 0),
            undefined
        );
    }
});
