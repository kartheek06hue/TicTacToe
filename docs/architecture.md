# Application architecture

Tic-Tac-Toe runs entirely in one browser tab. [The HTML entry point](../index.html) loads the stylesheet and the native ES module graph through `src/main.js`. When the markup is available, the entry module reads saved progress, creates the game with restored scores, wires controller dependencies and registers DOM listeners once. No bundler, backend or runtime packages are required.

Before Phase 3, a classic script shared board, score, mode, timer and DOM variables. Move handling mixed rule checks with mark rendering, restart registered the board handler again, and testing Minimax required a fake DOM around the script. The [Phase 3 refactor](https://github.com/kartheek06hue/TicTacToe/pull/3) extracted the current model, controller, services and views.

## Runtime collaboration

The entry module constructs the controller and injects the game engine, renderer, timer, audio and dialogue services. It handles application navigation, saved-data controls and completion callbacks. The controller owns round orchestration. The game engine alone changes the authoritative board, next player, round result and live scores. The storage manager owns the validated browser snapshot and lifetime aggregate. The views render detached snapshots.

```mermaid
flowchart TD
    subgraph Browser["Browser application"]
        HTML["index.html"] --> Entry["main.js"]
        Entry --> Controller["Game controller"]
        Entry --> UI["Renderer and theme manager"]
        Entry --> DataViews["Statistics, history and export"]
        Entry --> Storage["Storage manager"]
        Controller --> Engine["Game engine"]
        Controller --> AI["AI engine"]
        Controller --> Effects["Timer, audio and dialogue"]
        Controller --> UI
        Storage --> Models["Match history and statistics calculations"]
        Models --> Storage
        Storage --> DataViews
        Storage <--> Local["LocalStorage"]
    end
```

The diagram shows runtime collaboration and data flow. The arrows below instead identify direct imports.

## Module dependencies

Each arrow goes from an importing module to a dependency. This view groups imports to keep the diagram readable. Shared configuration imports and some entry-point imports are covered by the module table. The controller receives the engine and effects by injection.

```mermaid
flowchart LR
    Entry["main.js"] --> Controller["gameController.js"]
    Entry --> Game["gameEngine.js"]
    Entry --> Services["timerManager.js, audioManager.js, botDialogue.js"]
    Entry --> Storage["storageManager.js"]
    Entry --> Export["exportManager.js"]
    Entry --> UI["renderer.js, themeManager.js, historyView.js, statisticsView.js"]
    Controller --> AI["aiEngine.js"]
    Controller --> History["matchHistory.js"]
    Game --> Rules["boardRules.js"]
    AI --> Rules
    History --> Rules
    Storage --> History
    Storage --> Stats["statisticsEngine.js"]
    Stats --> History
    Export --> History
    Export --> Storage
    UI -->|"statistics and history views"| Format["analyticsElements.js"]
    UI -->|"statistics view"| Stats
    UI -->|"statistics and history views"| History
```

| Module                                                    | Responsibility and state                                                                                                                                                              |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [main.js](../src/main.js)                                 | Composition root for controller, model, views and services. Binds DOM and storage events, restores settings and syncs views and scores.                                               |
| [config.js](../src/config.js)                             | Shared constants for board shape, timing, modes, difficulties, themes and defaults.                                                                                                   |
| [gameController.js](../src/controllers/gameController.js) | Owns mode, speed setting, in-round timing and difficulty tracking, and pending computer work. Coordinates injected effects and delegates model changes.                               |
| [gameEngine.js](../src/core/gameEngine.js)                | Authoritative round and scoreboard state. Validates moves, finishes rounds and returns detached snapshots. DOM-independent.                                                           |
| [boardRules.js](../src/core/boardRules.js)                | Pure line matching, winning-cell union and opponent lookup.                                                                                                                           |
| [aiEngine.js](../src/core/aiEngine.js)                    | DOM-independent search and legal move selection. Search copies its input. The difficulty selector accepts injected randomness and the search optionally updates measurement counters. |
| [matchHistory.js](../src/core/matchHistory.js)            | Builds, classifies, validates, filters and orders records. The ID helper uses platform crypto when available and a time/random fallback.                                              |
| [statisticsEngine.js](../src/core/statisticsEngine.js)    | Folds completed matches into aggregates, validates archived counters and calculates lifetime and recent metrics. Pass an explicit date for deterministic daily activity.              |
| [timerManager.js](../src/services/timerManager.js)        | Owns one interval and rejects stale callbacks. Accepts an injectable clock.                                                                                                           |
| [audioManager.js](../src/services/audioManager.js)        | Lazily activates a shared Web Audio context after interaction, synthesizes cues and cleans up audio nodes.                                                                            |
| [botDialogue.js](../src/services/botDialogue.js)          | Selects contextual messages and updates computer panel text and visibility.                                                                                                           |
| [storageManager.js](../src/services/storageManager.js)    | Owns LocalStorage access, snapshot versioning, archive retention, in-memory recovery and reset generations.                                                                           |
| [exportManager.js](../src/services/exportManager.js)      | Serializes JSON or escaped CSV and downloads a Blob through a short-lived object URL.                                                                                                 |
| [renderer.js](../src/ui/renderer.js)                      | Binds game input and renders board, scoreboard, status, hints, countdown and animation classes.                                                                                       |
| [themeManager.js](../src/ui/themeManager.js)              | Applies the body theme class and reports picker changes.                                                                                                                              |
| [statisticsView.js](../src/ui/statisticsView.js)          | Renders mode-specific lifetime figures, recent charts, difficulty and pace breakdowns.                                                                                                |
| [historyView.js](../src/ui/historyView.js)                | Renders filtered, newest-first pages and read-only final boards. Owns view filter and page state.                                                                                     |
| [analyticsElements.js](../src/ui/analyticsElements.js)    | Supplies shared DOM element creation, localized dates and numeric formatting.                                                                                                         |

## Gameplay sequence

A human action first reaches the controller. The engine accepts or rejects the move. For a continuing round, the renderer shows the next state and the controller schedules a computer move only for eligible turns. A completion calls persistence before the final game render so restored scores and analytics reflect the accepted result. The same completion path handles a win, draw or timeout.

```mermaid
sequenceDiagram
    actor Human
    participant C as Game controller
    participant G as Game engine
    participant R as Renderer
    participant A as AI engine
    participant M as Application entry
    participant S as Storage manager

    Human->>C: Request board move
    C->>G: play(index), after checking whose turn it is
    G-->>C: Accepted state or rejection
    opt Accepted and still in progress
        C->>R: Render state and restart human countdown as applicable
        opt Computer turn
            C->>C: Schedule 500 ms callback and recheck identity and turn
            C->>A: Select legal move using current difficulty
            A-->>C: Cell index
            C->>G: play(index)
            G-->>C: Updated authoritative state
        end
    end
    alt Terminal state accepted
        C->>M: Send completed match
        M->>S: Validate and record in current progress generation
        S-->>M: Accepted result and new progress
        M->>G: Reconcile combined scores
        M->>M: Refresh statistics and history
        C->>R: Render outcome and scoreboard
    else Continuing after computer move
        C->>R: Render board and start human countdown
    end
```

Each speed-mode human turn starts at five seconds. The computer wait has a separate 500 ms timeout, with identity checks in that callback and in the countdown service. Restart, mode/speed changes and round completion cancel obsolete work. A restored speed setting waits for an opening move or explicit restart. Web Audio and dialogue react to controller events. CSS drives visual animations. See [the game-engine contract](game-engine.md) and [the persistence sequence](persistence.md) for reset and cross-tab behavior.

Add state transitions to the engine, runtime coordination to the controller and markup updates to the relevant UI module. Test through detached model snapshots and injected clock or random sources where possible.
