import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {minimax} from '../src/core/aiEngine.js';
import {minimax as originalMinimax} from './fixtures/originalMinimax.js';

const positions = [
    {
        stage: 'Early',
        position: 'EEEEEEEEE',
        player: 'X',
        iterations: 3,
        phase2Unpruned: [549946, 255168, 0],
        phase2Pruned: [20866, 8453, 7788]
    },
    {
        stage: 'Mid',
        position: 'XOOEEEEXE',
        player: 'X',
        iterations: 2000,
        phase2Unpruned: [234, 102, 0],
        phase2Pruned: [104, 39, 32]
    },
    {
        stage: 'Late',
        position: 'XOXOOXXEE',
        player: 'O',
        iterations: 15000,
        phase2Unpruned: [4, 2, 0],
        phase2Pruned: [4, 2, 0]
    }
];

function medianTime(search, board, player, iterations) {
    for (let i = 0; i < 2 * iterations; i++) search(board, player);
    const samples = Array.from({length: 9}, () => {
        const start = performance.now();
        for (let i = 0; i < iterations; i++) search(board, player);
        return (performance.now() - start) / iterations;
    });
    return samples.sort((a, b) => a - b)[4];
}

function collectCounts(board, player, prune) {
    const metrics = {calls: 0, terminals: 0, pruned: 0};
    const result = minimax(board, player, {prune, metrics});
    return {result, counts: [metrics.calls, metrics.terminals, metrics.pruned]};
}

const rows = [];
for (const {stage, position, player, iterations, phase2Unpruned, phase2Pruned} of positions) {
    const board = [...position];
    const original = originalMinimax(board, player);
    const unpruned = collectCounts(board, player, false);
    const pruned = collectCounts(board, player, true);
    assert.deepEqual(unpruned.counts, phase2Unpruned, `${stage} unpruned counts`);
    assert.deepEqual(pruned.counts, phase2Pruned, `${stage} pruned counts`);
    assert.deepEqual(pruned.result, unpruned.result, `${stage} optimal move and score`);
    assert.equal(Math.sign(original.score) * (player === 'X' ? -1 : 1) || 0, Math.sign(pruned.result.score));

    const variants = [
        // The original counters were measured at e72a5a2 and matched the unpruned search.
        ['Original (historical counts)', originalMinimax, phase2Unpruned],
        ['Depth-based unpruned', (board, player) => minimax(board, player, {prune: false}), unpruned.counts],
        ['Depth-based alpha-beta', minimax, pruned.counts]
    ];
    for (const [algorithm, search, [calls, terminals, skipped]] of variants) {
        rows.push({
            position: stage,
            algorithm,
            'Search calls': calls,
            terminals,
            'Pruned branches': skipped,
            'Median ms': medianTime(search, board, player, iterations).toFixed(5),
            'Fewer calls vs unpruned': `${(100 * (1 - calls / unpruned.counts[0])).toFixed(2)}%`
        });
    }
}
console.log(`Node ${process.version}`);
console.table(rows);
