# Quality checks

Development runs in the TicTacToe Codex Cloud workspace. GitHub Actions uses Ubuntu 24.04, Node 24.22.3 from `.nvmrc`, and Python 3.12. The browser runs the checked-out static files through native ES modules. Node and Python tooling are development dependencies.

## Setup and commands

From the repository root in Cloud, use the preinstalled Node and Python when they match the project versions. Install dependencies using the npm lockfile and the Python requirements file.

```sh
npm ci
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements-dev.txt
```

For Playwright-managed executables, install the engines permitted by your Cloud configuration. GitHub-hosted runners also install the operating-system libraries through `--with-deps`.

```sh
python3 -m playwright install chromium firefox webkit
```

| Command                         | What it checks                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `npm test`                      | Node unit and invariant suites                                                                         |
| `npm run test:coverage`         | Core code coverage and floors                                                                          |
| `npm run test:browser`          | Browser regression on Chromium by default, or the engine in `BROWSER`                                  |
| `npm run test:browser:chromium` | Chromium regression                                                                                    |
| `npm run test:browser:firefox`  | Firefox regression                                                                                     |
| `npm run test:browser:webkit`   | WebKit regression                                                                                      |
| `npm run test:a11y`             | axe-core scans on the engine in `BROWSER`, with Chromium as the default                                |
| `npm run lint`                  | JavaScript lint with zero warnings                                                                     |
| `npm run format`                | Write project formatting                                                                               |
| `npm run format:check`          | Check formatting without writing files                                                                 |
| `npm run check:site`            | Node syntax, static entry and resources, dependency and byte budgets                                   |
| `npm run benchmark`             | Historical Minimax benchmark and deterministic search counts                                           |
| `npm run benchmark:browser`     | Chromium startup, UI, and storage measurements                                                         |
| `npm run test:smoke`            | Public Pages read-only smoke test in a fresh browser context                                           |
| `npm run check`                 | Local lint, format, core coverage, static, AI, browser and accessibility checks on the selected engine |

Chromium prefers `CHROMIUM_PATH` when set, then `/usr/bin/chromium` if present. Set `PLAYWRIGHT_MANAGED=1` to prefer the installed Playwright browser in place of system Chromium, and unset any executable override. Firefox and WebKit always use the matching Playwright binaries. `QA_FULL=1` expands analytics layout and axe viewport combinations. The browser CLI writes counts by scenario. Each repeated viewport or axe state is a subtest or scan within its enclosing scenario.

## Versions and report locations

| Tool                | Pinned version   | License    |
| ------------------- | ---------------- | ---------- |
| ESLint / @eslint/js | 10.17.0 / 10.0.1 | MIT        |
| globals             | 17.15.0          | MIT        |
| Prettier            | 3.10.2           | MIT        |
| c8                  | 12.0.0           | ISC        |
| axe-core            | 4.14.1           | MPL-2.0    |
| Playwright          | 1.62.0           | Apache-2.0 |
| greenlet            | 3.5.5            | MIT        |
| pyee                | 13.0.1           | MIT        |
| typing-extensions   | 4.16.0           | PSF-2.0    |

The scoped npm overrides keep c8's `test-exclude` on patched glob and minimatch releases. When upgrading c8, review whether its upstream dependency graph has picked up the fixes. `npm audit --include=dev`, `npm audit --omit=dev` and `pip-audit --no-deps -r requirements-dev.txt` are available for dependency review. Use a separate audit environment for pip-audit. The pinned archive locally supplies axe, so audit pages make no CDN requests.

Local results are under `reports/`. In CI, open the workflow's run summary for counts and downloadable artifacts. Browser and axe failures can include a screenshot, Playwright trace and JSON diagnostics. Test cases use deterministic QA data and temporary storage. Successful browser cases store their result summaries rather than traces.

- `reports/coverage/`: console-equivalent JSON summary, HTML, and LCOV. CI also uploads Node's JUnit report.
- `reports/browser-<engine>/`: regression case counts and failure diagnostics.
- `reports/a11y-<engine>/`: axe results by theme, state, viewport, and engine.
- `reports/site-budgets.json` and `reports/performance/browser.json`: deterministic budgets and advisory timings.
- `reports/smoke/`: production smoke result and attempt failures.

A browser setup error is listed separately from executed scenario failures. Check the browser installation step and `PLAYWRIGHT_MANAGED` first. For test failures, read the engine-specific report and trace. Open a downloaded trace through `python3 -m playwright show-trace path/to/trace.zip`. Review the matching audit JSON for axe failures, including the exact target and failure summary. A coverage failure identifies the deficient metric and the HTML report shows the uncovered paths.

## Coverage and performance budgets

c8 loads all files in the Node core scope, including the controller, core logic, export, storage, timer, and shared configuration. The eight browser integration modules outside that scope are the app entry point, five DOM UI modules, Web Audio, and bot dialogue. Browser scenarios cover their observable behavior. The reported Node percentages apply only to the ten core modules. CI floors are 95% lines, 95% statements, 90% branches, and 95% functions across that scope.

At Phase 5 commit `f8a9da2`, the untouched baseline passed 79 Node and 52 system Chromium scenarios. The c8 baseline was 94.99% lines and statements, 93.77% branches, and 94.93% functions. The largest gaps were download DOM integration, rejected controller completions, idle restored speed mode, and rarely triggered storage conflicts. The baseline contained 120,674 raw bytes of HTML, CSS and production JavaScript, with 20 default-theme resource URLs including the document. A five-sample fresh-context startup spot check measured 21.7 ms median through DOMContentLoaded and 64 ms median FCP, with FCP between 56 and 68 ms.

The default source budget counts `index.html`, `style.css`, and every `src/**/*.js` byte, with a 145,000-byte limit. The separate local WOFF2 budget is 24,000 bytes. Source bytes and UTF-8 storage bytes are different from HTTP transfer size or browser quota accounting. The nested-path browser smoke check validates the actual local request set, enforces a 22-URL startup maximum, loads both display fonts, and checks failed resources and runtime errors. The fixed retention cap is 500 detailed rounds. The representative serialized fixture budget is 180,000 bytes. Review intentional budget changes in the pull request.

The browser benchmark takes one warmup and seven fresh-context measurements for empty storage, 10 matches, 100 matches, and 500 retained matches with archived outcomes. It reports median and range. Shared-runner timings are advisory. AI search call, terminal and pruning counts are deterministic gates. The [AI benchmark guide](ai-engine.md#search-benchmark) preserves historical search measurements and the deterministic method.

## Browser and accessibility scope

The Linux Playwright matrix runs Chromium, Firefox and WebKit. This covers those pinned builds on GitHub-hosted Linux. Actual Safari on macOS/iOS, specific Chrome/Edge release channels, real mobile hardware, and OS assistive technology require additional platform testing. Firefox keeps touch emulation and representative viewports. Playwright's mobile viewport flag is available in Chromium and WebKit.

The PR axe audit covers all four themes at 390×844 and 1440×900 in the Play, Statistics, and History views, with reset dialogs and storage warning states. It selects applicable WCAG 2.2 A/AA rule tags and heading, landmark and region checks. The scope includes turn, thinking, hint, victory, draw, timeout, and empty and populated analytics. Review axe's `incomplete` findings, especially estimated contrast over translucent or composited backgrounds. Use browser inspection and a contrast calculator with the composited foreground/background colors when those values can be determined. Automated checks leave spoken announcements, complete usability, and WCAG conformance to manual assessment.

### Manual keyboard and screen-reader checklist

1. Start with a fresh context. Tab through navigation, mode, board, hint, restart and settings. Verify the visible focus ring. Use all four arrows, Enter and Space to play a local round. Confirm unavailable cells cannot be played.
2. In single-player mode listen for the human turn, computer thinking, hint coordinates, win/loss and score changes. Play a draw and a five-second timeout. The app's visible and accessible announcements should stay in sync and should avoid repeated speech for visual countdown updates.
3. Switch to Statistics and Match History. Verify heading focus, chart text alternatives, filter labels, result count updates and the final board's rows and winning cells. Open the board disclosure from the keyboard.
4. Open each reset confirmation. Confirm dialog name and description, initial focus on Cancel, modal focus behavior, Escape cancellation and return to the trigger. Use isolated data before testing confirmation.
5. Repeat key exercises with reduced motion, 200% browser zoom and larger default text. Check horizontal reflow, readability and reachability. Enable system forced colors where supported, checking board marks, focus, winning cells, hints and dialogs.
6. Test spoken output with a supported screen-reader and browser pairing, such as NVDA with Firefox on Windows or VoiceOver with Safari on Apple hardware. Record versions, the spoken text, and any missing, repeated or out-of-order announcements. Accessibility tree and live-region assertions are observable proxies for this separate manual exercise.

## LocalStorage concurrency

Mutations rebase on the latest readable snapshot, and a persisted progress generation rejects stale completions after reset even when a tab missed a storage event. The controlled interleaving test also reproduces a simultaneous read/write race and verifies the existing conflict warning. LocalStorage has no atomic compare-and-swap across tabs. Truly simultaneous match or preference writes can still overwrite another tab's update. Repeated reads and reset-generation checks cannot make those operations transactional.

## CI and Pages

`CI` runs for pull requests to main, pushes to main and manual dispatch. Its `Quality gate` only succeeds after lint and format, unit, coverage, the three-engine browser and axe matrices, and static and AI budget jobs succeed. Superseded PR runs cancel. `Extended quality` runs weekly and on demand with the full analytics viewport and extended axe state combinations, with advisory Chromium performance measurements. These workflows run on GitHub-hosted Linux with read-only repository permissions and pinned official Actions. Generated reports expire after seven days.

GitHub Pages publishes from the root of protected `main`. It follows main updates independently of post-merge CI. The [production operations guide](production-operations.md) records the active ruleset, asset manifest and manual revision-aware Pages smoke procedure. The [release process](release-process.md) covers owner approval and publication.

## Verification evidence

The Phase 6 baseline is `68a445850679f239bf2a354f215efe7c5a8956c6`. Its [hosted CI](https://github.com/kartheek06hue/TicTacToe/actions/runs/49073363060) completed all 11 jobs successfully. The [Pages deployment](https://github.com/kartheek06hue/TicTacToe/actions/runs/49073362313) and [revision-aware smoke test](https://github.com/kartheek06hue/TicTacToe/actions/runs/49073517968) completed for that same commit.

| Measurement                        |             Phase 7 Cloud result | Scope or limit                                                |
| ---------------------------------- | -------------------------------: | ------------------------------------------------------------- |
| Node tests                         |                        86 passed | Node 24.22.3                                                  |
| Chromium browser regression        |                        55 passed | Chromium 156.0.8078.79                                        |
| Chromium axe scenarios             | 3 passed, 64 scans, 0 violations | Automated scope, with [incomplete findings](accessibility.md) |
| Core lines and statements          |                           99.37% | 95% floor for each metric                                     |
| Core branches                      |                           97.14% | 90% floor                                                     |
| Core functions                     |                           96.20% | 95% floor                                                     |
| Raw production source              |                    132,922 bytes | 145,000-byte limit                                            |
| Local WOFF2 binaries               |                     19,040 bytes | 24,000-byte limit                                             |
| Default startup resource URLs      |                               20 | 22-URL limit                                                  |
| Representative 500 retained rounds |              145,575 UTF-8 bytes | 180,000-byte limit                                            |
| Documentation screenshots          |                    987,998 bytes | Repository documentation size, outside game startup requests  |

The suite defines 144 distinct scenarios. Across all engines, the hosted CI job layout runs 86 Node scenarios plus 55 browser and three axe scenarios in each engine, for 260 scenario executions. The separate coverage job re-runs the same 86 Node scenarios, for 346 executions in total. Axe repeats state and viewport combinations within a scenario. The standard matrix performs 192 scans across the three engines.

The local Chromium performance measurement used seven fresh contexts per dataset after one warmup, over the nested path. The empty baseline took a median of 326 ms through DOMContentLoaded and 536 ms to first contentful paint in this Cloud run. Treat shared-host timings as advisory. The storage fixture includes archived counters in the 500-retained case and preserves the 500-record cap. Measured repository bytes exclude HTTP compression and transfer overhead.

## Historical performance and test continuity

### Phase 4 test mapping

All 38 existing unit and lifecycle scenarios and all 16 original Chromium scenarios remain in the suite. The browser assertions below follow the updated interface.

| Original coverage                         | Phase 4 assertion                                                                                                                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Results in `#announce` and score elements | Assert the visible result, using human and computer labels in single player. The added suite checks the score announcement, outcome styling, and winning-cell names.                                   |
| `popIn` and `hintPulse` on the card       | Assert the same named animations on the mark or hint pseudo-element. Added checks cover retained move animation identity on theme changes and reduced motion.                                          |
| Existing theme font families              | Check the heading's computed family. Added checks verify local font loads and successful play with the font requests blocked.                                                                          |
| Desktop and mobile control positions      | Scroll to each control and verify it fits in the viewport. The added suite checks square boards, equal cells, unclipped text, target sizes and horizontal overflow across eight sizes and four themes. |
| Blank announcement in an active round     | Check the current turn text. The added suite checks game status, thinking, timer progress and urgency, keyboard play and focus, legal-move prevention, hint announcements, and touch controls.         |

| Coverage on `main`                                                                                                                                     | Phase 3 coverage                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 15 AI tests covering tactics, terminal positions, board protection, the exhaustive oracle, and Expert                                                  | All 15 retained, with exact tie-breaking and production Expert selection. Added random empty-cell sampling and terminal selection tests.                                                                      |
| 14 browser scenarios covering cancellation, stale rounds, timeout, multiple wins, all difficulties, hints, draws, scoring, themes, audio, and dialogue | All 14 retained. Observable marks, scores, announcements, timer handles, and oscillator contexts replace classic script globals. Two new scenarios cover nested-path layout and timer and listener lifecycle. |
| No standalone engine or controller tests                                                                                                               | 18 engine tests and three controller and timer lifecycle tests.                                                                                                                                               |

### Phase 5 performance and browser coverage

Cloud benchmarks used Chromium 156 at 1440×900 on the nested HTTP path. These are medians from seven fresh browser contexts per dataset. Initialization is navigation through DOMContentLoaded. The move and Statistics times include synchronous event handling and any synchronous layout it triggers. Snapshot writes include JSON serialization and the LocalStorage call.

| Dataset             | Initialization | Ordinary move | Completing move | Snapshot write | Statistics view | Statistics calculation | UTF-8 snapshot after completion |
| ------------------- | -------------: | ------------: | --------------: | -------------: | --------------: | ---------------------: | ------------------------------: |
| Phase 4, empty      |       401.0 ms |       1.68 ms |          1.2 ms |              — |               — |                      — |                               — |
| Phase 5, empty      |       332.6 ms |       0.56 ms |          8.5 ms |         0.3 ms |         42.8 ms |               0.046 ms |                         1,086 B |
| Phase 5, 10 rounds  |       267.2 ms |       0.87 ms |          3.8 ms |         0.2 ms |         28.3 ms |               0.064 ms |                         3,971 B |
| Phase 5, 100 rounds |       253.7 ms |       0.50 ms |          3.0 ms |         0.5 ms |         32.2 ms |               0.044 ms |                        29,986 B |
| Phase 5, 500 rounds |       255.7 ms |       0.58 ms |          6.4 ms |         1.9 ms |         48.2 ms |               0.028 ms |                       146,109 B |

Raw HTML, CSS and production JavaScript grew from 9,137, 20,709 and 24,479 bytes to 15,554, 30,966 and 74,397 bytes. The default theme requests 20 local resources including HTML and CSS, up from 13. The 500-record case also advances the archived aggregate on completion. The measured footprint is a UTF-8 serialization size and browser quota accounting can differ. Timings vary with browser and Cloud load.

Chromium passed 52 scenarios and Node passed 79, including the cross-tab clear-all and live-hint regressions. The Phase 5 visual verification exercised eight requested viewports across four themes, real 200% Chromium zoom, keyboard and dialog interaction, touch, a browser restart, and the nested deployment path. Axe-core reported zero violations across 12 dashboard, history and dialog scans. Glassmorphism contrast required a manual calculation for translucent surfaces. The verification used Chromium. Screen-reader and other browser engine checks remain pending.
