import {createGameController} from './controllers/gameController.js';
import {createGameEngine} from './core/gameEngine.js';
import {createAudioManager} from './services/audioManager.js';
import {createBotDialogue} from './services/botDialogue.js';
import {createTimerManager} from './services/timerManager.js';
import {createRenderer} from './ui/renderer.js';
import {bindThemeManager} from './ui/themeManager.js';

const game = createGameEngine();
const renderer = createRenderer(document);
const controller = createGameController({
    game,
    renderer,
    timer: createTimerManager(),
    audio: createAudioManager(window.AudioContext || window.webkitAudioContext),
    dialogue: createBotDialogue(document.getElementById('bot-dialogue'), document.getElementById('opponent'))
});

renderer.bindControls(controller);
bindThemeManager(document);
renderer.render(game.getState());
