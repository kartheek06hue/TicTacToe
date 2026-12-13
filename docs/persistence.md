# Persistence and analytics

The app stores game progress per browser profile and website origin under `kartheek06hue/TicTacToe:saved-game`. [The storage manager](../src/services/storageManager.js) owns the single JSON snapshot. It uses storage schema **1**, independent of the application release version. The saved fields are `schemaVersion`, `preferences`, `archivedStatistics`, `recentMatches` and `persistenceMetadata.progressId`. The combined scoreboard is derived from lifetime results on each load.

## Load, record and retain

```mermaid
sequenceDiagram
    participant App as Application entry
    participant Store as Storage manager
    participant Browser as LocalStorage
    participant Stats as Statistics engine
    participant Views as Game and analytics views

    App->>Store: Initialize progress
    Store->>Browser: Read namespaced snapshot
    Browser-->>Store: JSON or missing value
    Store->>Store: Validate, migrate in memory or recover available data
    Store->>Stats: Combine archived prefix and retained suffix
    Store-->>App: Validated preferences and lifetime scores
    App->>Views: Restore settings, empty board and scoreboard
    App->>Store: Record completed match with progress generation
    Store->>Browser: Re-read latest snapshot
    Store->>Store: Validate match, generation and retained ID uniqueness
    alt More than 500 detailed records
        Store->>Stats: Fold oldest excess records into archive
        Store->>Store: Prune those detailed records
    end
    Store->>Browser: Write versioned snapshot when allowed
    Store-->>App: Accepted result and updated progress
    App->>Views: Reconcile scoreboard and refresh analytics and history
```

A completed match carries a random ID, UTC completion time, game mode, executed computer levels, derived difficulty, winner and finish reason, human result when applicable, speed flag, move count, final board, winning indices and optional duration. In an untimed round the monotonic clock starts with the first valid move. In an explicitly started speed round it can start earlier. Durations outside zero to seven days become unavailable. A speed-mode round can expire before any mark is played.

Completed records are stored oldest-first by recording order. A duplicate retained match ID is rejected. The progress generation lets the writer reject results from rounds invalidated by a reset even if a tab missed the storage event. In each write that exceeds **500** detailed rounds, the oldest excess records are folded into the archived aggregate before their details are removed. The ordered archive prefix plus retained suffix preserves lifetime totals, means and streaks within recovered, successfully recorded data. Archived boards are no longer available in history or exports.

## Validation, resets and browser scope

- Missing storage starts with zero scores and defaults. Invalid JSON starts with defaults and a recovery notice. For readable schema 1, unsupported preference values use defaults, invalid or duplicate records are dropped, and an invalid archive falls back to zero while valid recent play still counts. Validation includes canonical UTC timestamps, IDs, board/winning cells, legal outcome shapes, difficulty counts and bounded aggregate counters.
- Schema 0 has an oldest-first `matches` field and no archive. It upgrades in memory and writes schema 1 on a subsequent mutation. A newer schema is preserved during ordinary use. Only confirmed **Clear all saved data** can replace it with an empty snapshot.
- A storage access or write failure moves the tab into an in-memory session until reload. Play, analytics and export remain available. The reset dialog reports when a reset applied only to that session.
- Preferences default to Glassmorphism, local two-player, Expert and untimed play. Theme changes preserve the active board. Restored speed mode waits for a valid first move or **New round**. Explicit mode or speed changes start a fresh round and enable the clock when applicable. In-progress boards and timer handles are session state. Reload starts a fresh board and avoids replaying delayed moves or resuming an expired clock. Navigation within the app preserves an active round and timers.
- **Reset progress** replaces scores, aggregate and history with an empty generation and keeps preferences. **Reset preferences** restores the four defaults and starts a fresh board while keeping completed matches. **Clear all saved data** does both and writes a new random non-personal generation token. Cancel or Escape returns focus to the invoking control without applying the reset.

Writes rebase on the latest readable snapshot. Other tabs hear storage events and refresh scores, statistics and history. Score-only events preserve the current board, countdown and hint. A generation change invalidates the old round. Tabs pick up saved preferences on reload, and updates to a single field preserve unrelated preferences. LocalStorage offers no transactional read-modify-write across tabs. Simultaneous writes can replace one another, and the UI warns if it detects a missing recent local result. Storage does not synchronize across devices. Browser quotas and site-data deletion affect retention.

## What the numbers mean

| View                      | Definition                                                                                                                                                                                                                                                                        |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Play scoreboard           | X wins, O wins and draws combined across both modes. A completed timeout counts as a win for the other side and as a timeout in the overall count.                                                                                                                                |
| Single-player lifetime    | The human is X. Human wins, losses and draws each divide by all completed single-player games. A winning streak continues only on wins. An unbeaten streak continues on wins and draws.                                                                                           |
| Local two-player lifetime | X win rate, O win rate and draw rate divide by all completed local games. Each player's winning streak ends on any other result. The dashboard displays the local winning streaks and the single-player unbeaten streak.                                                          |
| Difficulty and pace       | Each successful computer move records the difficulty read at execution. One level throughout assigns that level. More than one is **Mixed difficulty**. Completion before any computer move is **No computer move**. Pace groups single-player results by the round's speed flag. |
| Averages and streak order | Mean moves divide by completed matches and mean duration by matches with a valid duration. Rates and means with empty denominators display a dash. Streaks use recorded completion order per mode, independent of display sorting.                                                |
| Retained trends           | Recent outcomes use up to 12 retained results for the selected mode. The calendar counts matches on seven local dates including days with no activity.                                                                                                                            |

Match history sorts newest first by completion timestamp. It filters by mode, difficulty, outcome and speed, shows up to 10 records per page, and discloses read-only final boards. Timestamps display in the browser's local time.

## Export formats

**Export JSON** contains storage schema, UTC export time, validated preferences, lifetime aggregates, newest-first retained matches and retention metadata. **Export CSV** contains newest-first retained rows with match ID, UTC completion, mode, difficulty, outcome, winner, reason, speed flag, move count and duration. It uses quoted fields, escaped quotes, CRLF and a UTF-8 BOM in the browser download. Formula-like values are neutralized. Exports are created locally, including when progress exists only in memory. The app has no import interface. See [privacy and security](privacy-security.md).
