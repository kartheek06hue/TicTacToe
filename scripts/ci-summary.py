"""Append browser run counts to the GitHub Actions job summary."""
import json
import os
import sys
from pathlib import Path

directory = Path(sys.argv[1])
result = directory / "summary.json"
with Path(os.environ["GITHUB_STEP_SUMMARY"]).open("a", encoding="utf-8") as summary:
    if not result.is_file():
        summary.write("Browser result file is unavailable. Review job setup and execution logs.\n")
    else:
        report = json.loads(result.read_text(encoding="utf-8"))
        summary.write(f"### {report['engine']} {report['suite']}\n\n")
        summary.write("| Planned | Executed | Passed | Failed | Skipped | Blocked |\n")
        summary.write("| ---: | ---: | ---: | ---: | ---: | ---: |\n")
        summary.write("| " + " | ".join(str(report[key]) for key in
                      ("planned", "executed", "passed", "failed", "skipped", "blocked")) + " |\n")
        if report["suite"] == "a11y":
            scans = [json.loads(path.read_text(encoding="utf-8"))
                     for path in directory.glob("*-*-*.json")]
            summary.write(f"\nCompleted axe scans: {len(scans)}. "
                          f"Scans with violations: {sum(bool(scan['violations']) for scan in scans)}.\n")
