import {BOARD_SIZE, EMPTY_CELL, TURN_SECONDS} from '../config.js';

const SIDE = Math.sqrt(BOARD_SIZE);
const arrows = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1]
};
const difficultyDescriptions = {
    0: 'Random moves. A relaxed warm-up.',
    0.25: 'Occasionally chooses the optimal move.',
    0.5: 'A balanced challenge. Optimal about half the time.',
    0.75: 'Usually chooses the optimal move.',
    1: 'Always optimal. Unbeatable in legal play.'
};

function coordinates(index) {
    return [Math.floor(index / SIDE), index % SIDE];
}

function positionName(index) {
    const [row, column] = coordinates(index);
    return `Row ${row + 1}, column ${column + 1}`;
}

function setText(element, value) {
    if (element.textContent !== value) element.textContent = value;
}

function describeRound({result, currentPlayer}, singlePlayer) {
    if (!result) {
        if (!singlePlayer) return {text: `Player ${currentPlayer}'s turn`, tone: currentPlayer};
        return currentPlayer === 'O'
            ? {text: 'Computer is thinking', tone: 'thinking'}
            : {text: 'Your turn', tone: 'X'};
    }

    if (result.reason === 'draw') return {text: "It's a draw!", tone: 'draw'};
    const player = singlePlayer ? (result.winner === 'X' ? 'You' : 'Computer') : `Player ${result.winner}`;
    const win = player === 'You' ? 'win' : 'wins';
    if (result.reason === 'timeout') return {text: `Time's up! ${player} ${win}!`, tone: 'timeout'};
    return {text: `${player} ${win}!`, tone: singlePlayer && result.winner === 'O' ? 'defeat' : 'win'};
}

export function createRenderer(document) {
    const get = (id) => document.getElementById(id);
    const board = get('container');
    const cards = Array.from({length: BOARD_SIZE}, (_, index) => get(String(index)));
    const status = get('announce').closest('.round-status');
    const statusSymbol = status.querySelector('.symbol');
    const announcement = get('announce');
    const scoreAnnouncement = get('score-announcement');
    const scores = {X: get('score-X'), O: get('score-O'), ties: get('score-ties')};
    const scoreCards = {X: get('score-card-X'), O: get('score-card-O')};
    const playerLabels = {X: get('label-X'), O: get('label-O')};
    const singlePlayerButton = get('btn-1p');
    const localButton = get('btn-2p');
    const difficultyControls = get('difficulty-selection');
    const difficulty = get('difficulty');
    const difficultyDescription = get('difficulty-description');
    const speedCheckbox = get('speed-checkbox');
    const timerDisplay = get('timer-display');
    const timerLabel = get('timer-label');
    const timerProgress = get('timer-progress');
    const timeLeft = get('time-left');
    const hintButton = get('hint-btn');
    const hintNote = get('hint-note');
    const hintAnnouncement = get('hint-announcement');

    let focusIndex = 0;
    timerProgress.max = TURN_SECONDS;

    function bindControls({playHuman, setSinglePlayer, setSpeedMode, setDifficulty, restart, requestHint}) {
        board.addEventListener('click', (event) => {
            const card = event.target.closest('.card');
            if (card && card.getAttribute('aria-disabled') !== 'true') playHuman(Number(card.id));
        });
        board.addEventListener('focusin', (event) => {
            if (!event.target.classList.contains('card')) return;
            cards[focusIndex].tabIndex = -1;
            focusIndex = Number(event.target.id);
            cards[focusIndex].tabIndex = 0;
        });
        board.addEventListener('keydown', (event) => {
            if (
                !event.target.classList.contains('card') ||
                !Object.hasOwn(arrows, event.key) ||
                event.altKey ||
                event.ctrlKey ||
                event.metaKey
            )
                return;
            event.preventDefault();
            const [row, column] = coordinates(Number(event.target.id));
            const [rowStep, columnStep] = arrows[event.key];
            const nextRow = row + rowStep;
            const nextColumn = column + columnStep;
            if (nextRow >= 0 && nextRow < SIDE && nextColumn >= 0 && nextColumn < SIDE) {
                cards[nextRow * SIDE + nextColumn].focus();
            }
        });

        singlePlayerButton.addEventListener('click', () => setSinglePlayer(true));
        localButton.addEventListener('click', () => setSinglePlayer(false));
        speedCheckbox.addEventListener('change', (event) => setSpeedMode(event.target.checked));
        difficulty.addEventListener('change', () => setDifficulty(readDifficulty()));
        get('restart').addEventListener('click', () => restart());
        hintButton.addEventListener('click', () => {
            if (hintButton.getAttribute('aria-disabled') !== 'true') requestHint();
        });
        for (const score of Object.values(scores)) {
            score.addEventListener('animationend', () => score.classList.remove('score-updated'));
        }
    }

    function render(state, singlePlayer = false) {
        const {result, currentPlayer} = state;
        const thinking = !result && singlePlayer && currentPlayer === 'O';
        const winningCells = result?.winningCells ?? [];
        const cleared = state.board.every((mark) => mark === EMPTY_CELL);
        if (!cleared) board.classList.remove('is-cleared');
        else if (board.querySelector('.pop')) board.classList.add('is-cleared');

        cards.forEach((card, index) => {
            const mark = state.board[index];
            const empty = mark === EMPTY_CELL;
            const winning = winningCells.includes(index);
            setText(card, empty ? '' : mark);
            card.classList.toggle('X', mark === 'X');
            card.classList.toggle('O', mark === 'O');
            card.classList.toggle('pop', !empty);
            card.classList.toggle('winning-card', winning);
            card.setAttribute(
                'aria-label',
                `${positionName(index)}, ${empty ? 'empty' : mark}${winning ? ', winning cell' : ''}`
            );
            card.setAttribute('aria-disabled', String(!empty || Boolean(result) || thinking));
        });

        for (const [player, scoreCard] of Object.entries(scoreCards)) {
            scoreCard.classList.toggle('is-current', !result && currentPlayer === player);
        }

        const {text, tone} = describeRound(state, singlePlayer);
        status.dataset.tone = tone;
        const mark = result?.winner ?? (result ? null : currentPlayer);
        statusSymbol.className = `symbol symbol-${mark?.toLowerCase() ?? 'draw'}`;
        if (tone === 'timeout') statusSymbol.className = 'symbol symbol-result';
        setText(announcement, text);
        renderScoreboard(state);

        hintButton.setAttribute('aria-disabled', String(Boolean(result) || thinking));
        setText(
            hintNote,
            result
                ? 'Start a new round to use a hint.'
                : thinking
                  ? 'Hints are available on your turn.'
                  : 'Get a suggestion for your next move.'
        );

        timerDisplay.dataset.phase = result?.reason ?? (thinking ? 'paused' : 'running');
        updateTimerPresentation();
    }

    function renderScoreboard({scores: totals, result}) {
        for (const [key, score] of Object.entries(scores)) {
            const value = String(totals[key]);
            if (score.textContent !== value) {
                setText(score, value);
                if (!document.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                    score.classList.add('score-updated');
                }
            }
        }
        setText(scoreAnnouncement, result ? describeScore(totals) : '');
    }

    function describeScore({X, O, ties}) {
        return `Score. ${playerLabels.X.textContent} ${X}, ${playerLabels.O.textContent} ${O}, draws ${ties}.`;
    }

    function renderMode(singlePlayer) {
        singlePlayerButton.classList.toggle('active', singlePlayer);
        localButton.classList.toggle('active', !singlePlayer);
        singlePlayerButton.setAttribute('aria-pressed', String(singlePlayer));
        localButton.setAttribute('aria-pressed', String(!singlePlayer));
        difficultyControls.hidden = !singlePlayer;
        setText(playerLabels.X, singlePlayer ? 'You (X)' : 'Player X');
        setText(playerLabels.O, singlePlayer ? 'Computer (O)' : 'Player O');
    }

    function renderSpeedMode(enabled) {
        timerDisplay.hidden = !enabled;
        speedCheckbox.checked = enabled;
    }

    function renderCountdown(seconds) {
        setText(timeLeft, String(seconds));
        timerProgress.value = seconds;
        updateTimerPresentation();
    }

    function renderTimerReady() {
        timerDisplay.dataset.phase = 'ready';
        updateTimerPresentation();
    }

    function renderDifficulty(value) {
        difficulty.value = String(value);
        setText(difficultyDescription, difficultyDescriptions[value]);
    }

    function updateTimerPresentation() {
        const phase = timerDisplay.dataset.phase;
        const paused = phase === 'paused' || phase === 'win' || phase === 'draw';
        const urgent = phase === 'timeout' || (phase === 'running' && timerProgress.value <= 2);
        timerDisplay.classList.toggle('is-paused', paused);
        timerDisplay.classList.toggle('is-urgent', urgent);
        let label = 'Time left';
        if (phase === 'ready') label = 'Make a move or start a new round';
        else if (phase === 'paused') label = 'Timer paused for computer';
        else if (paused) label = 'Round over';
        else if (phase === 'timeout') label = 'Time expired';
        else if (urgent) label = 'Hurry — time left';
        setText(timerLabel, label);
    }

    function clearHints() {
        for (const card of cards) {
            card.classList.remove('hint-card');
            card.removeAttribute('aria-description');
        }
        hintNote.classList.remove('has-hint');
        setText(hintAnnouncement, '');
    }

    function showHint(index) {
        cards[index].classList.add('hint-card');
        cards[index].setAttribute('aria-description', 'Suggested move');
        hintNote.classList.add('has-hint');
        const text = `Suggested move: ${positionName(index).toLowerCase()}.`;
        setText(hintNote, text);
        setText(hintAnnouncement, text);
    }

    function readDifficulty() {
        return Number.parseFloat(difficulty.value);
    }

    return {
        bindControls,
        render,
        renderScoreboard,
        renderMode,
        renderSpeedMode,
        renderCountdown,
        renderTimerReady,
        renderDifficulty,
        clearHints,
        showHint,
        readDifficulty
    };
}
