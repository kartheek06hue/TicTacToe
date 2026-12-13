import {newestFirst} from '../core/matchHistory.js';
import {HISTORY_LIMIT} from './storageManager.js';

export function serializeJSON(snapshot, now = Date.now) {
    const {schemaVersion, preferences, lifetimeStatistics, recentMatches} = snapshot;
    return JSON.stringify(
        {
            schemaVersion,
            exportedAt: new Date(now()).toISOString(),
            preferences,
            lifetimeStatistics,
            retainedMatches: newestFirst(recentMatches),
            retention: {limit: HISTORY_LIMIT, retained: recentMatches.length, order: 'newest-first'}
        },
        null,
        2
    );
}

export function escapeCSV(value) {
    let field = String(value ?? '');
    if (/^\s*[=+\-@]|^[\t\r\n]/u.test(field)) field = `'${field}`;
    return `"${field.replaceAll('"', '""')}"`;
}

export function serializeCSV(matches) {
    const rows = [
        [
            'Match ID',
            'Completed at (UTC)',
            'Game mode',
            'Difficulty',
            'Outcome',
            'Winner',
            'Outcome reason',
            'Speed mode',
            'Move count',
            'Duration (ms)'
        ]
    ];
    for (const match of newestFirst(matches)) {
        rows.push([
            match.id,
            match.completedAt,
            match.mode,
            match.difficulty,
            match.humanOutcome ?? (match.winner ? `${match.winner} win` : 'draw'),
            match.winner,
            match.reason,
            match.speedMode,
            match.moveCount,
            match.durationMs
        ]);
    }
    return rows.map((row) => row.map(escapeCSV).join(',')).join('\r\n') + '\r\n';
}

export function downloadData(document, format, snapshot) {
    const date = new Date().toISOString().slice(0, 10);
    const json = format === 'json';
    const contents = json ? serializeJSON(snapshot) : '\uFEFF' + serializeCSV(snapshot.recentMatches);
    const type = json ? 'application/json' : 'text/csv;charset=utf-8';
    const url = URL.createObjectURL(new Blob([contents], {type}));
    const link = document.createElement('a');
    link.href = url;
    link.download = `tic-tac-toe-${json ? 'data' : 'matches'}-${date}.${format}`;
    document.body.append(link);
    link.click();
    link.remove();
    document.defaultView.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
