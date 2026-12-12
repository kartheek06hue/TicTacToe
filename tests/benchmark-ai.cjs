const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {join} = require('node:path');
const {performance} = require('node:perf_hooks');
const {gameSource, loadMinimax} = require('./load-game.cjs');

const baselineSource = execFileSync('git', ['show', '1fa17c6:TicTacToe.js'], {
    cwd: join(__dirname, '..'),
    encoding: 'utf8'
});
const cutoff = 'if (alpha >= beta) break;';
assert.ok(gameSource.includes(cutoff), 'Could not locate the production cutoff');

// Toggle only the cutoff so scoring, move ordering and bound updates stay identical.
const unprunedSource = gameSource.replace(cutoff, '');

function instrument(source, baseline) {
    if (baseline) {
        return source
            .replace('function minimax(newBoard, player) {', '$&\n        metrics.calls++;')
            .replace(/return \{score: /g, 'metrics.terminals++; $&');
    }

    return source
        .replace('function search(currentPlayer, depth, alpha, beta) {', '$&\n        metrics.calls++;')
        .replace(/^(        if \(.+\)) (return (?:10 - depth|depth - 10|0);)$/gm,
            '$1 { metrics.terminals++; $2 }')
        .replace(cutoff, `if (alpha >= beta) {
            // Count skipped legal siblings once. Their descendants are omitted.
            metrics.pruned += simulatedBoard.slice(index + 1).filter(cell => cell === 'E').length;
            break;
        }`);
}

function measure(position, player, iterations, source, baseline) {
    const board = [...position];
    const metrics = {calls: 0, terminals: 0, pruned: 0};
    const result = loadMinimax(instrument(source, baseline), metrics)(board, player);
    assert.ok(metrics.calls > metrics.terminals && metrics.terminals > 0);

    // Time the uninstrumented source, with warmup and the median of nine batches.
    const search = loadMinimax(source);
    for (let i = 0; i < 2 * iterations; i++) search(board, player);
    const samples = Array.from({length: 9}, () => {
        const start = performance.now();
        for (let i = 0; i < iterations; i++) search(board, player);
        return (performance.now() - start) / iterations;
    });
    const ms = samples.sort((a, b) => a - b)[4];
    return {...metrics, ms, result};
}

const variants = [
    ['Original', baselineSource, true],
    ['Depth-based unpruned', unprunedSource, false],
    ['Depth-based alpha-beta', gameSource, false]
];

const rows = [];
for (const [stage, position, player, iterations] of [
    ['Early', 'EEEEEEEEE', 'X', 3],
    ['Mid', 'XOOEEEEXE', 'X', 2000],
    ['Late', 'XOXOOXXEE', 'O', 15000]
]) {
    const results = variants.map(([, source, baseline]) => measure(position, player, iterations, source, baseline));
    const [original, unpruned, pruned] = results;
    assert.equal(original.calls, unpruned.calls);
    assert.equal(original.terminals, unpruned.terminals);
    assert.equal(pruned.result.score, unpruned.result.score);
    assert.equal(Math.sign(original.result.score) * (player === 'X' ? -1 : 1) || 0,
        Math.sign(pruned.result.score));

    for (const [index, {calls, terminals, pruned, ms}] of results.entries()) {
        rows.push({
            position: stage,
            algorithm: variants[index][0],
            'Search calls': calls,
            terminals,
            'Pruned branches': pruned,
            'Median ms': ms.toFixed(5),
            'Fewer calls vs unpruned': `${(100 * (1 - calls / unpruned.calls)).toFixed(2)}%`
        });
    }
}
console.log(`Node ${process.version}`);
console.table(rows);
