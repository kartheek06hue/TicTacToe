# Portfolio summary and repository presentation

Tic-Tac-Toe demonstrates a browser application built in HTML, CSS and JavaScript from game rules through deployment. The design separates authoritative game state, deterministic search, input coordination and rendering. Persistence pairs validated versioned snapshots with bounded detail and lifetime aggregation. The UI includes keyboard navigation, focus management, responsive themes and user-controlled local exports. Quality engineering includes unit and invariant tests, cross-browser integration, axe scanning, deterministic budgets and a protected release workflow. The deployment process correlates the main commit, Pages build and smoke-verified asset hashes.

See [architecture](architecture.md), [verification](quality.md), [screenshots](screenshots.md) and [release operations](production-operations.md).

## Résumé bullet drafts

- Built a static Tic-Tac-Toe game in 18 native JavaScript ES modules, separating game state, AI, browser services and UI with zero production package dependencies.
- Implemented depth-scored Minimax with alpha-beta pruning, reducing recursive calls from 549,946 to 20,866 on the empty board. Verified move selection across 4,520 reachable nonterminal positions.
- Designed versioned LocalStorage persistence with validation, reset-generation protection, 500 retained match records, lifetime analytics and local JSON/CSV exports.
- Built a quality suite of 144 distinct automated scenarios across Node, browser regression and accessibility auditing, with 99.37% core line coverage and a Chromium, Firefox and WebKit CI matrix.
- Defined a release and rollback process for protected-main GitHub Pages deployment, with revision-aware smoke verification of served asset hashes, gameplay and fonts.

## Proposed GitHub metadata

The repository currently has the description **TicTacToe**, the [live Pages homepage](https://kartheek06hue.github.io/TicTacToe/) and no topics. The following are proposals for owner review.

- **Description** — A dependency-free Tic-Tac-Toe browser game with unbeatable Expert Minimax in legal play, responsive themes, persistent analytics and cross-browser CI.
- **Homepage** — Keep the current Pages URL.
- **Topics** — `tic-tac-toe`, `javascript`, `html-css-javascript`, `minimax`, `alpha-beta-pruning`, `game-ai`, `web-game`, `responsive-design`, `accessibility`, `localstorage`, `playwright`, `github-actions`, `continuous-integration`, `github-pages`.
- **Social preview** — The [actual Glassmorphism capture](_screenshots/glass.webp) provides reusable material for an optional repository preview.

## Application licensing decision

GitHub reports no application license and the repository has no application-level LICENSE file. Public visibility does not grant a general license to reuse or redistribute the application. Both bundled display fonts retain their existing SIL OFL notices.

If the owner intends permissive reuse, **MIT** is a straightforward proposal for a small static app. **Apache-2.0** is another permissive option if an explicit patent grant and its notice terms matter. **GPL-3.0** fits an intent to retain source-sharing obligations for distributed derivatives. The owner can also keep current terms. Any application license requires an explicit owner decision and should describe its scope alongside separate font licenses.
