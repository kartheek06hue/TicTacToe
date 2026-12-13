import {AI_LEVELS, DIFFICULTIES, MODES} from '../config.js';
import {newestFirst} from '../core/matchHistory.js';
import {calculateStatistics, recentDailyActivity} from '../core/statisticsEngine.js';
import {
    describeOutcome,
    element,
    formatCount,
    formatDate,
    formatDecimal,
    formatDuration,
    formatRate,
    matchDifficulty
} from './analyticsElements.js';

const singleOutcomes = {win: 'Human wins', loss: 'Human losses', draw: 'Draws'};
const dayLabel = new Intl.DateTimeFormat(undefined, {weekday: 'short'});
const dayTitle = new Intl.DateTimeFormat(undefined, {weekday: 'long', month: 'long', day: 'numeric'});
const localOutcomes = {X: 'Player X wins', O: 'Player O wins', draw: 'Draws'};

export function createStatisticsView(document, readData) {
    const get = (id) => document.getElementById(id);
    const root = get('statistics-view');
    const mode = get('statistics-mode');
    const content = get('statistics-content');
    const make = (tag, name, text) => element(document, tag, name, text);

    function panel(title, note) {
        const section = make('section', 'panel analytics-panel');
        section.append(make('h3', '', title));
        if (note) section.append(make('p', 'analytics-note', note));
        return section;
    }

    function metrics(entries, className) {
        const list = make('dl', className);
        for (const [label, value] of entries) {
            const card = make('div', 'metric');
            card.append(make('dt', '', label), make('dd', '', value));
            list.append(card);
        }
        return list;
    }

    function renderOverview(data, single) {
        const entries = single
            ? [
                  ['Matches played', data.matches],
                  ['Human wins', data.counts.win],
                  ['Human losses', data.counts.loss],
                  ['Draws', data.counts.draw],
                  ['Human win rate', formatRate(data.rates.win)],
                  ['Best win streak', data.winning.best]
              ]
            : [
                  ['Matches played', data.matches],
                  ['Player X wins', data.counts.X],
                  ['Player O wins', data.counts.O],
                  ['Draws', data.counts.draw],
                  ['Player X win rate', formatRate(data.rates.X)],
                  ['Player O win rate', formatRate(data.rates.O)]
              ];
        return metrics(
            entries.map(([label, value]) => [label, typeof value === 'number' ? formatCount(value) : value]),
            'summary-grid'
        );
    }

    function outcomePanel(data, single) {
        const section = panel(
            'Outcome breakdown',
            single
                ? 'Rates include draws in all completed single-player matches.'
                : 'Rates use all completed local two-player matches.'
        );
        if (!data.matches) {
            section.append(make('p', 'empty-state', 'Complete a match in this mode to see its outcomes.'));
            return section;
        }

        const labels = single ? singleOutcomes : localOutcomes;
        const chart = make('div', 'outcome-bar');
        chart.setAttribute('aria-hidden', 'true');
        const legend = make('dl', 'outcome-legend');
        for (const [key, label] of Object.entries(labels)) {
            const segment = make('span', `outcome-${key}`);
            segment.style.flexGrow = data.counts[key];
            if (data.counts[key]) chart.append(segment);
            const item = make('div');
            item.append(
                make('dt', `legend-label outcome-${key}`, label),
                make('dd', '', `${formatCount(data.counts[key])} · ${formatRate(data.rates[key])}`)
            );
            legend.append(item);
        }
        section.append(chart, legend);
        return section;
    }

    function streakPanel(data, single) {
        const section = panel(
            'Streaks',
            single
                ? 'Wins build a winning streak. Wins and draws build an unbeaten streak.'
                : 'A draw breaks both streaks. Each player’s consecutive wins are counted independently.'
        );
        const values = single
            ? [
                  ['Current win streak', data.winning.current],
                  ['Best win streak', data.winning.best],
                  ['Current unbeaten streak', data.unbeaten.current],
                  ['Best unbeaten streak', data.unbeaten.best]
              ]
            : [
                  ['Current X win streak', data.streaks.X.current],
                  ['Best X win streak', data.streaks.X.best],
                  ['Current O win streak', data.streaks.O.current],
                  ['Best O win streak', data.streaks.O.best]
              ];
        section.append(
            metrics(
                values.map(([label, count]) => [label, formatCount(count)]),
                'streak-grid'
            )
        );
        return section;
    }

    function performancePanel(title, note, categories, groups) {
        const section = panel(title, note);
        const list = make('ul', 'performance-list');
        for (const [key, label] of categories) {
            const data = groups[key];
            const row = make('li', 'performance-row');
            const heading = make('div', 'performance-name');
            heading.append(
                make('strong', '', label),
                make(
                    'span',
                    'analytics-note',
                    data.matches ? `${formatCount(data.matches)} played` : 'No matches yet'
                )
            );
            row.append(heading);
            if (data.matches) {
                const bar = make('div', 'rate-track');
                bar.setAttribute('aria-hidden', 'true');
                const fill = make('span');
                fill.style.inlineSize = `${data.rates.win * 100}%`;
                bar.append(fill);
                row.append(
                    bar,
                    make('p', 'performance-rate', `${formatRate(data.rates.win)} wins`),
                    make(
                        'p',
                        'analytics-note performance-counts',
                        `${formatCount(data.counts.win)} W · ${formatCount(data.counts.loss)} L · ${formatCount(data.counts.draw)} D`
                    )
                );
            }
            list.append(row);
        }
        section.append(list);
        return section;
    }

    function recentPanel(matches, single) {
        const section = panel(
            'Recent form',
            'Last 12 retained matches in this mode, oldest to newest. Each result represents one round.'
        );
        if (!matches.length) {
            section.append(make('p', 'empty-state', 'No retained matches in this mode yet.'));
            return section;
        }
        const results = make('ol', 'recent-sequence');
        results.setAttribute('role', 'list');
        results.setAttribute('aria-label', 'Recent outcomes in chronological order');
        for (const match of matches.slice(0, 12).reverse()) {
            const item = make(
                'li',
                `recent-mark outcome-${match.winner === null ? 'draw' : single ? match.humanOutcome : match.winner}`
            );
            const mark = make(
                'span',
                '',
                match.winner === null ? 'D' : single ? (match.winner === 'X' ? 'W' : 'L') : match.winner
            );
            mark.setAttribute('aria-hidden', 'true');
            item.append(
                mark,
                make(
                    'span',
                    'sr-only',
                    `${describeOutcome(match)}${match.reason === 'timeout' ? ' by timeout' : ''}, ${formatDate(match.completedAt)}`
                )
            );
            results.append(item);
        }
        const legend = single ? 'W Win · L Loss · D Draw' : 'X Player X wins · O Player O wins · D Draw';
        const activity = make('ul', 'activity-list');
        activity.setAttribute('role', 'list');
        activity.setAttribute('aria-label', 'Latest matches');
        for (const match of matches.slice(0, 3)) {
            const entry = make('li');
            const time = make('time', 'analytics-note', formatDate(match.completedAt));
            time.dateTime = match.completedAt;
            entry.append(
                make(
                    'strong',
                    '',
                    `${describeOutcome(match)}${match.reason === 'timeout' ? ' · Timeout' : ''}`
                ),
                make('span', 'analytics-note', single ? matchDifficulty(match) : 'Local two-player'),
                time
            );
            activity.append(entry);
        }
        section.append(results, make('p', 'analytics-note', legend), activity);
        return section;
    }

    function activityPanel(matches) {
        const section = panel(
            'Matches this week',
            'Retained matches over the last seven calendar days, including today.'
        );
        const days = recentDailyActivity(matches);
        const peak = Math.max(...days.map((day) => day.matches), 1);
        const list = make('ol', 'daily-chart');
        list.setAttribute('role', 'list');
        for (const {date, matches} of days) {
            const item = make('li');
            const bar = make('div', 'day-bar');
            bar.setAttribute('aria-hidden', 'true');
            const fill = make('span');
            fill.style.blockSize = `${(matches / peak) * 100}%`;
            bar.append(fill);
            const count = make('strong', '', formatCount(matches));
            const weekday = make('span', '', dayLabel.format(date));
            count.setAttribute('aria-hidden', 'true');
            weekday.setAttribute('aria-hidden', 'true');
            item.append(
                make(
                    'span',
                    'sr-only',
                    `${dayTitle.format(date)}, ${formatCount(matches)} completed ${matches === 1 ? 'match' : 'matches'}`
                ),
                count,
                bar,
                weekday
            );
            list.append(item);
        }
        section.append(list);
        if (days.every((day) => day.matches === 0)) {
            section.append(make('p', 'analytics-note', 'No matches in this date range.'));
        }
        return section;
    }

    function render() {
        if (root.hidden) return;
        const {lifetimeStatistics, recentMatches} = readData();
        const {general, single, local} = calculateStatistics(lifetimeStatistics);
        const isSingle = mode.value === MODES.single;
        const data = isSingle ? single : local;
        const performance = make('div', 'analytics-pair');
        performance.append(outcomePanel(data, isSingle), streakPanel(data, isSingle));
        const all = panel('All rounds', 'Lifetime totals across both modes.');
        all.append(
            metrics(
                [
                    ['Completed matches', formatCount(general.matches)],
                    ['Single player', formatCount(single.matches)],
                    ['Local two-player', formatCount(local.matches)],
                    ['X victories', formatCount(general.scores.X)],
                    ['O victories', formatCount(general.scores.O)],
                    ['Draws', formatCount(general.scores.ties)],
                    ['Timeouts', formatCount(general.timeouts)],
                    ['Average moves', formatDecimal(general.averageMoves)],
                    ['Average duration', formatDuration(general.averageDurationMs)]
                ],
                'overview-grid'
            )
        );

        const sections = [renderOverview(data, isSingle), performance];
        if (isSingle) {
            const comparison = make('div', 'analytics-pair comparison-pair');
            comparison.append(
                performancePanel(
                    'Difficulty performance',
                    'Lifetime results by difficulty used in actual computer moves.',
                    [...AI_LEVELS.map(String), 'mixed', 'none'].map((key) => [key, DIFFICULTIES[key]]),
                    single.difficulty
                ),
                performancePanel(
                    'Standard and speed',
                    'Lifetime single-player performance by round pace.',
                    [
                        ['standard', 'Standard'],
                        ['speed', 'Speed mode']
                    ],
                    single.pace
                )
            );
            sections.push(comparison);
        }
        const retained = newestFirst(recentMatches).filter((match) => match.mode === mode.value);
        const trends = make('div', 'analytics-pair');
        trends.append(recentPanel(retained, isSingle), activityPanel(retained));
        sections.push(trends, all);
        content.replaceChildren(...sections);
    }

    mode.addEventListener('change', render);
    return {
        render,
        setMode: (value) => {
            mode.value = value;
        }
    };
}
