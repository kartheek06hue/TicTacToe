import {DIFFICULTIES, MODES} from '../config.js';

const numbers = new Intl.NumberFormat();
const percents = new Intl.NumberFormat(undefined, {style: 'percent', maximumFractionDigits: 1});
const decimals = new Intl.NumberFormat(undefined, {maximumFractionDigits: 1});
const dates = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium', timeStyle: 'short'});

export const formatCount = (value) => numbers.format(value);
export const formatRate = (value) => (value === null ? '—' : percents.format(value));
export const formatDecimal = (value) => (value === null ? '—' : decimals.format(value));
export const formatDuration = (ms) => (ms === null ? '—' : `${formatDecimal(ms / 1000)} s`);
export const formatDate = (value) => dates.format(new Date(value));
export const matchMode = (match) => (match.mode === MODES.single ? 'Single player' : 'Local two-player');
export const matchDifficulty = (match) => DIFFICULTIES[match.difficulty] ?? '—';

export function describeOutcome(match) {
    if (match.reason === 'draw') return 'Draw';
    if (match.mode === MODES.local) return `Player ${match.winner} wins`;
    return match.humanOutcome === 'win' ? 'Human win' : 'Computer win';
}

export function element(document, tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}
