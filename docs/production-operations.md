# Production operations

The live site uses [GitHub Pages](https://kartheek06hue.github.io/TicTacToe/) with legacy branch publishing from the root of `main`, HTTPS enforced. The root is a static site. The [default-branch ruleset](https://github.com/kartheek06hue/TicTacToe/rules/29399258) requires a PR with squash merging only, linear history, resolved review conversations, up-to-date checks and the GitHub Actions **Quality gate**. It blocks deletions and force pushes, lists no bypass actors, and requires zero human approvals at the GitHub ruleset level. Owner approval is part of the project release procedure. Auto-merge is disabled.

## Publishing scope

| Approach                             | Benefits                                                                                                                                             | Costs and limitations                                                                                                                                      |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Retain branch-based Pages            | Already operational. The protected branch provides pre-merge checks. Files deploy as written and there is no application build.                      | Pages and post-merge CI run independently. The branch root can publish visible, tracked nonproduction material. Smoke runs on manual dispatch.             |
| Pages from a GitHub Actions artifact | Packages only approved static files, ties publishing to checks on the exact main revision and supports automated smoke in the same deployment chain. | Requires a Pages source setting change, deployment permissions and environment controls, a packaging job, concurrency design and additional failure modes. |

Retain branch-based publishing for the initial release. The current quality gate and revision checks cover this change, and a deployment migration would add operational work without improving the documentation release itself. Treat files such as `package.json`, lock and configuration files, test or tooling sources and documentation pages as potentially public when tracked under the branch source. Jekyll normally excludes dotfiles and underscore-prefixed static directories and processes Markdown into site output as applicable. The screenshot folder `docs/_screenshots/` uses this exclusion convention. GitHub repository readers can still view the images. The game requests none of the documentation files. Verify actual public paths after merge if exposure or exclusion matters.

## Production asset manifest

Preserve all paths under the `/TicTacToe/` prefix. The production entry uses a data URL for its favicon. There are no runtime third-party requests or required package directories.

| Paths                                                                                  | Purpose                                                         |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `index.html`, `style.css`                                                              | Browser entry and all styles.                                   |
| `src/main.js`, `src/config.js`, `src/controllers/gameController.js`                    | Native module entry, configuration and controller.              |
| `src/core/{aiEngine,boardRules,gameEngine,matchHistory,statisticsEngine}.js`           | Rules, search, records and aggregation.                         |
| `src/services/{audioManager,botDialogue,exportManager,storageManager,timerManager}.js` | Browser services and export.                                    |
| `src/ui/{analyticsElements,historyView,renderer,statisticsView,themeManager}.js`       | Browser rendering.                                              |
| `assets/orbitron-latin-700.woff2`, `assets/press-start-2p-latin-400.woff2`             | Local font binaries for Cyberpunk Neon and Retro Arcade.        |
| `assets/orbitron-OFL.txt`, `assets/press-start-2p-OFL.txt`                             | Font redistribution notices. Included alongside the font files. |
| `LICENSE`                                                                              | MIT License for the application.                                |

The nested-path browser regression and the smoke test check required assets and theme fonts against actual browser requests. The default application starts with 20 URLs for the entry, CSS and 18 JavaScript modules. Font requests are theme-dependent. The license texts are included for distribution and are outside startup requests. An artifact packager would copy this manifest verbatim and inspect the archive listing. Omit docs and screenshots, package dependencies and lockfiles, tests and fixtures, coverage, reports, environment files and secrets.

## Verify a deployment

1. Record the approved merged main SHA. For v1.0.0, use the squash commit from the release-preparation PR and collect fresh evidence for that revision. Check `CI` for that exact SHA and require all 11 jobs, including **Quality gate**. Check `pages-build-deployment` and the completed Pages build's `commit` and `status`.
2. Confirm `main` still points to the expected revision. Dispatch `gh workflow run deployment-smoke.yml --ref main`. Inspect the resulting run's `headSha` and conclusion. The workflow is main-only and passes the full run SHA to the smoke script.
3. Check the `Verify public Pages release` job and smoke report. It creates a fresh browser context on each propagation retry, verifies a legal local round, restart, mode changes, Statistics and Match history, checks both local display fonts, requires all resources and records browser errors. It compares the HTML, CSS, JavaScript and font SHA-256 hashes to the checked revision and rejects unexpected resource URLs.
4. Keep all three links with the release record. If publishes race, compare each run's head and the Pages build commit with the intended target. Repeat after the latest intended revision finishes deploying. Byte-identical commits can pass the same asset comparison, so Pages metadata establishes commit identity alongside the byte verification.

```sh
gh api repos/kartheek06hue/TicTacToe/pages/builds/latest --jq '{commit,status}'
gh run list --branch main --commit "$release_sha"
npm run test:smoke -- --revision "$release_sha"
```

The local command must run from the repository with the commit available, Python Playwright installed, a supported browser and network access to Pages. For a failed attempt, inspect the resource URL and file path, status or hash mismatch, expected revision and elapsed propagation time. A successful HTTP response alone does not identify the deployed version.

## Future CI-gated deployment proposal

If the owner later opts into the Actions Pages source, run packaging only on protected-main pushes after all exact-revision CI jobs succeed. Keep the package job read-only, copy the static allowlist and use official Pages artifact Actions pinned to verified full SHAs. Give `pages: write` and `id-token: write` only to the deploy job on the `github-pages` environment, with a main-only deployment branch restriction.

Keep artifact and checked SHA in one trusted run. Run smoke after deploy on the same revision against the environment URL, with propagation retries and a final comparison to current deployment metadata. Serialize deploys with a production concurrency group, avoid cancelling an in-flight deployment, discard superseded candidates before deployment, and mark a smoke run superseded if a newer verified commit has already deployed. Keep the manual main-only smoke fallback. Keep fork and PR workflows away from deploy permissions and uploaded production artifacts. Avoid a privileged `workflow_run` consumer for PR-controlled artifacts or code. There is no custom deploy workflow in this proposal.

## Recovery

| Failure                           | Response                                                                                                                                                                                |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pre-merge CI                      | Review the failing job and its artifacts. Fix on the PR branch and require a fresh Quality gate on the updated head.                                                                    |
| Post-merge CI                     | Pause publication, identify the failing job and confirm what Pages served. Prepare a corrective PR or revert.                                                                           |
| Pages build or missing assets     | Check the build and deploy jobs, exact SHA, expected manifest and relative paths. Retry for the intended main commit where supported. If the source is defective, ship a corrective PR. |
| Wrong revision or smoke failure   | Check for superseded deploys, retry after propagation, then compare hashes and missing requests or runtime errors. Keep publication paused until the correct commit passes.             |
| Browser or persistence regression | Reproduce in the affected engine with isolated data. Prefer a focused fix, or revert if the saved-data contract remains compatible.                                                     |
| Documentation error               | Correct it in a small PR and follow the same gate. Check the published path if the error affects operations.                                                                            |

For rollback, create a feature branch from latest main and use `git revert` on the bad squash commit. Open a PR, run the Quality gate, obtain owner approval and squash merge. Confirm post-merge CI, Pages commit and production smoke on the revert SHA. Preserve main's history and restrictions.

If a newer release has migrated stored data, a source revert cannot undo browser-side writes. Inspect new-version protection, fields changed or removed, and compatibility with the older code. Prefer a forward fix that retains valid data when older code cannot safely read it. Export available data for diagnosis before destructive recovery. Production tooling cannot restore data that was never recorded or has already been cleared.
