from site_smoke import verify_site
from test_game import GameBrowserCase


class StaticSiteTest(GameBrowserCase):
    def test_nested_static_site_and_budget(self):
        # Use real browser time for Playwright's pointer actions in the release smoke path.
        with self.browser.new_context() as context:
            result = verify_site(context.new_page(), self.url)
        self.assertGreaterEqual(result["defaultRequests"], 20)
