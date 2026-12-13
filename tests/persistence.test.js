import assert from 'node:assert/strict';
import test from 'node:test';
import {DEFAULT_PREFERENCES, MODES} from '../src/config.js';
import {createGameEngine} from '../src/core/gameEngine.js';
import {
    classifyDifficulty,
    createMatch,
    filterMatches,
    newestFirst,
    validateMatch
} from '../src/core/matchHistory.js';
import {
    calculateStatistics,
    createAggregate,
    extendAggregate,
    recentDailyActivity,
    validateAggregate
} from '../src/core/statisticsEngine.js';
import {escapeCSV, serializeCSV, serializeJSON} from '../src/services/exportManager.js';
import {
    createStorageManager,
    decodeSnapshot,
    HISTORY_LIMIT,
    SCHEMA_VERSION,
    STORAGE_KEY
} from '../src/services/storageManager.js';
import {matchFixture} from './fixtures/matches.js';

function fakeStorage(initial = null) {
    const entries = new Map([['other-project', 'untouched']]);
    if (initial !== null) entries.set(STORAGE_KEY, initial);
    return {
        writes: 0,
        getItem: (key) => entries.get(key) ?? null,
        setItem(key, value) {
            this.writes++;
            entries.set(key, value);
        },
        removeItem(key) {
            entries.delete(key);
        }
    };
}

function setup(initial) {
    const adapter = fakeStorage(initial);
    let resets = 0;
    const open = () => createStorageManager({getStorage: () => adapter, newId: () => `reset-${++resets}`});
    return {store: open(), adapter, open};
}

function record(store, match) {
    return store.recordMatch(match, store.getProgress().id);
}

function stats(matches, archived = createAggregate()) {
    return calculateStatistics(extendAggregate(archived, matches));
}

test('first visit restores defaults without writing storage', () => {
    const {store, adapter} = setup();
    assert.deepEqual(store.getSnapshot().preferences, DEFAULT_PREFERENCES);
    assert.deepEqual(store.getProgress().scores, {X: 0, O: 0, ties: 0});
    assert.equal(adapter.writes, 0);
});

test('valid progress and all preferences restore into an independent manager', () => {
    const {store, open, adapter} = setup();
    const preferences = {theme: 'theme-minimal', mode: MODES.single, difficulty: 0.25, speedMode: true};
    assert.equal(store.updatePreferences(preferences).saved, true);
    assert.equal(record(store, matchFixture(1)).saved, true);
    assert.deepEqual(open().getSnapshot(), store.getSnapshot());
    assert.deepEqual(open().getSnapshot().preferences, preferences);
    assert.equal(adapter.writes, 2);
});

test('engine sanitizes restored scoreboard values and owns a detached live copy', () => {
    const saved = {X: 12, O: -1, ties: 1.5};
    const engine = createGameEngine(saved);
    const {scores} = engine.getState();
    saved.X = 0;
    assert.deepEqual(scores, {X: 12, O: 0, ties: 0});
    engine.expireTurn();
    assert.deepEqual(engine.getState().scores, {X: 12, O: 1, ties: 0});
});

test('missing fields are safely initialized and valid history is retained', () => {
    const {store} = setup(JSON.stringify({schemaVersion: 1, recentMatches: [matchFixture(1)]}));
    assert.equal(store.getStatus(), 'recovered');
    assert.equal(store.getProgress().scores.X, 1);
    assert.deepEqual(store.getSnapshot().preferences, DEFAULT_PREFERENCES);
});

test('invalid JSON is recoverable without writing during initialization', () => {
    const {store, open, adapter} = setup('{bad json');
    assert.equal(store.getStatus(), 'recovered');
    assert.equal(adapter.getItem(STORAGE_KEY), '{bad json');
    assert.equal(record(store, matchFixture(1)).saved, true);
    assert.equal(open().getStatus(), 'ready');
});

test('malformed records are dropped without discarding valid neighbors', () => {
    const valid = matchFixture(1);
    const invalid = {...valid, id: 'bad', winner: 'O'};
    const {store} = setup(JSON.stringify({schemaVersion: 1, recentMatches: [invalid, {}, valid]}));
    assert.deepEqual(store.getSnapshot().recentMatches, [valid]);
});

test('timestamps, counters, board shape and result combinations are validated', () => {
    const valid = matchFixture(1);
    for (const patch of [
        {completedAt: '2026-02-30T00:00:00.000Z'},
        {completedAt: '2026-01-01'},
        {moveCount: -1},
        {durationMs: Infinity},
        {id: '=example'},
        {reason: 'draw'},
        {board: [...'XXXOOOEEE']},
        {board: new Array(9)},
        {winner: null},
        {winningCells: [0, 0, 0]},
        {computerLevels: [1]},
        {speedMode: 'true'},
        {mode: 'remote'}
    ]) {
        assert.equal(validateMatch({...valid, ...patch}), null, JSON.stringify(patch));
    }
});

test('invalid preferences fall back field by field', () => {
    const raw = JSON.stringify({
        schemaVersion: 1,
        preferences: {difficulty: '0.25', theme: 'unknown', mode: MODES.single, speedMode: 1}
    });
    assert.deepEqual(setup(raw).store.getSnapshot().preferences, {
        ...DEFAULT_PREFERENCES,
        mode: MODES.single
    });
});

test('newer snapshots remain byte-for-byte intact while session play continues', () => {
    const original = '{"schemaVersion":9,"future":"keep"}';
    const {store, adapter} = setup(original);
    assert.equal(store.getStatus(), 'newer');
    assert.deepEqual(record(store, matchFixture(1)), {accepted: true, saved: false});
    assert.equal(store.updatePreferences({theme: 'theme-minimal'}).saved, false);
    assert.equal(store.getProgress().scores.X, 1);
    assert.equal(adapter.getItem(STORAGE_KEY), original);
});

test('only clear all can replace a newer schema, and it saves a fresh generation', () => {
    const original = '{"schemaVersion":9,"future":"keep"}';
    const {store, adapter, open} = setup(original);
    assert.equal(store.reset('preferences'), false);
    assert.equal(store.reset('progress'), false);
    assert.equal(adapter.getItem(STORAGE_KEY), original);
    assert.equal(store.reset('all'), true);
    assert.equal(open().getStatus(), 'ready');
    assert.equal(open().getProgress().id, 'reset-2');
    assert.equal(JSON.parse(adapter.getItem(STORAGE_KEY)).schemaVersion, SCHEMA_VERSION);
});

test('version 0 migrates oldest-first history and preferences when next changed', () => {
    const base = [matchFixture(1), matchFixture(2, {outcome: 'draw'})];
    const {store, adapter, open} = setup(
        JSON.stringify({schemaVersion: 0, matches: base, preferences: {difficulty: 0}})
    );
    assert.equal(store.getSnapshot().preferences.difficulty, 0);
    assert.deepEqual(store.getSnapshot().recentMatches, base);
    assert.equal(record(store, matchFixture(3)).saved, true);
    assert.equal(JSON.parse(adapter.getItem(STORAGE_KEY)).schemaVersion, SCHEMA_VERSION);
    assert.deepEqual(open().getProgress().scores, {X: 2, O: 0, ties: 1});
});

test('storage getter throwing SecurityError produces an in-memory session', () => {
    const store = createStorageManager({
        getStorage() {
            throw new DOMException('Blocked', 'SecurityError');
        }
    });
    assert.equal(store.getStatus(), 'unavailable');
    assert.deepEqual(record(store, matchFixture(1)), {accepted: true, saved: false});
    assert.equal(store.getProgress().scores.X, 1);
});

test('quota failure keeps the prior disk snapshot and continues in memory', () => {
    const {store, adapter, open} = setup();
    record(store, matchFixture(1));
    const saved = adapter.getItem(STORAGE_KEY);
    adapter.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError');
    };
    assert.deepEqual(record(store, matchFixture(2, {outcome: 'O'})), {accepted: true, saved: false});
    assert.equal(store.getStatus(), 'unavailable');
    record(store, matchFixture(3, {outcome: 'draw'}));
    assert.deepEqual(store.getProgress().scores, {X: 1, O: 1, ties: 1});
    assert.equal(adapter.getItem(STORAGE_KEY), saved);
    assert.deepEqual(open().getProgress().scores, {X: 1, O: 0, ties: 0});
});

test('a failed clear-all write clears only the in-memory session and keeps it playable', () => {
    const {store, adapter, open} = setup();
    store.updatePreferences({theme: 'theme-minimal'});
    record(store, matchFixture(1));
    const saved = adapter.getItem(STORAGE_KEY);
    adapter.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError');
    };
    assert.equal(store.reset('all'), false);
    assert.equal(store.getStatus(), 'unavailable');
    assert.deepEqual(store.getSnapshot().preferences, DEFAULT_PREFERENCES);
    assert.deepEqual(store.getSnapshot().recentMatches, []);
    assert.deepEqual(store.getProgress(), {id: 'reset-1', scores: {X: 0, O: 0, ties: 0}});
    assert.deepEqual(record(store, matchFixture(2, {outcome: 'O'})), {accepted: true, saved: false});
    assert.deepEqual(store.getProgress().scores, {X: 0, O: 1, ties: 0});
    assert.equal(adapter.getItem(STORAGE_KEY), saved);
    assert.deepEqual(open().getProgress().scores, {X: 1, O: 0, ties: 0});
});

test('valid match creation yields the canonical schema and detached arrays', () => {
    const match = matchFixture(1, {mode: MODES.single, levels: [0.25, 1]});
    assert.deepEqual(validateMatch(match), match);
    assert.equal(match.completedAt, '2026-01-01T00:00:00.000Z');
    assert.equal(match.humanOutcome, 'win');
    const canonical = validateMatch(match);
    match.board[0] = 'O';
    match.computerLevels[0] = 0;
    match.winningCells[0] = 8;
    assert.deepEqual(canonical.board, [...'XXXOOEEEE']);
    assert.deepEqual(canonical.winningCells, [0, 1, 2]);
    assert.deepEqual(canonical.computerLevels, [0.25, 1]);
});

test('creating a match detaches engine state and move attribution', () => {
    const state = {result: {reason: 'win', winner: 'X', winningCells: [0, 1, 2]}, board: [...'XXXOOEEEE']};
    const computerLevels = [1, 1];
    const match = createMatch(state, {
        id: 'safe',
        now: () => 0,
        mode: MODES.single,
        speedMode: false,
        computerLevels,
        durationMs: Number.NaN
    });
    state.board[0] = 'E';
    state.result.winningCells.pop();
    computerLevels.pop();
    assert.deepEqual(match.board, [...'XXXOOEEEE']);
    assert.deepEqual(match.winningCells, [0, 1, 2]);
    assert.deepEqual(match.computerLevels, [1, 1]);
    assert.equal(match.durationMs, null);
});

test('duplicate match IDs cannot award another point or trigger a write', () => {
    const {store, open, adapter} = setup();
    const match = matchFixture(1);
    record(store, match);
    assert.deepEqual(record(open(), match), {accepted: false});
    assert.deepEqual(record(store, match), {accepted: false});
    assert.equal(store.getProgress().scores.X, 1);
    assert.equal(adapter.writes, 1);
});

test('simultaneous winning lines preserve all five winning cells and count once', () => {
    const {store} = setup();
    const match = matchFixture(1, {outcome: 'double'});
    record(store, match);
    assert.deepEqual(new Set(match.winningCells), new Set([0, 2, 4, 6, 8]));
    assert.equal(store.getProgress().scores.X, 1);
});

test('draws retain the full board and have no winning cells or winner', () => {
    const match = matchFixture(1, {mode: MODES.single, outcome: 'draw'});
    assert.equal(match.winner, null);
    assert.equal(match.humanOutcome, 'draw');
    assert.equal(match.moveCount, 9);
    assert.deepEqual(match.winningCells, []);
    assert.deepEqual(validateMatch(match), match);
});

test('timeout victory can have zero moves but always identifies the waiting player', () => {
    const match = matchFixture(1, {mode: MODES.single, outcome: 'emptyTimeout'});
    assert.equal(match.reason, 'timeout');
    assert.equal(match.humanOutcome, 'loss');
    assert.equal(match.winner, 'O');
    assert.equal(match.moveCount, 0);
    assert.equal(match.difficulty, 'none');
    assert.deepEqual(validateMatch(match), match);
    assert.equal(validateMatch({...match, winner: 'X', humanOutcome: 'win'}), null);
});

test('an empty or abandoned board cannot create a completed record', () => {
    const game = createGameEngine();
    assert.equal(createMatch(game.getState(), {}), null);
    game.play(0);
    assert.equal(createMatch(game.getState(), {}), null);
    game.restart();
    assert.equal(createMatch(game.getState(), {}), null);
});

test('human win and loss rates include draws in the denominator', () => {
    const outcomes = ['X', 'O', 'draw', 'X'];
    const {single, general} = stats(
        outcomes.map((outcome, index) => matchFixture(index, {mode: MODES.single, outcome}))
    );
    assert.deepEqual(single.rates, {win: 0.5, loss: 0.25, draw: 0.25});
    assert.deepEqual(general.scores, {X: 2, O: 1, ties: 1});
    assert.equal(general.averageMoves, 6.25);
    assert.equal(general.averageDurationMs, 4600);
});

test('local matches report independent X, O and draw rates', () => {
    const {local, single} = stats(
        ['X', 'X', 'O', 'draw', 'O'].map((outcome, id) => matchFixture(id, {outcome}))
    );
    assert.deepEqual(local.rates, {X: 0.4, O: 0.4, draw: 0.2});
    assert.deepEqual(local.streaks, {X: {current: 0, best: 2}, O: {current: 1, best: 1}});
    assert.equal(single.matches, 0);
});

test('empty metrics use null for unavailable averages and rates', () => {
    const {single, local, general} = stats([]);
    assert.equal(single.rates.win, null);
    assert.equal(local.rates.X, null);
    assert.equal(general.averageMoves, null);
    assert.equal(general.averageDurationMs, null);
});

test('draws break winning streaks but preserve unbeaten streaks across modes', () => {
    const outcomes = ['X', 'X', 'draw', 'X', 'O', 'draw', 'X'];
    const matches = outcomes.map((outcome, id) => matchFixture(id, {mode: MODES.single, outcome}));
    matches.splice(1, 0, matchFixture('local', {outcome: 'O'}));
    const {single} = stats(matches);
    assert.deepEqual(single.winning, {current: 1, best: 2});
    assert.deepEqual(single.unbeaten, {current: 2, best: 4});
});

test('all five executed difficulties classify on their exact numeric probabilities', () => {
    for (const difficulty of [0, 0.25, 0.5, 0.75, 1]) {
        assert.equal(classifyDifficulty([difficulty, difficulty]), String(difficulty));
    }
});

test('mixed and no-computer matches contribute to distinct difficulty buckets', () => {
    const {single} = stats([
        matchFixture(1, {mode: MODES.single, levels: [0, 1]}),
        matchFixture(2, {mode: MODES.single, outcome: 'emptyTimeout'}),
        matchFixture(3, {mode: MODES.single, difficulty: 1})
    ]);
    assert.equal(single.difficulty.mixed.rates.win, 1);
    assert.equal(single.difficulty.none.rates.win, 0);
    assert.equal(single.difficulty['1'].matches, 1);
    assert.equal(single.difficulty['0'].matches, 0);
});

test('speed and standard mode statistics reflect outcomes, including timeouts', () => {
    const {single, general} = stats([
        matchFixture(1, {mode: MODES.single, outcome: 'timeout'}),
        matchFixture(2, {mode: MODES.single})
    ]);
    assert.equal(single.pace.speed.rates.loss, 1);
    assert.equal(single.pace.standard.rates.win, 1);
    assert.equal(general.timeouts, 1);
});

test('history filters distinguish human outcomes, player marks, draws, timeouts and pace', () => {
    const matches = [
        matchFixture(1),
        matchFixture(2, {mode: MODES.single, levels: [0, 1], speedMode: true}),
        matchFixture(3, {mode: MODES.single, outcome: 'timeout'}),
        matchFixture(4, {outcome: 'draw'})
    ];
    for (const [filters, index] of [
        [{outcome: 'X'}, 0],
        [{mode: MODES.single, difficulty: 'mixed', outcome: 'win', speed: 'speed'}, 1],
        [{outcome: 'loss'}, 2],
        [{outcome: 'timeout'}, 2],
        [{outcome: 'draw', speed: 'standard'}, 3]
    ]) {
        assert.deepEqual(filterMatches(matches, filters), [matches[index]]);
    }
    assert.deepEqual(filterMatches(matches, {mode: MODES.local, outcome: 'win'}), []);
});

test('history orders newest timestamp first and breaks timestamp ties by append order', () => {
    const matches = [
        matchFixture(1, {time: 1000}),
        matchFixture(2, {time: 0}),
        matchFixture(3, {time: 1000})
    ];
    assert.deepEqual(
        newestFirst(matches).map((match) => match.id),
        ['round-3', 'round-1', 'round-2']
    );
    assert.equal(matches[0].id, 'round-1');
});

test('history rollover preserves exact lifetime metrics across reloads', () => {
    const {store, open} = setup();
    for (let index = 0; index < HISTORY_LIMIT + 3; index++) {
        record(store, matchFixture(index, {mode: MODES.single, outcome: index === 1 ? 'draw' : 'X'}));
    }
    const {archivedStatistics, lifetimeStatistics, recentMatches} = open().getSnapshot();
    assert.equal(recentMatches.length, HISTORY_LIMIT);
    assert.equal(recentMatches[0].id, 'round-3');
    assert.equal(calculateStatistics(archivedStatistics).general.matches, 3);
    assert.deepEqual(calculateStatistics(lifetimeStatistics).single.unbeaten, {current: 503, best: 503});
    assert.deepEqual(calculateStatistics(lifetimeStatistics).single.winning, {current: 501, best: 501});
    assert.equal(calculateStatistics(lifetimeStatistics).general.matches, 503);
});

test('corrupt archive streaks, category sums and timeouts do not override valid history', () => {
    const fixture = matchFixture(1, {mode: MODES.single});
    const aggregate = extendAggregate(createAggregate(), [fixture]);
    assert.deepEqual(validateAggregate(aggregate), aggregate);
    for (const mutate of [
        (data) => {
            data.single.winning.current = 99;
        },
        (data) => {
            data.single.pace.speed.loss = 1;
        },
        (data) => {
            data.timeouts = 2;
        },
        (data) => {
            data.moves = -1;
        }
    ]) {
        const corrupt = structuredClone(aggregate);
        mutate(corrupt);
        assert.equal(validateAggregate(corrupt), null);
        const raw = JSON.stringify({schemaVersion: 1, archivedStatistics: corrupt, recentMatches: [fixture]});
        assert.equal(setup(raw).store.getProgress().scores.X, 1);
    }
});

test('no-op preference changes and reads avoid unnecessary writes', () => {
    const {store, adapter} = setup();
    store.updatePreferences(DEFAULT_PREFERENCES);
    store.getSnapshot().preferences.speedMode = true;
    store.sync();
    assert.equal(store.getSnapshot().preferences.speedMode, false);
    assert.equal(adapter.writes, 0);
});

test('reset progress and preferences are scoped, and clear all replaces only project data', () => {
    const {store, adapter, open} = setup();
    store.updatePreferences({speedMode: true});
    record(store, matchFixture(1));
    assert.equal(store.reset('progress'), true);
    assert.equal(open().getSnapshot().recentMatches.length, 0);
    assert.equal(open().getSnapshot().preferences.speedMode, true);
    record(store, matchFixture(2));
    assert.equal(store.reset('preferences'), true);
    assert.equal(open().getSnapshot().preferences.speedMode, false);
    assert.equal(open().getProgress().scores.X, 1);
    store.updatePreferences({speedMode: true, difficulty: 0.25, mode: MODES.single, theme: 'theme-minimal'});
    assert.equal(store.reset('all'), true);
    assert.deepEqual(JSON.parse(adapter.getItem(STORAGE_KEY)), {
        schemaVersion: SCHEMA_VERSION,
        preferences: DEFAULT_PREFERENCES,
        archivedStatistics: createAggregate(),
        recentMatches: [],
        persistenceMetadata: {progressId: 'reset-2'}
    });
    assert.deepEqual(open().getProgress().scores, {X: 0, O: 0, ties: 0});
    assert.equal(adapter.getItem('other-project'), 'untouched');
});

test('stale tab mutations merge latest unrelated preferences and progress', () => {
    const {store, open} = setup();
    const staleTab = open();
    record(store, matchFixture(1));
    store.updatePreferences({theme: 'theme-arcade'});
    staleTab.updatePreferences({difficulty: 0.5});
    record(staleTab, matchFixture(2, {outcome: 'draw'}));
    store.sync();
    assert.deepEqual(store.getProgress().scores, {X: 1, O: 0, ties: 1});
    assert.deepEqual(store.getSnapshot().preferences, {
        ...DEFAULT_PREFERENCES,
        theme: 'theme-arcade',
        difficulty: 0.5
    });
});

test('an external progress reset invalidates a round started under the previous generation', () => {
    const {store, open} = setup();
    const staleTab = open();
    store.reset('progress');
    assert.deepEqual(staleTab.recordMatch(matchFixture(1), 'initial'), {accepted: false});
    assert.equal(staleTab.getProgress().id, 'reset-1');
    assert.equal(staleTab.getProgress().scores.X, 0);
});

test('clear all invalidates a stale round even if its tab first syncs after a new match', () => {
    const {store, open} = setup();
    record(store, matchFixture('before-clear'));
    const staleTab = open();
    const staleGeneration = staleTab.getProgress().id;

    assert.equal(store.reset('all'), true);
    const reopened = open();
    const newMatch = matchFixture('after-clear', {outcome: 'O'});
    assert.equal(record(reopened, newMatch).saved, true);

    assert.equal(staleTab.sync().changedProgress, true);
    assert.deepEqual(staleTab.recordMatch(matchFixture('stale'), staleGeneration), {accepted: false});
    assert.deepEqual(staleTab.getProgress(), {id: 'reset-1', scores: {X: 0, O: 1, ties: 0}});
    assert.deepEqual(open().getSnapshot().recentMatches, [newMatch]);
});

test('JSON export has canonical UTC metadata, lifetime aggregates and validated retained records', () => {
    const {store} = setup();
    record(store, matchFixture(1));
    const data = JSON.parse(serializeJSON(store.getSnapshot(), () => 0));
    assert.equal(data.schemaVersion, 1);
    assert.equal(data.exportedAt, '1970-01-01T00:00:00.000Z');
    assert.equal(data.retention.limit, 500);
    assert.deepEqual(data.retainedMatches, [matchFixture(1)]);
    assert.equal(data.lifetimeStatistics.local.X, 1);
});

test('CSV escapes quotes, commas and newlines and neutralizes spreadsheet formulas', () => {
    assert.equal(escapeCSV('next, "row"\nmore'), '"next, ""row""\nmore"');
    for (const value of ['=1+1', '+value', '-value', '@value', ' =value', '\tword', '\rword']) {
        assert.equal(escapeCSV(value), `"'${value}"`);
    }
    const csv = serializeCSV([matchFixture(1)]);
    assert.match(csv, /"Match ID","Completed at \(UTC\)"/);
    assert.match(
        csv,
        /"round-1","2026-01-01T00:00:00.000Z","local-two-player","","X win","X","win","false","5","4600"\r\n$/
    );
});

test('snapshot decoder recovers from non-array history and nonsensical schema tags', () => {
    assert.equal(decodeSnapshot('{"schemaVersion":"1"}').status, 'recovered');
    assert.equal(
        decodeSnapshot(
            JSON.stringify({
                schemaVersion: 1,
                preferences: DEFAULT_PREFERENCES,
                archivedStatistics: createAggregate(),
                recentMatches: '',
                persistenceMetadata: {progressId: 'initial'}
            })
        ).status,
        'recovered'
    );
});

test('seven local dates are ordered and include days without any rounds', () => {
    const midnight = new Date(2026, 5, 12, 0, 1);
    const matches = [
        matchFixture('today', {time: midnight.valueOf()}),
        matchFixture('old', {time: new Date(2026, 5, 5, 23, 59).valueOf()}),
        matchFixture('recent', {time: new Date(2026, 5, 10, 12).valueOf()})
    ];
    const days = recentDailyActivity(matches, midnight);
    assert.deepEqual(
        days.map((day) => day.date.getDate()),
        [6, 7, 8, 9, 10, 11, 12]
    );
    assert.deepEqual(
        days.map((day) => day.matches),
        [0, 0, 0, 0, 1, 0, 1]
    );
});
