import assert from 'node:assert/strict';
import test from 'node:test';
import {calculateStatistics, createAggregate, extendAggregate} from '../src/core/statisticsEngine.js';
import {chooseComputerMove, minimax} from '../src/core/aiEngine.js';
import {createGameEngine} from '../src/core/gameEngine.js';
import {downloadData} from '../src/services/exportManager.js';
import {createStorageManager, HISTORY_LIMIT} from '../src/services/storageManager.js';
import {matchFixture} from './fixtures/matches.js';

function seededRandom(seed) {
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 2 ** 32;
    };
}

test('generated legal rounds preserve turns, AI input, and exactly-once scoring', () => {
    const seed = 0x71c7ac;
    const random = seededRandom(seed);
    const game = createGameEngine();
    for (let round = 0; round < 150; round++) {
        const context = `seed=${seed}, round=${round}`;
        game.restart();
        const priorScores = game.getState().scores;
        for (let turn = 0; turn < 9 && !game.getState().result; turn++) {
            const {board, currentPlayer} = game.getState();
            const player = turn % 2 ? 'O' : 'X';
            assert.equal(currentPlayer, player, context);
            assert.equal(board.filter((mark) => mark === 'X').length, Math.ceil(turn / 2), context);
            assert.equal(board.filter((mark) => mark === 'O').length, Math.floor(turn / 2), context);
            const original = [...board];
            const index = chooseComputerMove(Object.freeze(board), player, (round % 5) / 4, random);
            assert.equal(board[index], 'E', context);
            assert.deepEqual(board, original, context);
            if (round % 7 === 0 && turn === 4) assert.equal(game.expireTurn(), true, context);
            else assert.equal(game.play(index), true, context);
        }
        const {scores, result} = game.getState();
        assert.ok(result, context);
        const awarded = result.winner ?? 'ties';
        for (const counter of Object.keys(scores)) {
            assert.equal(scores[counter] - priorScores[counter], Number(counter === awarded), context);
        }
        assert.equal(game.expireTurn(), false, context);
        assert.equal(game.play(0), false, context);
        assert.deepEqual(game.getState().scores, scores, context);
    }
});

test('seeded match stream retains 500 rounds and keeps its exact lifetime statistics through a reload', () => {
    const seed = 0x5c0e;
    const random = seededRandom(seed);
    let raw = null;
    const adapter = {
        getItem: () => raw,
        setItem: (_, value) => {
            raw = value;
        }
    };
    const getStorage = () => adapter;
    const manager = createStorageManager({getStorage, newId: () => 'new-generation'});
    const original = manager.getProgress().id;
    const matches = Array.from({length: HISTORY_LIMIT + 43}, (_, index) =>
        matchFixture(index, {outcome: ['X', 'O', 'draw', 'timeout'][Math.floor(random() * 4)]})
    );
    for (const match of matches) {
        assert.deepEqual(
            manager.recordMatch(match, original),
            {accepted: true, saved: true},
            `seed=${seed}, match=${match.id}`
        );
    }
    assert.ok(Buffer.byteLength(raw, 'utf8') <= 180_000, 'Maximum fixture storage budget exceeded');
    const reloaded = createStorageManager({getStorage});
    const snapshot = reloaded.getSnapshot();
    const expected = extendAggregate(createAggregate(), matches);
    assert.equal(snapshot.recentMatches.length, HISTORY_LIMIT, `seed=${seed}`);
    assert.deepEqual(snapshot.recentMatches, matches.slice(-HISTORY_LIMIT));
    assert.deepEqual(snapshot.lifetimeStatistics, expected);
    assert.deepEqual(extendAggregate(snapshot.archivedStatistics, snapshot.recentMatches), expected);
    const published = calculateStatistics(snapshot.lifetimeStatistics);
    assert.equal(
        Object.values(published.general.scores).reduce((sum, count) => sum + count),
        matches.length
    );
    for (const rate of [...Object.values(published.local.rates), ...Object.values(published.single.rates)]) {
        assert.ok(rate === null || (rate >= 0 && rate <= 1));
    }
    for (const streak of Object.values(published.local.streaks)) assert.ok(streak.current <= streak.best);
    assert.equal(manager.reset('all'), true);
    assert.deepEqual(reloaded.recordMatch(matchFixture('stale'), original), {accepted: false});
    assert.equal(reloaded.getSnapshot().recentMatches.length, 0);
});

test('an interleaved pair of match writes surfaces the existing conflict warning', () => {
    let raw = null;
    let beforeWrite;
    const adapter = {
        getItem: () => raw,
        setItem(_, value) {
            const intervene = beforeWrite;
            beforeWrite = undefined;
            intervene?.();
            raw = value;
        }
    };
    const first = createStorageManager({getStorage: () => adapter});
    const second = createStorageManager({getStorage: () => adapter});
    beforeWrite = () =>
        assert.equal(second.recordMatch(matchFixture('second'), second.getProgress().id).saved, true);
    assert.equal(first.recordMatch(matchFixture('first'), first.getProgress().id).saved, true);
    second.sync();
    assert.equal(second.getStatus(), 'conflict');
    assert.deepEqual(
        second.getSnapshot().recentMatches.map((match) => match.id),
        ['round-first']
    );
});

test('minimax exposes the historical recursive, terminal and pruned counts', () => {
    for (const [board, player, expected] of [
        ['EEEEEEEEE', 'X', [20866, 8453, 7788]],
        ['XOOEEEEXE', 'X', [104, 39, 32]],
        ['XOXOOXXEE', 'O', [4, 2, 0]]
    ]) {
        const metrics = {calls: 0, terminals: 0, pruned: 0};
        const result = minimax(Object.freeze([...board]), player, {metrics});
        assert.equal(board[result.index], 'E');
        assert.deepEqual(Object.values(metrics), expected);
    }
});

test('JSON and CSV downloads use detached files and release their blob URLs', async () => {
    const match = matchFixture('export');
    const storage = createStorageManager({getStorage: () => ({getItem: () => null, setItem() {}})});
    storage.recordMatch(match, storage.getProgress().id);
    for (const format of ['json', 'csv']) {
        const events = [];
        const link = {click: () => events.push('click'), remove: () => events.push('remove')};
        let cleanup;
        const document = {
            createElement(tag) {
                assert.equal(tag, 'a');
                return link;
            },
            body: {append: (node) => assert.equal(node, link)},
            defaultView: {
                setTimeout(callback, delay) {
                    assert.equal(delay, 1000);
                    cleanup = callback;
                }
            }
        };
        downloadData(document, format, storage.getSnapshot());
        try {
            assert.deepEqual(events, ['click', 'remove']);
            assert.match(link.download, new RegExp(`^tic-tac-toe-(data|matches)-[0-9-]+\\.${format}$`));
            const response = await fetch(link.href);
            assert.match(
                response.headers.get('content-type'),
                format === 'json' ? /^application\/json/ : /^text\/csv/
            );
            if (format === 'json') assert.equal((await response.json()).retainedMatches[0].id, match.id);
            else assert.match(await response.text(), /"round-export"/);
        } finally {
            cleanup();
        }
        await assert.rejects(fetch(link.href), TypeError);
    }
});
