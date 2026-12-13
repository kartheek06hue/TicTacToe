import assert from 'node:assert/strict';
import test from 'node:test';
import {createGameController} from '../src/controllers/gameController.js';
import {createGameEngine} from '../src/core/gameEngine.js';
import {createTimerManager} from '../src/services/timerManager.js';

function createClock() {
    const timeouts = new Map();
    const intervals = new Map();
    return {
        timeouts,
        intervals,
        setTimeout(callback, delay) {
            const handle = Symbol();
            timeouts.set(handle, {callback, delay});
            return handle;
        },
        clearTimeout(handle) {
            timeouts.delete(handle);
        },
        setInterval(callback, delay) {
            const handle = Symbol();
            intervals.set(handle, {callback, delay});
            return handle;
        },
        clearInterval(handle) {
            intervals.delete(handle);
        },
        fireTimeout() {
            const [[handle, {callback}]] = timeouts;
            timeouts.delete(handle);
            callback();
        }
    };
}

function createController({onCompleted, renderer: renderOverrides} = {}) {
    const game = createGameEngine();
    const clock = createClock();
    const countdown = [];
    const noop = () => {};
    const controller = createGameController({
        game,
        clock,
        timer: createTimerManager(clock),
        renderer: {
            render: noop,
            clearHints: noop,
            renderMode: noop,
            renderSpeedMode: noop,
            readDifficulty: () => 1,
            renderCountdown: (seconds) => countdown.push(seconds),
            ...renderOverrides
        },
        audio: {activate: noop, play: noop},
        dialogue: {setVisible: noop, speak: noop},
        now: () => Date.UTC(2026, 0, 1),
        monotonic: () => 100,
        newId: () => 'controller-test',
        onCompleted
    });
    return {controller, game, clock, countdown};
}

test('a replaced interval cannot tick or expire the new countdown', () => {
    const clock = createClock();
    const timer = createTimerManager(clock);
    const ticks = [];
    let expirations = 0;
    const onTick = (seconds) => ticks.push(seconds);
    const onExpire = () => expirations++;
    timer.start(5, onTick, onExpire);
    const [old] = clock.intervals.values();
    assert.equal(old.delay, 1000);
    timer.start(5, onTick, onExpire);
    assert.equal(clock.intervals.size, 1);
    const [current] = clock.intervals.values();

    for (let i = 0; i < 5; i++) {
        old.callback();
        current.callback();
    }
    assert.deepEqual(ticks, [4, 3, 2, 1, 0]);
    assert.equal(expirations, 1);
    assert.equal(clock.intervals.size, 0);
    current.callback();
    assert.deepEqual(ticks, [4, 3, 2, 1, 0]);
    assert.equal(expirations, 1);
});

test('restart and mode switching cancel computer moves and reject retained callbacks', () => {
    const {controller, clock, game} = createController();
    controller.setSinglePlayer(true);
    controller.playHuman(0);
    const [old] = clock.timeouts.values();
    assert.equal(old.delay, 500);
    controller.playHuman(1);
    assert.deepEqual(game.getState().board, [...'XEEEEEEEE']);

    controller.restart();
    assert.equal(clock.timeouts.size, 0);
    controller.playHuman(4);
    old.callback();
    assert.deepEqual(game.getState().board, [...'EEEEXEEEE']);
    assert.equal(clock.timeouts.size, 1);
    clock.fireTimeout();
    assert.deepEqual(game.getState().board, [...'OEEEXEEEE']);

    controller.playHuman(8);
    const [pending] = clock.timeouts.values();
    controller.setSinglePlayer(false);
    assert.equal(clock.timeouts.size, 0);
    pending.callback();
    assert.deepEqual(game.getState().board, [...'EEEEEEEEE']);
});

test('speed mode times human turns and cancels stale countdowns on every transition', () => {
    const {controller, clock, game, countdown} = createController();
    controller.setSpeedMode(true);
    const [localTick] = clock.intervals.values();
    localTick.callback();
    assert.deepEqual(countdown, [5, 4]);

    controller.setSinglePlayer(true);
    const [humanTick] = clock.intervals.values();
    controller.playHuman(0);
    assert.equal(clock.intervals.size, 0);
    localTick.callback();
    humanTick.callback();
    assert.deepEqual(countdown, [5, 4, 5, 5]);

    clock.fireTimeout();
    assert.equal(clock.intervals.size, 1);
    const [current] = clock.intervals.values();
    for (let i = 0; i < 5; i++) current.callback();
    assert.deepEqual(countdown, [5, 4, 5, 5, 5, 4, 3, 2, 1, 0]);
    assert.deepEqual(game.getState().result, {reason: 'timeout', winner: 'O', winningCells: []});
    assert.deepEqual(game.getState().scores, {X: 0, O: 1, ties: 0});
    assert.equal(clock.intervals.size, 0);

    controller.restart();
    assert.equal(clock.intervals.size, 1);
    const [restarted] = clock.intervals.values();
    controller.setSpeedMode(false);
    assert.equal(clock.intervals.size, 0);
    restarted.callback();
    assert.equal(countdown.at(-1), 5);
    assert.equal(game.getState().result, null);
});

test('restored speed mode stays idle and timeout clears an active hint exactly once', () => {
    const matches = [];
    let ready = 0;
    let hint;
    const {controller, game, clock} = createController({
        onCompleted: (match) => matches.push(match),
        renderer: {
            renderTimerReady: () => {
                ready++;
            },
            clearHints: () => {
                hint = undefined;
            },
            showHint: (index) => {
                hint = index;
            }
        }
    });
    controller.restoreSettings({mode: 'local-two-player', speedMode: true});
    assert.equal(ready, 1);
    assert.equal(clock.intervals.size, 0);
    controller.playHuman(0);
    controller.requestHint();
    assert.equal(game.getState().board[hint], 'E');
    const [interval] = clock.intervals.values();
    for (let i = 0; i < 6; i++) interval.callback();
    controller.playHuman(8);
    controller.requestHint();
    assert.equal(hint, undefined);
    assert.equal(matches.length, 1);
    assert.deepEqual([matches[0].reason, matches[0].winner, matches[0].moveCount], ['timeout', 'X', 1]);
});

test('rejected completion does not render a stale winning round', () => {
    const boards = [];
    const matches = [];
    const {controller} = createController({
        onCompleted: (match) => {
            matches.push(match);
            return false;
        },
        renderer: {render: (state) => boards.push(state)}
    });
    for (const move of [0, 3, 1, 4, 2, 5]) controller.playHuman(move);
    assert.equal(boards.length, 4);
    assert.ok(boards.every((state) => !state.result));
    assert.equal(matches.length, 1);
    assert.equal(matches[0].winner, 'X');
    controller.restart();
    controller.restart();
    assert.equal(boards.at(-1).board.join(''), 'EEEEEEEEE');
    assert.equal(matches.length, 1);
});
