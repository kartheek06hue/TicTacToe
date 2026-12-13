"""Measure local browser operations against deterministic retained-history sizes."""
import json
from pathlib import Path
from statistics import median

from browser_data import KEY, seed_data
from test_game import GameBrowserCase

DATASETS = (0, 10, 100, 500)
SAMPLES = 7
STORAGE_BYTES_LIMIT = 180000


def sample(browser, url, size):
    with browser.new_context(viewport={"width": 1440, "height": 900}) as context:
        page = context.new_page()
        errors = []
        requests = set()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("requestfailed", lambda request: errors.append(f"{request.url}: {request.failure}"))
        page.on("response", lambda response: errors.append(f"{response.url}: HTTP {response.status}")
                if response.status >= 400 else None)
        page.on("request", lambda request: requests.add(request.url))
        page.goto(url)
        if size:
            seed_data(page, size, archived=100 if size == 500 else 0)
            requests.clear()
            page.reload()
        page.wait_for_function("performance.getEntriesByName('first-contentful-paint').length", timeout=10000)
        navigation = page.evaluate("""() => ({
            initializationMs: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
            firstContentfulPaintMs: performance.getEntriesByName('first-contentful-paint')[0].startTime
        })""")
        startup = requests.copy()
        metrics = page.evaluate("""async key => {
            const {calculateStatistics} = await import('./src/core/statisticsEngine.js');
            const measure = operation => {
                const start = performance.now();
                operation();
                return performance.now() - start;
            };
            const click = selector => document.querySelector(selector).click();
            const ordinaryMoveMs = measure(() => click('[id="0"]'));
            for (const move of [3, 1, 4]) document.getElementById(move).click();
            const completeRoundMs = measure(() => click('[id="2"]'));
            const saved = JSON.parse(localStorage.getItem(key));
            const {extendAggregate} = await import('./src/core/statisticsEngine.js');
            const aggregate = extendAggregate(saved.archivedStatistics, saved.recentMatches);
            const statisticsCalculationMs = measure(() => calculateStatistics(aggregate));
            const statisticsViewMs = measure(() => click('[data-view="statistics"]'));
            const historyViewMs = measure(() => click('[data-view="history"]'));
            saved.preferences.theme = 'theme-arcade';
            const serializeAndWriteMs = measure(() => localStorage.setItem(key, JSON.stringify(saved)));
            return {ordinaryMoveMs, completeRoundMs, statisticsCalculationMs, statisticsViewMs, historyViewMs,
                serializeAndWriteMs, storageBytes: new TextEncoder().encode(localStorage.getItem(key)).length,
                retainedMatches: saved.recentMatches.length};
        }""", KEY)
        assert not errors, errors
        assert len(startup) <= 22 and all(request.startswith(url) for request in requests), requests
        assert metrics["retainedMatches"] == min(size + 1, 500), metrics
        assert metrics["storageBytes"] <= STORAGE_BYTES_LIMIT, metrics
        return {**navigation, **metrics, "startupRequests": len(startup)}


def main():
    GameBrowserCase.setUpClass()
    try:
        data = {}
        for size in DATASETS:
            sample(GameBrowserCase.browser, GameBrowserCase.url, size)
            samples = [sample(GameBrowserCase.browser, GameBrowserCase.url, size) for _ in range(SAMPLES)]
            data[size] = {metric: {"median": round(median(values), 3),
                                   "min": round(min(values), 3), "max": round(max(values), 3)}
                          for metric in samples[0]
                          for values in [[sample_data[metric] for sample_data in samples]]}
        report = {"engine": GameBrowserCase.engine, "browserVersion": GameBrowserCase.browser.version,
                  "samplesPerDataset": SAMPLES, "storageBudgetBytes": STORAGE_BYTES_LIMIT, "datasets": data}
        path = Path("reports/performance")
        path.mkdir(parents=True, exist_ok=True)
        (path / "browser.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(report, indent=2))
    finally:
        GameBrowserCase.doClassCleanups()


if __name__ == "__main__":
    main()
