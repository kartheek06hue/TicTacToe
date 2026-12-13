import {AI_LEVELS, DEFAULT_PREFERENCES, MODES, THEMES} from '../config.js';
import {createId, validateMatch} from '../core/matchHistory.js';
import {createAggregate, extendAggregate, getScores, validateAggregate} from '../core/statisticsEngine.js';

export const STORAGE_KEY = 'kartheek06hue/TicTacToe:saved-game';
export const SCHEMA_VERSION = 1;
export const HISTORY_LIMIT = 500;
const INITIAL_PROGRESS = 'initial';

const preferenceValues = {
    theme: THEMES,
    mode: Object.values(MODES),
    difficulty: AI_LEVELS,
    speedMode: [false, true]
};

export function validatePreferences(data) {
    return Object.fromEntries(
        Object.entries(preferenceValues).map(([key, allowed]) => [
            key,
            allowed.includes(data?.[key]) ? data[key] : DEFAULT_PREFERENCES[key]
        ])
    );
}

function emptySnapshot() {
    return {
        schemaVersion: SCHEMA_VERSION,
        preferences: {...DEFAULT_PREFERENCES},
        archivedStatistics: createAggregate(),
        recentMatches: [],
        persistenceMetadata: {progressId: INITIAL_PROGRESS}
    };
}

function readHistory(entries) {
    const records = [];
    const ids = new Set();
    if (!Array.isArray(entries)) return records;
    for (const entry of entries) {
        const match = validateMatch(entry);
        if (!match || ids.has(match.id)) continue;
        ids.add(match.id);
        records.push(match);
    }
    return records;
}

function retain(snapshot) {
    const excess = snapshot.recentMatches.length - HISTORY_LIMIT;
    if (excess <= 0) return snapshot;
    return {
        ...snapshot,
        archivedStatistics: extendAggregate(
            snapshot.archivedStatistics,
            snapshot.recentMatches.slice(0, excess)
        ),
        recentMatches: snapshot.recentMatches.slice(excess)
    };
}

export function decodeSnapshot(raw) {
    const defaults = emptySnapshot();
    if (raw === null) return {snapshot: defaults, status: 'ready'};
    let data;
    try {
        data = JSON.parse(raw);
    } catch {
        return {snapshot: defaults, status: 'recovered'};
    }
    if (Number.isSafeInteger(data?.schemaVersion) && data.schemaVersion > SCHEMA_VERSION) {
        return {snapshot: defaults, status: 'newer'};
    }
    // Version 0 is a documented transitional format with oldest-first match details and no archive.
    if (data?.schemaVersion === 0) {
        return {
            snapshot: retain({
                ...defaults,
                preferences: validatePreferences(data.preferences),
                recentMatches: readHistory(data.matches)
            }),
            status: 'recovered'
        };
    }
    if (data?.schemaVersion !== SCHEMA_VERSION) return {snapshot: defaults, status: 'recovered'};

    const preferences = validatePreferences(data.preferences);
    const archivedStatistics = validateAggregate(data.archivedStatistics);
    const recentMatches = readHistory(data.recentMatches);
    const progressId = data.persistenceMetadata?.progressId;
    const validProgress = typeof progressId === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(progressId);
    const validPreferences = Object.entries(preferences).every(
        ([key, value]) => data.preferences?.[key] === value
    );
    const recovered =
        !archivedStatistics ||
        !validProgress ||
        !validPreferences ||
        !Array.isArray(data.recentMatches) ||
        recentMatches.length !== data.recentMatches.length ||
        recentMatches.length > HISTORY_LIMIT;
    return {
        snapshot: retain({
            schemaVersion: SCHEMA_VERSION,
            preferences,
            archivedStatistics: archivedStatistics ?? defaults.archivedStatistics,
            recentMatches,
            persistenceMetadata: {progressId: validProgress ? progressId : INITIAL_PROGRESS}
        }),
        status: recovered ? 'recovered' : 'ready'
    };
}

// All mutations rebase on the newest readable snapshot. LocalStorage has no cross-tab compare-and-swap.
export function createStorageManager({getStorage = () => globalThis.localStorage, newId = createId} = {}) {
    let snapshot = emptySnapshot();
    let lifetime = snapshot.archivedStatistics;
    let raw;
    let status = 'ready';
    let lastLocalMatch;
    const roundCount = (scores) => scores.X + scores.O + scores.ties;
    let conflict = false;
    let sessionOnly = false;

    function sync() {
        const previousProgress = snapshot.persistenceMetadata.progressId;
        let removed = false;
        if (!sessionOnly) {
            try {
                const latest = getStorage().getItem(STORAGE_KEY);
                if (latest !== raw) {
                    removed = latest === null && typeof raw === 'string';
                    raw = latest;
                    const decoded = decodeSnapshot(latest);
                    status = decoded.status;
                    if (status !== 'newer') {
                        snapshot = decoded.snapshot;
                        lifetime = extendAggregate(snapshot.archivedStatistics, snapshot.recentMatches);
                    }
                    if (removed || snapshot.persistenceMetadata.progressId !== previousProgress) {
                        lastLocalMatch = undefined;
                        conflict = false;
                    } else if (
                        status === 'ready' &&
                        lastLocalMatch &&
                        roundCount(getScores(lifetime)) - lastLocalMatch.count < HISTORY_LIMIT &&
                        !snapshot.recentMatches.some((match) => match.id === lastLocalMatch.id)
                    ) {
                        conflict = true;
                    }
                }
            } catch {
                status = 'unavailable';
                sessionOnly = true;
            }
        }
        return {
            removed,
            changedProgress: removed || snapshot.persistenceMetadata.progressId !== previousProgress
        };
    }

    function commit(next, nextLifetime, replaceNewer = false) {
        snapshot = next;
        lifetime = nextLifetime;
        if (sessionOnly || (status === 'newer' && !replaceNewer)) return false;
        try {
            const serialized = JSON.stringify(next);
            if (serialized !== raw) getStorage().setItem(STORAGE_KEY, serialized);
            raw = serialized;
            status = 'ready';
            return true;
        } catch {
            status = 'unavailable';
            sessionOnly = true;
            return false;
        }
    }

    function getProgress() {
        return {scores: getScores(lifetime), id: snapshot.persistenceMetadata.progressId};
    }

    function getSnapshot() {
        return structuredClone({...snapshot, lifetimeStatistics: lifetime});
    }

    function updatePreferences(patch) {
        const syncResult = sync();
        const preferences = validatePreferences({...snapshot.preferences, ...patch});
        const changed = Object.keys(preferences).some(
            (key) => preferences[key] !== snapshot.preferences[key]
        );
        const saved = changed ? commit({...snapshot, preferences}, lifetime) : status === 'ready';
        return {...syncResult, saved};
    }

    function recordMatch(candidate, progressId) {
        const {changedProgress} = sync();
        const match = validateMatch(candidate);
        if (!match || changedProgress || snapshot.persistenceMetadata.progressId !== progressId)
            return {accepted: false};
        if (snapshot.recentMatches.some((record) => record.id === match.id)) return {accepted: false};
        const next = retain({...snapshot, recentMatches: [...snapshot.recentMatches, match]});
        const saved = commit(next, extendAggregate(lifetime, [match]));
        if (saved) lastLocalMatch = {id: match.id, count: roundCount(getScores(lifetime))};
        return {accepted: true, saved};
    }

    function reset(scope) {
        if (scope === 'preferences') {
            sync();
            if (raw === null && status === 'ready') return true;
            return commit({...snapshot, preferences: {...DEFAULT_PREFERENCES}}, lifetime);
        }
        if (scope !== 'progress' && scope !== 'all') return false;
        sync();
        lastLocalMatch = undefined;
        conflict = false;
        const next = emptySnapshot();
        // Persist the new generation even when all progress and customized preferences are cleared.
        next.persistenceMetadata.progressId = newId();
        if (scope === 'progress') next.preferences = snapshot.preferences;
        return commit(next, next.archivedStatistics, scope === 'all');
    }

    sync();
    return {
        sync,
        getSnapshot,
        getProgress,
        updatePreferences,
        recordMatch,
        reset,
        getStatus: () => (status === 'ready' && conflict ? 'conflict' : status)
    };
}
