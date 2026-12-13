import {COMPUTER_MOVE_DELAY_MS, TURN_SECONDS} from '../config.js';
import {chooseComputerMove, minimax} from '../core/aiEngine.js';

export function createGameController({game, renderer, timer, audio, dialogue, clock = globalThis}) {
    let singlePlayer = false;
    let speedMode = false;
    let pendingComputerMove;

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
        renderer.render(state, singlePlayer);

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

            const index = chooseComputerMove(state.board, state.currentPlayer, renderer.readDifficulty());
            applyMove(index, state);
        }, COMPUTER_MOVE_DELAY_MS);
    }

    function applyMove(index, state, human = false) {
        if (!game.play(index)) return;
        if (human) audio.activate();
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
        if (!isComputerTurn(state)) applyMove(index, state, true);
    }

    function restart() {
        cancelComputerMove();
        game.restart();
        const state = game.getState();
        renderer.clearHints();
        renderer.render(state, singlePlayer);
        dialogue.speak('start');
        startTurnTimer(state);
    }

    function setSinglePlayer(enabled) {
        singlePlayer = enabled;
        renderer.renderMode(enabled);
        dialogue.setVisible(enabled);
        restart();
    }

    function setSpeedMode(enabled) {
        speedMode = enabled;
        if (enabled) audio.activate();
        renderer.renderSpeedMode(enabled);
        restart();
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

    return {playHuman, restart, setSinglePlayer, setSpeedMode, requestHint};
}
