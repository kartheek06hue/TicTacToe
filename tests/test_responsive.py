import os

from playwright.sync_api import expect

from browser_data import seed_data
from test_game import GameBrowserCase
from test_premium_ui import THEMES, VIEWPORTS


class ResponsiveAnalyticsTest(GameBrowserCase):
    def layout(self, width):
        dimensions = self.page.evaluate("""() => ({
            width: document.documentElement.scrollWidth,
            clipped: [...document.querySelectorAll(
                '.analytics-view h2, .analytics-view h3, .analytics-view dt, .analytics-view dd, ' +
                '.analytics-view .button, .analytics-view select, .reset-dialog'
            )].filter(el => el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 1)
              .map(el => el.textContent.trim().slice(0, 90))
        })""")
        self.assertEqual(dimensions["width"], width)
        self.assertEqual(dimensions["clipped"], [])

    def test_analytics_layout_with_full_history_and_large_totals(self):
        seed_data(self.page, 500, archived=123456)
        self.page.reload()
        sizes = VIEWPORTS if os.environ.get("QA_FULL") == "1" else (VIEWPORTS[0], VIEWPORTS[4], VIEWPORTS[6])
        themes = THEMES if os.environ.get("QA_FULL") == "1" else ("glass", "arcade")
        for width, height in sizes:
            self.page.set_viewport_size({"width": width, "height": height})
            for theme in themes:
                with self.subTest(width=width, height=height, theme=theme):
                    self.click('[data-view="play"]')
                    self.page.locator("#theme-select").select_option(f"theme-{theme}")
                    self.page.evaluate("document.fonts.ready.then(() => true)")
                    self.click('[data-view="statistics"]')
                    expect(self.page.locator("#statistics-title")).to_be_focused()
                    expect(self.page.locator("#statistics-content").get_by_text("123,956", exact=True).first).to_be_visible()
                    self.layout(width)
                    self.click('[data-view="history"]')
                    expect(self.page.locator("#history-title")).to_be_focused()
                    expect(self.page.locator("#history-count")).to_have_text("500 of 500 retained matches")
                    self.page.locator("#filter-outcome").select_option("timeout")
                    expect(self.page.locator("#history-count")).to_have_text("125 of 500 retained matches")
                    self.click("#reset-filters")
                    self.page.locator("#match-list details summary").first.evaluate(
                        "element => { if (!element.parentElement.open) element.click(); }"
                    )
                    preview = self.page.get_by_role("img", name="Final board.", exact=False).first
                    expect(preview).to_be_visible()
                    self.layout(width)
                    self.click('[data-reset="progress"]')
                    expect(self.page.get_by_role("dialog")).to_be_visible()
                    self.layout(width)
                    self.page.keyboard.press("Escape")
                    expect(self.page.locator('[data-reset="progress"]')).to_be_focused()

    def test_narrow_empty_analytics_and_storage_warning(self):
        self.page.set_viewport_size({"width": 320, "height": 568})
        self.page.add_init_script("""Object.defineProperty(window, 'localStorage', {
            get() { throw new DOMException('Storage disabled by test', 'SecurityError'); }
        });""")
        self.page.reload()
        expect(self.page.locator("#storage-status")).to_be_visible()
        for view in ("play", "statistics", "history"):
            self.click(f'[data-view="{view}"]')
            self.layout(320)
        expect(self.page.locator("#history-empty")).to_be_visible()
