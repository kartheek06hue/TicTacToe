export const BOARD_SIZE = 9;
export const EMPTY_CELL = 'E';
export const TURN_SECONDS = 5;
export const COMPUTER_MOVE_DELAY_MS = 500;

export const MODES = {single: 'single-player', local: 'local-two-player'};
export const DIFFICULTIES = {
    0: 'Novice',
    0.25: 'Apprentice',
    0.5: 'Intermediate',
    0.75: 'Advanced',
    1: 'Expert',
    mixed: 'Mixed difficulty',
    none: 'No computer move'
};
export const AI_LEVELS = [0, 0.25, 0.5, 0.75, 1];
export const THEMES = ['theme-glass', 'theme-cyberpunk', 'theme-arcade', 'theme-minimal'];
export const DEFAULT_PREFERENCES = Object.freeze({
    theme: 'theme-glass',
    mode: MODES.local,
    difficulty: 1,
    speedMode: false
});
