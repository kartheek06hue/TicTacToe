import {MODES} from './config.js';
import {createGameController} from './controllers/gameController.js';
import {createGameEngine} from './core/gameEngine.js';
import {createAudioManager} from './services/audioManager.js';
import {createBotDialogue} from './services/botDialogue.js';
import {downloadData} from './services/exportManager.js';
import {createStorageManager, STORAGE_KEY} from './services/storageManager.js';
import {createTimerManager} from './services/timerManager.js';
import {createHistoryView} from './ui/historyView.js';
import {createRenderer} from './ui/renderer.js';
import {createStatisticsView} from './ui/statisticsView.js';
import {bindThemeManager} from './ui/themeManager.js';

const get = (id) => document.getElementById(id);
const storage = createStorageManager();
let progress = storage.getProgress();
const renderer = createRenderer(document);
const game = createGameEngine(progress.scores);
const statistics = createStatisticsView(document, storage.getSnapshot);
const history = createHistoryView(document, storage.getSnapshot);
const messages = {
    recovered: 'Some saved data was unreadable or from an older format. Available progress was recovered.',
    unavailable: 'Progress can’t be saved in this browser. You can keep playing for this session.',
    newer: 'Saved data uses a newer format. This session’s changes won’t be saved.',
    conflict: 'Another tab updated saved progress at the same time. A recent result may be missing.'
};

function renderSavedData() {
    const status = get('storage-status');
    const message = messages[storage.getStatus()] ?? '';
    if (status.textContent !== message) status.textContent = message;
    status.classList.toggle('sr-only', !message);
    statistics.render();
    history.render();
}

function syncProgress({changedProgress = false, restorePreferences = false} = {}) {
    const previous = progress;
    progress = storage.getProgress();
    game.setScores(progress.scores);
    if (restorePreferences) restoreSettings();
    else if (changedProgress || progress.id !== previous.id) controller.restart(false);
    else if (Object.keys(progress.scores).some((key) => previous.scores[key] !== progress.scores[key])) {
        renderer.renderScoreboard(game.getState());
    }
    renderSavedData();
}

const controller = createGameController({
    game,
    renderer,
    timer: createTimerManager(),
    audio: createAudioManager(window.AudioContext || window.webkitAudioContext),
    dialogue: createBotDialogue(get('bot-dialogue'), get('opponent')),
    onCompleted(match) {
        const {accepted} = storage.recordMatch(match, progress.id);
        progress = storage.getProgress();
        game.setScores(progress.scores);
        if (!accepted) controller.restart(false);
        renderSavedData();
        return accepted;
    }
});

function savePreference(patch) {
    syncProgress(storage.updatePreferences(patch));
}

const theme = bindThemeManager(document, (value) => {
    theme.render(value);
    savePreference({theme: value});
});

function restoreSettings() {
    const {preferences} = storage.getSnapshot();
    theme.render(preferences.theme);
    renderer.renderDifficulty(preferences.difficulty);
    controller.restoreSettings(preferences);
    statistics.setMode(preferences.mode);
}

renderer.bindControls({
    ...controller,
    setSinglePlayer(enabled) {
        controller.setSinglePlayer(enabled);
        savePreference({mode: enabled ? MODES.single : MODES.local});
    },
    setSpeedMode(enabled) {
        controller.setSpeedMode(enabled);
        savePreference({speedMode: enabled});
    },
    setDifficulty(value) {
        renderer.renderDifficulty(value);
        savePreference({difficulty: value});
    }
});
restoreSettings();
renderSavedData();

window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    syncProgress(storage.sync());
});

const viewButtons = [...document.querySelectorAll('[data-view]')];
function showView(name, focus = true) {
    for (const button of viewButtons) {
        const active = button.dataset.view === name;
        get(`${button.dataset.view}-view`).hidden = !active;
        if (active) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
    }
    renderSavedData();
    if (focus) {
        const target = name === 'play' ? viewButtons[0] : get(`${name}-title`);
        target.focus();
    }
}
for (const button of viewButtons) button.addEventListener('click', () => showView(button.dataset.view));
document.querySelector('.guide-link').addEventListener('click', () => showView('play', false));

for (const format of ['json', 'csv']) {
    get(`export-${format}`).addEventListener('click', () => {
        syncProgress(storage.sync());
        downloadData(document, format, storage.getSnapshot());
    });
}

const resetCopy = {
    progress: [
        'Reset progress',
        'This clears the scoreboard, lifetime statistics and match history. An active round will end.'
    ],
    preferences: [
        'Reset preferences',
        'This restores the original theme, game mode, difficulty and speed setting. An active round will end.'
    ],
    all: [
        'Clear all saved data',
        'This clears all Tic-Tac-Toe progress and preferences in this browser. An active round will end.'
    ]
};
const resetDialog = get('reset-dialog');
let resetTrigger;
for (const button of document.querySelectorAll('[data-reset]')) {
    button.addEventListener('click', () => {
        resetTrigger = button;
        const [label, description] = resetCopy[button.dataset.reset];
        get('reset-title').textContent = `${label}?`;
        get('reset-description').textContent = description;
        get('confirm-reset').textContent = label;
        resetDialog.returnValue = '';
        resetDialog.showModal();
    });
}
resetDialog.addEventListener('close', () => {
    if (resetDialog.returnValue === 'confirm') {
        const scope = resetTrigger.dataset.reset;
        const saved = storage.reset(scope);
        syncProgress({changedProgress: scope === 'progress', restorePreferences: scope !== 'progress'});
        get('reset-feedback').textContent = saved
            ? {
                  progress: 'Progress reset.',
                  preferences: 'Default preferences restored.',
                  all: 'All saved Tic-Tac-Toe data cleared.'
              }[scope]
            : 'Reset applied for this session only. Saved data could not be changed.';
    }
    resetTrigger.focus();
});
