import {DIFFICULTIES, MODES} from '../config.js';
import {MAX_DURATION_MS} from './matchHistory.js';

const results = () => ({win: 0, loss: 0, draw: 0});
const streak = () => ({current: 0, best: 0});
const maxMatches = 10_000_000;

export function createAggregate() {
    return {
        timeouts: 0,
        moves: 0,
        timedRounds: 0,
        durationMs: 0,
        single: {
            difficulty: Object.fromEntries(Object.keys(DIFFICULTIES).map((level) => [level, results()])),
            pace: {standard: results(), speed: results()},
            winning: streak(),
            unbeaten: streak()
        },
        local: {X: 0, O: 0, draw: 0, streaks: {X: streak(), O: streak()}}
    };
}

function advance(streak, continues) {
    streak.current = continues ? streak.current + 1 : 0;
    streak.best = Math.max(streak.best, streak.current);
}

function incorporate(aggregate, match) {
    aggregate.timeouts += Number(match.reason === 'timeout');
    aggregate.moves += match.moveCount;
    if (match.durationMs !== null) {
        aggregate.timedRounds++;
        aggregate.durationMs += match.durationMs;
    }
    if (match.mode === MODES.single) {
        const {difficulty, pace, winning, unbeaten} = aggregate.single;
        const outcome = match.humanOutcome;
        difficulty[match.difficulty][outcome]++;
        pace[match.speedMode ? 'speed' : 'standard'][outcome]++;
        advance(winning, outcome === 'win');
        advance(unbeaten, outcome !== 'loss');
    } else {
        const local = aggregate.local;
        local[match.winner ?? 'draw']++;
        advance(local.streaks.X, match.winner === 'X');
        advance(local.streaks.O, match.winner === 'O');
    }
}

export function extendAggregate(archive, matches) {
    const aggregate = structuredClone(archive);
    for (const match of matches) incorporate(aggregate, match);
    return aggregate;
}

function sumResults(groups) {
    const total = results();
    for (const group of Object.values(groups)) {
        for (const key of Object.keys(total)) total[key] += group[key];
    }
    return total;
}

function total(counts) {
    return Object.values(counts).reduce((sum, count) => sum + count, 0);
}

function count(value, max = maxMatches) {
    return Number.isSafeInteger(value) && value >= 0 && value <= max;
}

function readCounters(data, keys) {
    if (!keys.every((key) => count(data?.[key]))) return null;
    return Object.fromEntries(keys.map((key) => [key, data[key]]));
}

function readStreak(data, max, breaks) {
    if (
        !count(data?.best, max) ||
        !count(data.current, data.best) ||
        Math.ceil(max / (breaks + 1)) > data.best ||
        (breaks === 0 && data.current !== max)
    )
        return null;
    return {current: data.current, best: data.best};
}

export function validateAggregate(data) {
    const shape = createAggregate();
    for (const [field, categories] of Object.entries({
        difficulty: shape.single.difficulty,
        pace: shape.single.pace
    })) {
        for (const category of Object.keys(categories)) {
            const bucket = readCounters(data?.single?.[field]?.[category], ['win', 'loss', 'draw']);
            if (!bucket) return null;
            categories[category] = bucket;
        }
    }
    const local = readCounters(data?.local, ['X', 'O', 'draw']);
    if (!local) return null;
    const human = sumResults(shape.single.difficulty);
    const pace = sumResults(shape.single.pace);
    const matches = total(human) + total(local);
    if (!count(matches) || Object.keys(human).some((key) => human[key] !== pace[key])) return null;

    const winning = readStreak(data.single.winning, human.win, human.loss + human.draw);
    const unbeaten = readStreak(data.single.unbeaten, human.win + human.draw, human.loss);
    const X = readStreak(data.local.streaks?.X, local.X, local.O + local.draw);
    const O = readStreak(data.local.streaks?.O, local.O, local.X + local.draw);
    if (
        !winning ||
        !unbeaten ||
        !X ||
        !O ||
        (X.current && O.current) ||
        winning.current > unbeaten.current ||
        winning.best > unbeaten.best
    )
        return null;
    const {timeouts, moves, timedRounds, durationMs} = data;
    const draws = human.draw + local.draw;
    const wins = matches - draws - timeouts;
    if (
        !count(timeouts, local.X + local.O + human.loss) ||
        !count(moves, draws * 9 + wins * 9 + timeouts * 8) ||
        moves < draws * 9 + wins * 5 ||
        !count(timedRounds, matches) ||
        !count(durationMs, timedRounds * MAX_DURATION_MS)
    )
        return null;

    return {
        timeouts,
        moves,
        timedRounds,
        durationMs,
        single: {...shape.single, winning, unbeaten},
        local: {...local, streaks: {X, O}}
    };
}

export function getScores(aggregate) {
    const human = sumResults(aggregate.single.difficulty);
    return {
        X: aggregate.local.X + human.win,
        O: aggregate.local.O + human.loss,
        ties: aggregate.local.draw + human.draw
    };
}

function rate(numerator, denominator) {
    return denominator ? numerator / denominator : null;
}

function summarize(counts) {
    const matches = total(counts);
    return {
        counts,
        matches,
        rates: Object.fromEntries(
            Object.entries(counts).map(([outcome, value]) => [outcome, rate(value, matches)])
        )
    };
}

export function calculateStatistics(aggregate) {
    const single = summarize(sumResults(aggregate.single.difficulty));
    const {X, O, draw} = aggregate.local;
    const local = summarize({X, O, draw});
    const matches = single.matches + local.matches;
    return {
        general: {
            matches,
            scores: getScores(aggregate),
            timeouts: aggregate.timeouts,
            averageMoves: rate(aggregate.moves, matches),
            averageDurationMs: rate(aggregate.durationMs, aggregate.timedRounds)
        },
        single: {
            ...single,
            winning: {...aggregate.single.winning},
            unbeaten: {...aggregate.single.unbeaten},
            difficulty: Object.fromEntries(
                Object.entries(aggregate.single.difficulty).map(([level, counts]) => [
                    level,
                    summarize({...counts})
                ])
            ),
            pace: Object.fromEntries(
                Object.entries(aggregate.single.pace).map(([speed, counts]) => [
                    speed,
                    summarize({...counts})
                ])
            )
        },
        local: {...local, streaks: structuredClone(aggregate.local.streaks)}
    };
}

export function recentDailyActivity(matches, today = new Date(), days = 7) {
    function localDateKey(date) {
        return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    }

    const buckets = new Map();
    for (let offset = days - 1; offset >= 0; offset--) {
        const date = new Date(today);
        date.setHours(12, 0, 0, 0);
        date.setDate(today.getDate() - offset);
        buckets.set(localDateKey(date), {date, matches: 0});
    }
    for (const match of matches) {
        const bucket = buckets.get(localDateKey(new Date(match.completedAt)));
        if (bucket) bucket.matches++;
    }
    return [...buckets.values()];
}
