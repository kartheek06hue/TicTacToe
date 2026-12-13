"""Create deterministic match snapshots in the temporary test origin only."""
KEY = "kartheek06hue/TicTacToe:saved-game"


def seed_data(page, size, archived=0):
    return page.evaluate("""async ([key, size, archived]) => {
        const {matchFixture} = await import('./tests/fixtures/matches.js');
        const {createAggregate} = await import('./src/core/statisticsEngine.js');
        const {DEFAULT_PREFERENCES} = await import('./src/config.js');
        const matches = Array.from({length: size}, (_, i) => matchFixture(i, {
            outcome: ['X', 'O', 'draw', 'timeout'][i % 4], time: Date.UTC(2025, 11, 31) + i * 1000
        }));
        const archive = createAggregate();
        archive.local.X = archived;
        archive.local.streaks.X = {current: archived, best: archived};
        archive.moves = archived * 5;
        const data = {schemaVersion: 1, preferences: DEFAULT_PREFERENCES, archivedStatistics: archive,
            recentMatches: matches, persistenceMetadata: {progressId: 'initial'}};
        const encoded = JSON.stringify(data);
        localStorage.setItem(key, encoded);
        return new TextEncoder().encode(encoded).length;
    }""", [KEY, size, archived])
