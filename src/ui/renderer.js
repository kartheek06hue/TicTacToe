import {BOARD_SIZE, EMPTY_CELL} from '../config.js';

export function createRenderer(document) {
    const board = document.getElementById('container');
    const cards = Array.from({length: BOARD_SIZE}, (_, index) => document.getElementById(String(index)));
    const announcement = document.getElementById('announce');
    const scores = {
        X: document.getElementById('score-X'),
        O: document.getElementById('score-O'),
        ties: document.getElementById('score-ties')
    };
    const singlePlayerButton = document.getElementById('btn-1p');
    const localButton = document.getElementById('btn-2p');
    const difficultyControls = document.getElementById('difficulty-selection');
    const difficulty = document.getElementById('difficulty');
    const speedCheckbox = document.getElementById('speed-checkbox');
    const timerDisplay = document.getElementById('timer-display');
    const timeLeft = document.getElementById('time-left');

    function bindControls({playHuman, setSinglePlayer, setSpeedMode, restart, requestHint}) {
        board.addEventListener('click', event => {
            if (event.target.classList.contains('card')) playHuman(Number(event.target.id));
        });
        singlePlayerButton.addEventListener('click', () => setSinglePlayer(true));
        localButton.addEventListener('click', () => setSinglePlayer(false));
        speedCheckbox.addEventListener('change', event => setSpeedMode(event.target.checked));
        document.getElementById('restart').addEventListener('click', restart);
        document.getElementById('hint-btn').addEventListener('click', requestHint);
    }

    function render(state) {
        const winningCells = state.result?.winningCells ?? [];
        cards.forEach((card, index) => {
            const mark = state.board[index];
            const text = mark === EMPTY_CELL ? '' : mark;
            if (card.textContent !== text) card.textContent = text;
            card.classList.toggle('X', mark === 'X');
            card.classList.toggle('O', mark === 'O');
            card.classList.toggle('pop', mark !== EMPTY_CELL);
            card.classList.toggle('winning-card', winningCells.includes(index));
        });
        for (const key of Object.keys(scores)) {
            scores[key].textContent = state.scores[key];
        }

        const {result} = state;
        if (!result) {
            announcement.textContent = '';
        } else if (result.reason === 'draw') {
            announcement.textContent = 'Tie Game!';
        } else if (result.reason === 'timeout') {
            announcement.textContent = `Time's Up! Player ${result.winner} Wins.`;
        } else {
            announcement.textContent = `Player ${result.winner} is Winner!`;
        }
    }

    function renderMode(singlePlayer) {
        singlePlayerButton.classList.toggle('active', singlePlayer);
        localButton.classList.toggle('active', !singlePlayer);
        difficultyControls.style.display = singlePlayer ? 'flex' : 'none';
    }

    function renderSpeedMode(enabled) {
        timerDisplay.style.display = enabled ? 'block' : 'none';
    }

    function renderCountdown(seconds) {
        timeLeft.textContent = seconds;
    }

    function clearHints() {
        for (const card of cards) card.classList.remove('hint-card');
    }

    function showHint(index) {
        cards[index].classList.add('hint-card');
    }

    function readDifficulty() {
        return Number.parseFloat(difficulty.value);
    }

    return {bindControls, render, renderMode, renderSpeedMode, renderCountdown, clearHints, showHint, readDifficulty};
}
