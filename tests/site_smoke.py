"""Smoke test a static release with a fresh context and revision-specific assets."""
import argparse
import hashlib
import json
import time
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from playwright.sync_api import expect, sync_playwright

from browser_runner import launch_browser

ROOT = Path(__file__).resolve().parents[1]
PRODUCTION = "https://kartheek06hue.github.io/TicTacToe/"
FONTS = {"theme-cyberpunk": ("Orbitron", "assets/orbitron-latin-700.woff2"),
         "theme-arcade": ("Press Start 2P", "assets/press-start-2p-latin-400.woff2")}


def verify_site(page, url, revision=None):
    expected = {"": ROOT / "index.html", "style.css": ROOT / "style.css"}
    expected.update({path.relative_to(ROOT).as_posix(): path for path in (ROOT / "src").rglob("*.js")})
    local_resources = dict(expected)
    local_resources.update({font_file: ROOT / font_file for _, font_file in FONTS.values()})
    expected_urls = {urljoin(url, path): path for path in local_resources}
    errors, requests, responses = [], set(), {}
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.add(request.url))
    page.on("requestfailed", lambda request: errors.append(f"{request.url}: {request.failure}"))
    page.on("response", lambda response: responses.update({response.url: response}))
    response = page.goto(url, timeout=25000)
    assert response and response.ok, f"HTTP navigation failed: {response.status if response else 'no response'}"
    assert page.url == url, f"Unexpected redirect: {page.url}"
    expect(page.get_by_role("heading", name="Tic-Tac-Toe", exact=True)).to_be_visible()
    expect(page.locator('.card')).to_have_count(9)
    startup_resources = requests.copy()
    for selector in ['[id="0"]', "#restart", "#btn-1p", '[data-view="statistics"]', '[data-view="history"]']:
        page.locator(selector).click()
        if selector == '[id="0"]':
            expect(page.locator(selector)).to_have_text("X")
        elif selector == "#restart":
            expect(page.locator('[id="0"]')).to_be_empty()
        elif selector == "#btn-1p":
            expect(page.locator("#announce")).to_have_text("Your turn")
    expect(page.locator("#history-title")).to_be_visible()
    page.locator('[data-view="play"]').click()
    for theme, (family, _) in FONTS.items():
        page.locator("#theme-select").select_option(theme)
        assert page.evaluate("""async name => {
            await document.fonts.ready;
            return [...document.fonts].some(font => font.family === name && font.status === 'loaded');
        }""", family), f"Local font did not load: {family}"
    for remote, relative in expected_urls.items():
        response = responses.get(remote)
        assert response and response.ok, f"Missing required resource: {remote}"
        if revision:
            actual = hashlib.sha256(response.body()).hexdigest()
            expected_digest = hashlib.sha256(local_resources[relative].read_bytes()).hexdigest()
            assert actual == expected_digest, f"Release bytes differ for {relative or 'index.html'} ({revision})"
    unexpected = requests - expected_urls.keys()
    assert not unexpected, f"Unexpected resource requests: {sorted(unexpected)}"
    assert not errors, errors
    assert len(startup_resources) <= 22, f"Startup resource count exceeded: {len(startup_resources)}"
    return {"url": url, "revisionCompared": revision, "defaultRequests": len(startup_resources),
            "requestsWithFonts": len(requests)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default=PRODUCTION)
    parser.add_argument("--revision")
    parser.add_argument("--attempts", type=int, default=5, choices=range(1, 7))
    args = parser.parse_args()
    parsed = urlsplit(args.url)
    if args.url != PRODUCTION and (parsed.scheme != "http" or parsed.hostname != "127.0.0.1"
                                   or parsed.path != "/TicTacToe/" or parsed.query or parsed.fragment):
        parser.error("Smoke tests accept the production Pages URL or a loopback server at /TicTacToe/.")
    report = {"url": args.url, "revisionCompared": args.revision, "failures": []}
    output = Path("reports/smoke")
    output.mkdir(parents=True, exist_ok=True)
    for attempt in range(1, args.attempts + 1):
        try:
            with sync_playwright() as playwright:
                browser = launch_browser(playwright)
                with browser.new_context(extra_http_headers={"Cache-Control": "no-cache"}) as context:
                    report.update(verify_site(context.new_page(), args.url, args.revision))
                browser.close()
            report["passed"] = True
            break
        except Exception as error:
            print(f"Smoke attempt {attempt}/{args.attempts} failed: {error}", flush=True)
            report["failures"].append(str(error))
            if attempt < args.attempts:
                time.sleep(15 * attempt)
    report.setdefault("passed", False)
    (output / "summary.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
