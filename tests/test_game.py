import functools
import os
import threading
import unittest
from datetime import datetime, timedelta, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


class GameTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[1]
        handler = functools.partial(QuietHandler, directory=root)
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        cls.addClassCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.shutdown)
        cls.url = f"http://127.0.0.1:{server.server_port}/"

        playwright = cls.enterClassContext(sync_playwright())
        cls.browser = playwright.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium")
        )
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.page = self.browser.new_page()
        self.addCleanup(self.page.close)
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(error))
        self.addCleanup(lambda: self.assertEqual(self.errors, []))
        # The game uses system font fallbacks when Google Fonts is unavailable.
        self.page.route("https://fonts.googleapis.com/**", lambda route: route.abort())
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        self.page.clock.install(time=start)
        self.page.clock.pause_at(start + timedelta(seconds=1))
        self.page.goto(self.url)

    def click(self, selector):
        # Use DOM clicks so Playwright needn't wait for animation frames on the paused clock.
        self.page.locator(selector).evaluate("(element) => element.click()")

    def play(self, *positions):
        for position in positions:
            self.click(f'[id="{position}"]')

    def marks(self):
        return self.page.locator(".card").all_text_contents()

    def test_restart_cancels_pending_computer_move(self):
        self.click("#btn-1p")
        self.play(0)
        self.click("#restart")
        self.page.clock.run_for(500)
        self.assertEqual(self.marks(), [""] * 9)

    def test_mode_switch_cancels_pending_computer_move(self):
        self.click("#btn-1p")
        self.play(0)
        self.click("#btn-2p")
        self.page.clock.run_for(500)
        self.assertEqual(self.marks(), [""] * 9)
        self.play(0, 1)
        self.assertEqual(self.marks(), ["X", "O"] + [""] * 7)

    def test_new_round_uses_only_its_own_computer_move(self):
        self.click("#btn-1p")
        self.play(0)
        self.page.clock.run_for(250)
        self.click("#restart")
        self.play(4)
        self.page.clock.run_for(250)
        self.assertEqual(self.marks(), ["", "", "", "", "X", "", "", "", ""])
        self.page.clock.run_for(250)
        self.assertCountEqual(self.marks(), ["X", "O"] + [""] * 7)

    def test_two_winning_lines_score_once_and_both_highlight(self):
        self.play(0, 1, 2, 3, 6, 5, 8, 7, 4)
        self.assertEqual(self.page.locator("#score-X").inner_text(), "1")
        self.assertEqual(self.page.locator("#score-ties").inner_text(), "0")
        self.assertEqual(
            self.page.locator("#announce").inner_text(), "Player X is Winner!"
        )
        self.assertEqual(
            self.page.locator(".winning-card").evaluate_all(
                "(cards) => cards.map((card) => card.id)"
            ),
            ["0", "2", "4", "6", "8"],
        )

    def test_timeout_keeps_its_announcement_and_scores_once(self):
        self.click("#speed-checkbox")
        self.page.clock.run_for(4_999)
        self.assertEqual(self.page.locator("#time-left").inner_text(), "1")
        self.page.clock.run_for(1)
        self.assertEqual(self.page.locator("#time-left").inner_text(), "0")
        self.assertEqual(
            self.page.locator("#announce").inner_text(), "Time's Up! Player O Wins."
        )
        self.play(0)
        self.page.clock.run_for(5_000)
        self.assertEqual(self.marks(), [""] * 9)
        self.assertEqual(self.page.locator("#score-O").inner_text(), "1")
        self.assertEqual(self.page.locator(".winning-card").count(), 0)
