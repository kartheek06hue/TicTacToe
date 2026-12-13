import {COMPUTER_MOVE_DELAY_MS, MODES, TURN_SECONDS} from '../config.js';
import {chooseComputerMove, minimax} from '../core/aiEngine.js';
import {createId, createMatch} from '../core/matchHistory.js';

export function createGameController({game, renderer, timer, audio, dialogue, clock = globalThis,
    now = Date.now, monotonic = () => performance.now(), newId = createId, onCompleted = () => true}) {
    let singlePlayer = false;
    let speedMode = false;
    let pendingComputerMove;
    let round = {computerLevels: []};

    function isComputerTurn(state) {
        return singlePlayer && state.currentPlayer === 'O';
    }

    function cancelComputerMove() {
        if (!pendingComputerMove) return;
        clock.clearTimeout(pendingComputerMove.handle);
        pendingComputerMove = undefined;
    }

    function startTurnTimer(state) {
        timer.stop();
        if (!speedMode) return;
        renderer.renderCountdown(TURN_SECONDS);
        if (isComputerTurn(state)) return;
        if (round.startedAt === undefined) {
            renderer.renderTimerReady?.();
            return;
        }

        timer.start(TURN_SECONDS, seconds => {
            renderer.renderCountdown(seconds);
            audio.play('tick');
        }, () => {
            if (game.expireTurn()) finishRound(game.getState());
        });
    }

    function finishRound(state) {
        timer.stop();
        cancelComputerMove();
        renderer.clearHints();
        const match = createMatch(state, {
            id: newId(), now, speedMode, computerLevels: round.computerLevels,
            mode: singlePlayer ? MODES.single : MODES.local,
            durationMs: Math.round(monotonic() - round.startedAt)
        });
        if (!onCompleted(match)) return;
        renderer.render(game.getState(), singlePlayer);

        const {winner} = state.result;
        if (winner === null) {
            audio.play('tick');
            dialogue.speak('tie');
        } else if (winner === 'X') {
            audio.play('win');
            dialogue.speak('lose');
        } else {
            audio.play(singlePlayer ? 'lose' : 'win');
            dialogue.speak('win');
        }
    }

    function scheduleComputerMove() {
        const pending = {};
        pendingComputerMove = pending;
        pending.handle = clock.setTimeout(() => {
            // Check identity before touching the handle of a possible replacement.
            if (pendingComputerMove !== pending) return;
            pendingComputerMove = undefined;
            const state = game.getState();
            if (state.result || !isComputerTurn(state)) return;

            const difficulty = renderer.readDifficulty();
            const index = chooseComputerMove(state.board, state.currentPlayer, difficulty);
            applyMove(index, state, {difficulty});
        }, COMPUTER_MOVE_DELAY_MS);
    }

    function applyMove(index, state, {difficulty} = {}) {
        if (!game.play(index)) return;
        round.startedAt ??= monotonic();
        if (difficulty === undefined) audio.activate();
        else round.computerLevels.push(difficulty);
        audio.play('move', state.currentPlayer);

        const nextState = game.getState();
        if (nextState.result) {
            finishRound(nextState);
            return;
        }

        renderer.clearHints();
        renderer.render(nextState, singlePlayer);
        startTurnTimer(nextState);
        if (isComputerTurn(nextState)) {
            dialogue.speak('move');
            scheduleComputerMove();
        }
    }

    function playHuman(index) {
        const state = game.getState();
        if (!isComputerTurn(state)) applyMove(index, state);
    }

    function restart(start = true) {
        cancelComputerMove();
        round = {computerLevels: [], startedAt: start && speedMode ? monotonic() : undefined};
        game.restart();
        const state = game.getState();
        renderer.clearHints();
        renderer.render(state, singlePlayer);
        dialogue.speak('start');
        startTurnTimer(state);
    }

    function renderSettings() {
        renderer.renderMode(singlePlayer);
        renderer.renderSpeedMode(speedMode);
        dialogue.setVisible(singlePlayer);
    }

    function restoreSettings({mode, speedMode: timed}) {
        singlePlayer = mode === MODES.single;
        speedMode = timed;
        renderSettings();
        restart(false);
    }

    function setSinglePlayer(enabled) {
        singlePlayer = enabled;
        renderSettings();
        restart();
    }

    function setSpeedMode(enabled) {
        speedMode = enabled;
        if (enabled) audio.activate();
        renderSettings();
        restart();
    }

    function refreshScoreboard() {
        renderer.render(game.getState(), singlePlayer);
        if (speedMode && round.startedAt === undefined) renderer.renderTimerReady?.();
    }

    function requestHint() {
        const state = game.getState();
        if (state.result || isComputerTurn(state)) return;
        renderer.clearHints();
        const {index} = minimax(state.board, state.currentPlayer);
        if (index !== undefined) {
            renderer.showHint(index);
            dialogue.speak('hint');
        }
    }

    return {playHuman, restart, restoreSettings, setSinglePlayer, setSpeedMode, requestHint, refreshScoreboard};
}
