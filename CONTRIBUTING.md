# Contributing

Use Node.js 24.22.3 from [`.nvmrc`](.nvmrc) and Python 3.12 to match GitHub Actions. Codex Cloud or a local development environment with those tools can run the same checks.

## Setup

```sh
git fetch origin main
git switch -c feature/short-description origin/main
npm ci
python3 -m venv ../TicTacToe-qa-venv
. ../TicTacToe-qa-venv/bin/activate
python3 -m pip install -r requirements-dev.txt
python3 -m playwright install chromium firefox webkit
```

Keep the virtual environment outside the checkout so ESLint scans project files without picking up Playwright's bundled JavaScript.

On supported Linux systems, install missing browser libraries with `python3 -m playwright install --with-deps chromium firefox webkit` if your environment grants system package access. The runner can use system Chromium, with `CHROMIUM_PATH` available to select its executable. Set `PLAYWRIGHT_MANAGED=1` for the installed Playwright build and unset any executable override. Firefox and WebKit use Playwright-managed builds.

Serve the repository from its root with `python3 -m http.server 3000 --bind 127.0.0.1` and open `http://localhost:3000/`. To exercise the Pages project path, serve the parent directory and open `http://localhost:3000/TicTacToe/` with the checkout named `TicTacToe`. The browser tests use their own ephemeral server at that nested path.

## Checks

| Run                         | Purpose                                                                                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`              | Zero-warning JavaScript lint                                                                                                  |
| `npm run format:check`      | Check Prettier formatting. Use `npm run format` to write it.                                                                  |
| `npm test`                  | Node unit and invariant tests                                                                                                 |
| `npm run test:coverage`     | Core coverage and enforced floors                                                                                             |
| `npm run test:browser`      | Regression on Chromium by default. Use `npm run test:browser:firefox` or `npm run test:browser:webkit` for the other engines. |
| `npm run test:a11y`         | Axe checks on Chromium by default. Select an engine with `BROWSER=firefox` or `BROWSER=webkit`.                               |
| `npm run check:site`        | Static entry, resource sizes and dependency checks                                                                            |
| `npm run benchmark`         | Deterministic AI counters and advisory timings                                                                                |
| `npm run benchmark:browser` | Browser timing and fixture storage budget                                                                                     |
| `npm run check`             | Combined lint, format, coverage, static, benchmark, browser and axe checks for the selected engine                            |

For setup errors, check the browser install, executable override and matching Playwright version. For failed scenarios, read `reports/browser-<engine>/`, `reports/a11y-<engine>/` and `reports/coverage/`. Open a captured trace with `python3 -m playwright show-trace path/to/trace.zip`. On hosted CI, use the run summary and seven-day artifacts. See [Quality checks](docs/quality.md) for report locations and extended checks.

## Pull requests

1. Start from current `origin/main` on a dedicated feature branch. Keep changes focused and add regression coverage where behavior changes.
2. Run the relevant checks and open a draft pull request against `main`. Include the change, verification and screenshots when visual behavior changes.
3. Review all GitHub Actions jobs for the current PR head, including **Quality gate**, and resolve failures and review threads.
4. Complete independent review and obtain the owner's merge approval. Update the branch to the latest main when GitHub requires it.
5. Squash merge through protected `main`. For release or deployment work, follow the [release process](docs/release-process.md).

Use the [reporting policy](SECURITY.md) for suspected vulnerabilities.
