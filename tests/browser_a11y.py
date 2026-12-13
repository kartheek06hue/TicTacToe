import json
import os
from pathlib import Path

from playwright.sync_api import expect

from browser_data import seed_data
from browser_runner import report_directory
from test_game import GameBrowserCase
from test_premium_ui import THEMES


AXE = Path(__file__).resolve().parents[1] / "node_modules/axe-core/axe.min.js"
TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"]


class AccessibilityAudit(GameBrowserCase):
    def scan(self, theme, state, size):
        self.page.add_script_tag(path=AXE)
        self.page.evaluate("""tags => {
            window.qaAxeResult = null;
            const rules = axe.getRules(tags).map(rule => rule.ruleId);
            rules.push('heading-order', 'landmark-one-main', 'region');
            axe.run(document, {runOnly: {type: 'rule', values: [...new Set(rules)]}}).then(
                result => { window.qaAxeResult = result; },
                error => { window.qaAxeResult = {error: String(error)}; }
            );
        }""", TAGS)
        # Advance the clock in small steps for axe's frame/timer tasks while
        # keeping the computer-thinking fixture inside its 500 ms window.
        for _ in range(40):
            self.page.clock.run_for(10)
            result = self.page.evaluate("window.qaAxeResult")
            if result is not None:
                break
        self.assertIsNotNone(result, f"axe did not finish for {state}")
        self.assertNotIn("error", result)
        self.assertTrue(result["passes"], "axe ran no rules")
        report = {"engine": self.engine, "theme": theme, "state": state, "viewport": size, **result}
        output = report_directory("a11y")
        output.mkdir(parents=True, exist_ok=True)
        (output / f"{theme}-{state}-{size[0]}.json").write_text(json.dumps(report, indent=2) + "\n",
                                                               encoding="utf-8")
        self.assertFalse(result["violations"], [
            (violation["id"], [node["target"] for node in violation["nodes"]])
            for violation in result["violations"]
        ])

    def prepare(self, theme, width, height):
        self.page.set_viewport_size({"width": width, "height": height})
        self.page.reload()
        self.page.locator("#theme-select").select_option(f"theme-{theme}")
        self.page.evaluate("document.fonts.ready.then(() => true)")

    def test_play_states(self):
        configurations = [
            ("empty", (), None, "Player X's turn"),
            ("human-turn", (0,), None, "Player O's turn"),
            ("thinking", (), "thinking", "Computer is thinking"),
            ("hint", (0, 4, 1), "#hint-btn", "Player O's turn"),
            ("victory", (0, 3, 1, 4, 2), None, "Player X wins!"),
            ("draw", (0, 1, 2, 4, 3, 5, 7, 6, 8), None, "It's a draw!"),
            ("timeout", (), "timeout", "Time's up! Player O wins!")
        ]
        full = os.environ.get("QA_FULL") == "1"
        for theme_index, theme in enumerate(THEMES):
            for state_index, (state, moves, action, announcement) in enumerate(configurations):
                mobile, desktop = (390, 844), (1440, 900)
                sizes = (mobile, desktop) if full else ((mobile if (theme_index + state_index) % 2 else desktop),)
                for size in sizes:
                    with self.subTest(theme=theme, state=state, viewport=size):
                        self.page.evaluate("localStorage.clear()")
                        self.prepare(theme, *size)
                        self.click("#btn-2p")
                        self.play(*moves)
                        if action == "thinking":
                            self.click("#btn-1p")
                            self.play(0)
                        elif action == "timeout":
                            self.click("#speed-checkbox")
                            self.page.clock.run_for(5000)
                        elif action:
                            self.click(action)
                        expect(self.page.locator("#announce")).to_have_text(announcement)
                        self.scan(theme, state, size)

    def test_analytics_and_dialog(self):
        full = os.environ.get("QA_FULL") == "1"
        for theme in THEMES:
            for size in ((390, 844), (1440, 900)):
                with self.subTest(theme=theme, viewport=size):
                    self.page.evaluate("localStorage.clear()")
                    self.prepare(theme, *size)
                    self.click('[data-view="statistics"]')
                    self.scan(theme, "empty-statistics", size)
                    self.click('[data-view="history"]')
                    if full:
                        self.scan(theme, "empty-history", size)
                    seed_data(self.page, 10)
                    self.prepare(theme, *size)
                    self.click('[data-view="statistics"]')
                    self.scan(theme, "populated-statistics", size)
                    self.click('[data-view="history"]')
                    self.page.locator("#match-list summary").first.evaluate("element => element.click()")
                    self.scan(theme, "populated-history", size)
                    self.click('[data-reset="progress"]')
                    expect(self.page.get_by_role("dialog")).to_be_visible()
                    self.scan(theme, "reset-dialog", size)

    def test_storage_warning(self):
        self.page.add_init_script("""Object.defineProperty(window, 'localStorage', {
            get() { throw new DOMException('Storage disabled by test', 'SecurityError'); }
        });""")
        for theme, size in zip(THEMES, ((390, 844), (1440, 900)) * 2):
            with self.subTest(theme=theme):
                self.prepare(theme, *size)
                expect(self.page.locator("#storage-status")).to_be_visible()
                self.scan(theme, "storage-warning", size)
