"""Run browser suites and retain structured results and failure diagnostics."""
import argparse
import json
import os
import sys
import time
import unittest
from pathlib import Path


ENGINES = ("chromium", "firefox", "webkit")


def engine():
    name = os.environ.get("BROWSER", "chromium")
    if name not in ENGINES:
        raise ValueError(f"BROWSER must be one of {', '.join(ENGINES)}; got {name!r}")
    return name


def launch_browser(playwright):
    name = engine()
    options = {}
    if name == "chromium":
        executable = os.environ.get("CHROMIUM_PATH")
        if executable:
            options["executable_path"] = executable
        elif os.environ.get("PLAYWRIGHT_MANAGED") != "1" and Path("/usr/bin/chromium").is_file():
            options["executable_path"] = "/usr/bin/chromium"
    return getattr(playwright, name).launch(**options)


def report_directory(suite):
    return Path(os.environ.get("QA_REPORTS", "reports")) / f"{suite}-{engine()}"


class BrowserResult(unittest.TextTestResult):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.passed = []

    def addSuccess(self, test):
        super().addSuccess(test)
        self.passed.append(test.id())


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("engine", nargs="?", choices=ENGINES)
    parser.add_argument("--suite", choices=("browser", "a11y"), default="browser")
    args = parser.parse_args()
    if args.engine:
        os.environ["BROWSER"] = args.engine
    directory = report_directory(args.suite)
    directory.mkdir(parents=True, exist_ok=True)
    os.environ["QA_BROWSER_ARTIFACTS"] = str(directory)
    loader = unittest.TestLoader()
    path = Path(__file__).parent
    suite = (loader.discover(str(path)) if args.suite == "browser"
             else loader.loadTestsFromName("browser_a11y"))
    planned = suite.countTestCases()
    start = time.monotonic()
    result = unittest.TextTestRunner(verbosity=2, resultclass=BrowserResult).run(suite)
    failures = [{"test": test.id(), "details": detail} for test, detail in result.failures]
    errors = [{"test": test.id(), "details": detail} for test, detail in result.errors]
    failed_scenarios = {entry["test"].split(" (", 1)[0] for entry in failures + errors
                        if not entry["test"].startswith(("setUpClass", "tearDownClass"))}
    blocked = planned - result.testsRun
    summary = {
        "engine": engine(), "suite": args.suite, "planned": planned, "executed": result.testsRun,
        "passed": len(result.passed), "failed": len(failed_scenarios), "skipped": len(result.skipped),
        "blocked": blocked, "seconds": round(time.monotonic() - start, 2),
        "passedScenarios": result.passed, "failures": failures, "errors": errors,
        "skips": [{"test": test.id(), "reason": reason} for test, reason in result.skipped],
    }
    (directory / "summary.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(f"{summary['engine']} {args.suite}: {summary['passed']} passed, "
          f"{summary['failed']} failed, {summary['skipped']} skipped, {blocked} blocked")
    return 0 if planned and result.wasSuccessful() and len(result.passed) == planned else 1


if __name__ == "__main__":
    # Discovery imports test_game, which shares this module's configuration.
    sys.exit(run())
