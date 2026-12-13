# Portfolio summary and repository presentation

Tic-Tac-Toe demonstrates a browser application built in HTML, CSS and JavaScript from game rules through deployment. The design separates authoritative game state, deterministic search, input coordination and rendering. Persistence pairs validated versioned snapshots with bounded detail and lifetime aggregation. The UI includes keyboard navigation, focus management, responsive themes and user-controlled local exports. Quality engineering includes unit and invariant tests, cross-browser integration, axe scanning, deterministic budgets and a protected release workflow. The deployment process correlates the main commit, Pages build and smoke-verified asset hashes.

See [architecture](architecture.md), [verification](quality.md), [screenshots](screenshots.md) and [release operations](production-operations.md).

## Résumé bullet drafts

- Built a static Tic-Tac-Toe game in 18 native JavaScript ES modules, separating game state, AI, browser services and UI with zero production package dependencies.
- Implemented depth-scored Minimax with alpha-beta pruning, reducing recursive calls from 549,946 to 20,866 on the empty board. Verified move selection across 4,520 reachable nonterminal positions.
- Designed versioned LocalStorage persistence with validation, reset-generation protection, 500 retained match records, lifetime analytics and local JSON/CSV exports.
- Built a quality suite of 144 distinct automated scenarios across Node, browser regression and accessibility auditing, with 99.37% core line coverage and a Chromium, Firefox and WebKit CI matrix.
- Defined a release and rollback process for protected-main GitHub Pages deployment, with revision-aware smoke verification of served asset hashes, gameplay and fonts.

## GitHub metadata

The repository description is **TicTacToe**, and the homepage is the live Pages site. [Live homepage](https://kartheek06hue.github.io/TicTacToe/)

All 14 topics are applied. They are `tic-tac-toe`, `javascript`, `html-css-javascript`, `minimax`, `alpha-beta-pruning`, `game-ai`, `web-game`, `responsive-design`, `accessibility`, `localstorage`, `playwright`, `github-actions`, `continuous-integration` and `github-pages`.

The owner can consider this expanded description for a future metadata update. “A Tic-Tac-Toe browser game with zero runtime package dependencies, optimal Expert Minimax in legal play, responsive themes, persistent analytics and cross-browser CI.” The Glassmorphism capture is an option for a social preview. [Glassmorphism capture](_screenshots/glass.webp)

## Application licensing

The owner approved MIT for the application material they can license. The bundled display fonts retain their respective SIL Open Font License 1.1 terms and notices. [Application license](../LICENSE) · [Orbitron notice](../assets/orbitron-OFL.txt) · [Press Start 2P notice](../assets/press-start-2p-OFL.txt)
