import {AI_LEVELS, DIFFICULTIES, EMPTY_CELL} from '../config.js';
import {filterMatches} from '../core/matchHistory.js';
import {
    describeOutcome,
    element,
    formatCount,
    formatDate,
    formatDuration,
    matchDifficulty,
    matchMode
} from './analyticsElements.js';

const PAGE_SIZE = 10;
const reasons = {win: 'Three in a row', draw: 'Draw', timeout: 'Timeout'};

export function createHistoryView(document, readData) {
    const get = (id) => document.getElementById(id);
    const root = get('history-view');
    const list = get('match-list');
    const previous = get('history-prev');
    const next = get('history-next');
    const empty = get('history-empty');
    const filters = Object.fromEntries(
        ['mode', 'difficulty', 'outcome', 'speed'].map((key) => [key, get(`filter-${key}`)])
    );
    const make = (tag, name, text) => element(document, tag, name, text);
    let index = 0;
    let lastCards;

    for (const level of [...AI_LEVELS.map(String), 'mixed', 'none']) {
        const option = make('option', '', DIFFICULTIES[level]);
        option.value = level;
        filters.difficulty.append(option);
    }

    function boardPreview(match) {
        const details = make('details', 'match-board');
        const summary = make('summary', '', 'Final board');
        const board = make('div', 'board-preview');
        board.setAttribute('role', 'img');
        function describeRow(row) {
            return `Row ${row + 1}: ${match.board
                .slice(row * 3, row * 3 + 3)
                .map((mark, col) => {
                    if (mark === EMPTY_CELL) return 'empty';
                    return match.winningCells.includes(row * 3 + col) ? `${mark} (winning cell)` : mark;
                })
                .join(', ')}`;
        }
        board.setAttribute('aria-label', `Final board. ${[0, 1, 2].map(describeRow).join('. ')}.`);
        match.board.forEach((mark, index) => {
            const cell = make(
                'span',
                match.winningCells.includes(index) ? 'preview-winner' : '',
                mark === EMPTY_CELL ? '·' : mark
            );
            cell.setAttribute('aria-hidden', 'true');
            board.append(cell);
        });
        details.append(summary, board);
        return details;
    }

    function matchCard(match) {
        const item = make('li', 'match-record');
        item.dataset.matchId = match.id;
        const heading = make('div', 'match-heading');
        const time = make('time', 'analytics-note', formatDate(match.completedAt));
        time.dateTime = match.completedAt;
        const title = make('h4', '', describeOutcome(match));
        heading.append(title, time);
        const data = make('dl', 'match-data');
        for (const [label, value] of [
            ['Mode', matchMode(match)],
            ['Difficulty', matchDifficulty(match)],
            ['Result', reasons[match.reason]],
            ['Pace', match.speedMode ? 'Speed mode' : 'Standard'],
            ['Moves', formatCount(match.moveCount)],
            ['Duration', formatDuration(match.durationMs)]
        ]) {
            const pair = make('div');
            pair.append(make('dt', '', label), make('dd', '', value));
            data.append(pair);
        }
        item.append(heading, data, boardPreview(match));
        return item;
    }

    function render() {
        if (root.hidden) return;
        const {recentMatches} = readData();
        const values = Object.fromEntries(Object.entries(filters).map(([key, input]) => [key, input.value]));
        const matches = filterMatches(recentMatches, values);
        const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
        index = Math.min(index, pages - 1);
        const onPage = matches.slice(index * PAGE_SIZE, (index + 1) * PAGE_SIZE);
        const count = get('history-count');
        const message = `${formatCount(matches.length)} of ${formatCount(recentMatches.length)} retained matches`;
        if (count.textContent !== message) count.textContent = message;
        empty.hidden = matches.length !== 0;
        empty.textContent = recentMatches.length
            ? 'No matches fit these filters. Try resetting them.'
            : 'No completed matches yet. Finish a round to start your history.';
        get('history-pages').hidden = pages === 1;
        previous.setAttribute('aria-disabled', String(index === 0));
        next.setAttribute('aria-disabled', String(index + 1 >= pages));
        const page = get('history-page');
        const pageText = `Page ${formatCount(index + 1)} of ${formatCount(pages)}`;
        if (page.textContent !== pageText) page.textContent = pageText;

        const signature = onPage.map((match) => match.id).join('|');
        if (signature === lastCards) return;
        lastCards = signature;
        const open = new Set(
            [...list.querySelectorAll('details[open]')].map(
                (details) => details.closest('li').dataset.matchId
            )
        );
        const focused = document.activeElement.closest('[data-match-id]')?.dataset.matchId;
        const cards = onPage.map(matchCard);
        for (const card of cards) card.querySelector('details').open = open.has(card.dataset.matchId);
        list.replaceChildren(...cards);
        if (focused) {
            const target =
                cards.find((card) => card.dataset.matchId === focused)?.querySelector('summary') ??
                get('filter-mode');
            target.focus({preventScroll: true});
        }
    }

    function filterChanged() {
        index = 0;
        render();
    }

    for (const input of Object.values(filters)) input.addEventListener('change', filterChanged);
    get('reset-filters').addEventListener('click', () => {
        for (const input of Object.values(filters)) input.value = '';
        filterChanged();
    });
    for (const [button, step] of [
        [previous, -1],
        [next, 1]
    ]) {
        button.addEventListener('click', () => {
            if (button.getAttribute('aria-disabled') === 'true') return;
            index += step;
            render();
        });
    }

    return {render};
}
