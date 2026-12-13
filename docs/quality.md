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

The browser benchmark takes one warmup and seven fresh-context measurements for empty storage, 10 matches, 100 matches, and 500 retained matches with archived outcomes. It reports median and range. Shared-runner timings are advisory. AI search call, terminal and pruning counts are deterministic gates. The archived baseline benchmark measurements remain in the README.

## Browser and accessibility scope

The Linux Playwright matrix runs Chromium, Firefox and WebKit. This covers those pinned builds on GitHub-hosted Linux. Actual Safari on macOS/iOS, specific Chrome/Edge release channels, real mobile hardware, and OS assistive technology require additional platform testing. Firefox keeps touch emulation and representative viewports. Playwright's mobile viewport flag is available in Chromium and WebKit.

The PR axe audit covers all four themes and both 390×844 and 1440×900 in the Play, Statistics, and History views, with reset dialogs and storage warning states. It selects applicable WCAG 2.2 A/AA rule tags and heading, landmark and region checks. The scope includes turn, thinking, hint, victory, draw, timeout, and empty and populated analytics. Review axe's `incomplete` findings, especially estimated contrast over translucent or composited backgrounds. Use browser inspection and a contrast calculator with the composited foreground/background colors when those values can be determined. Automated checks leave spoken announcements, complete usability, and WCAG conformance to manual assessment.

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

GitHub Pages publishes from the root of `main`. The PR workflow verifies nested-path serving and browser behavior before merge. Branch-based publishing follows updates to main independently of the post-push CI run. The project has no build or setup step for production. The Pages smoke workflow runs manually from published main and checks a fresh browser context, legal moves, restart, mode and views, fonts and resource errors. It retries during propagation and compares hashes of the delivered HTML, CSS, modules and fonts with the selected main revision. Two commits with identical production bytes can produce the same smoke result. `npm run test:smoke -- --revision "$(git rev-parse HEAD)"` performs the equivalent check from a Cloud checkout with access to the public Pages URL. A future custom Pages artifact could include only the static entry, style, modules, fonts and license notices. The current branch deployment can also serve visible files tracked at the root.

After the first successful hosted CI run, open GitHub **Settings → Rules → Rulesets** or **Settings → Branches** and configure a rule targeting `main`:

- Require pull requests with zero required approvals for the single-maintainer workflow.
- Require the observed **Quality gate** check from GitHub Actions, and require the branch to be up to date before merging.
- Require all review conversations to be resolved.
- Block force pushes and deletion of main.
- Keep squash merging available and leave auto-merge disabled.

This recommendation needs separately authorized repository administration. The PR contains workflow files only. Deployment migration is outside the current branch-based Pages setup.
