import functools
import json
import os
import threading
import unittest
from datetime import datetime, timedelta, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright


from browser_runner import engine, launch_browser


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


class GameBrowserCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[1]
        web_root = Path(cls.enterClassContext(TemporaryDirectory()))
        (web_root / "TicTacToe").symlink_to(root, target_is_directory=True)
        handler = functools.partial(QuietHandler, directory=web_root)
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        cls.addClassCleanup(server.server_close)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        cls.addClassCleanup(server.shutdown)
        cls.url = f"http://127.0.0.1:{server.server_port}/TicTacToe/"

        playwright = cls.enterClassContext(sync_playwright())
        cls.engine = engine()
        cls.browser = launch_browser(playwright)
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        context = self.browser.new_context()
        self.addCleanup(context.close)
        self.errors = []
        self.console_errors = []
        self.requests = set()
        self.failed_assets = []
        context.on("page", self.monitor_page)
        self.page = context.new_page()
        artifact_directory = os.environ.get("QA_BROWSER_ARTIFACTS")
        if artifact_directory:
            context.tracing.start(screenshots=True, snapshots=True)
            self.addCleanup(self.save_failure_artifacts, context, Path(artifact_directory))
        self.addCleanup(lambda: self.assertEqual(self.errors, []))
        self.addCleanup(lambda: self.assertEqual(self.failed_assets, []))
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        self.page.clock.install(time=start)
        self.page.clock.pause_at(start + timedelta(seconds=1))
        self.page.add_init_script("""(() => {
            const controls = new Set(['container', 'btn-1p', 'btn-2p', 'restart', 'hint-btn',
                'speed-checkbox', 'theme-select']);
            const registrations = {};
            const add = EventTarget.prototype.addEventListener;
            EventTarget.prototype.addEventListener = function (type, ...args) {
                if (controls.has(this.id) && (type === 'click' || type === 'change')) {
                    registrations[this.id] = (registrations[this.id] ?? 0) + 1;
                }
                return add.call(this, type, ...args);
            };
            window.testRegistrations = registrations;
        })()""")
        self.page.goto(self.url)
        self.page.evaluate("""() => {
            const intervals = new Set();
            const timeouts = new Set();
            const setInterval = window.setInterval.bind(window);
            const clearInterval = window.clearInterval.bind(window);
            const setTimeout = window.setTimeout.bind(window);
            const clearTimeout = window.clearTimeout.bind(window);
            window.setInterval = (callback, delay) => {
                const id = setInterval(callback, delay);
                intervals.add(id);
                return id;
            };
            window.clearInterval = id => {
                intervals.delete(id);
                clearInterval(id);
            };
            window.setTimeout = (callback, delay) => {
                const id = setTimeout(() => {
                    timeouts.delete(id);
                    callback();
                }, delay);
                timeouts.add(id);
                return id;
            };
            window.clearTimeout = id => {
                timeouts.delete(id);
                clearTimeout(id);
            };
            window.testTimers = () => ({intervals: [...intervals], timeouts: [...timeouts]});
        }""")

    def monitor_page(self, page):
        page.on("pageerror", lambda error: self.errors.append(str(error)))
        page.on("console", lambda message: self.console_errors.append(message.text)
                if message.type == "error" else None)
        page.on("response", self.record_asset_response)
        page.on("requestfailed", self.record_asset_failure)

    def save_failure_artifacts(self, context, directory):
        result = self._outcome.result
        failed = any(
            getattr(test, "test_case", test) is self
            for test, _ in (*result.failures, *result.errors)
        )
        if not failed:
            context.tracing.stop()
            return
        target = directory / "failures" / self.id()
        target.mkdir(parents=True, exist_ok=True)
        diagnostics = {"pageErrors": self.errors, "consoleErrors": self.console_errors,
                       "failedAssets": self.failed_assets}
        try:
            self.page.screenshot(path=target / "page.png", animations="disabled", timeout=5000)
        except Exception as error:
            diagnostics["screenshotError"] = str(error)
        try:
            context.tracing.stop(path=target / "trace.zip")
        except Exception as error:
            diagnostics["traceError"] = str(error)
        (target / "diagnostics.json").write_text(json.dumps(diagnostics, indent=2) + "\n",
                                                 encoding="utf-8")

    def record_asset_response(self, response):
        if response.url.startswith(self.url):
            self.requests.add(response.url.removeprefix(self.url))
        if response.status >= 400:
            self.failed_assets.append((response.url, response.status))

    def record_asset_failure(self, request):
        if request.url.startswith(self.url):
            self.failed_assets.append((request.url, request.failure))

    def click(self, selector):
        # Use DOM clicks so Playwright needn't wait for animation frames on the paused clock.
        self.page.locator(selector).evaluate("(element) => element.click()")

    def play(self, *positions):
        for position in positions:
            self.click(f'[id="{position}"]')

    def marks(self):
        return self.page.locator(".card").all_text_contents()

    def visible_round(self):
        return self.page.evaluate("""() => ({
            marks: Array.from(document.querySelectorAll('.card'), card => card.textContent),
            scores: Array.from(document.querySelectorAll('.score-box span'), score => score.textContent),
            announcement: document.getElementById('announce').textContent,
            timeLeft: Number(document.getElementById('time-left').textContent),
            timers: testTimers()
        })""")

    def hint_positions(self):
        return self.page.locator(".hint-card").evaluate_all(
            "(cards) => cards.map((card) => Number(card.id))"
        )


class GameTest(GameBrowserCase):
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
            self.page.locator("#announce").inner_text(), "Player X wins!"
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
            self.page.locator("#announce").inner_text(), "Time's up! Player O wins!"
        )
        self.play(0)
        self.page.clock.run_for(5_000)
        self.assertEqual(self.marks(), [""] * 9)
        self.assertEqual(self.page.locator("#score-O").inner_text(), "1")
        self.assertEqual(self.page.locator(".winning-card").count(), 0)

    def test_difficulty_probabilities_and_legal_moves(self):
        self.click("#btn-1p")
        difficulty = self.page.locator("#difficulty")
        options = difficulty.locator("option").evaluate_all(
            "(options) => options.map((option) => [option.text, option.value])"
        )
        self.assertEqual(options, [
            ["Novice", "0"], ["Apprentice", "0.25"], ["Intermediate", "0.5"],
            ["Advanced", "0.75"], ["Expert", "1"],
        ])
        for name, value in options:
            probability = float(value)
            cases = []
            if probability > 0:
                cases.append((probability - 0.001, 4))
            if probability < 1:
                cases.append((probability, 1))
                cases.append((0.999, 1))
            for roll, expected in cases:
                with self.subTest(level=name, roll=roll):
                    self.click("#restart")
                    difficulty.select_option(value)
                    self.play(0)
                    self.page.evaluate("""(roll) => {
                        const values = [roll, 0];
                        Math.random = () => values.shift() ?? 0;
                    }""", roll)
                    self.page.clock.run_for(500)
                    expected_marks = ["X"] + [""] * 8
                    expected_marks[expected] = "O"
                    self.assertEqual(self.marks(), expected_marks)

    def test_difficulty_change_uses_the_new_level_for_one_pending_move(self):
        self.click("#btn-1p")
        self.page.evaluate("Math.random = () => 0")
        self.play(0)
        self.page.clock.run_for(250)
        self.page.locator("#difficulty").select_option("0")
        self.page.clock.run_for(249)
        self.assertEqual(self.marks(), ["X"] + [""] * 8)
        self.page.clock.run_for(1)
        self.assertEqual(self.marks(), ["X", "O"] + [""] * 7)
        self.assertEqual(self.page.locator('.card.O.pop').evaluate(
            "(card) => getComputedStyle(card, '::before').animationName"
        ), "popIn")
        self.page.clock.run_for(600)
        self.assertEqual(self.marks(), ["X", "O"] + [""] * 7)

    def test_hint_finds_immediate_wins_for_both_players_without_side_effects(self):
        self.click("#speed-checkbox")
        for moves, player, winning_positions in [
            ((0, 1, 2, 3, 4, 7), "X", {6, 8}),
            ((0, 1, 2, 4, 6), "O", {7}),
        ]:
            with self.subTest(player=player):
                self.click("#restart")
                self.play(*moves)
                self.page.clock.run_for(1_000)
                before = self.visible_round()
                marks = self.marks()
                self.assertEqual(before["timeLeft"], 4)
                self.assertEqual(len(before["timers"]["intervals"]), 1)
                self.assertEqual(before["timers"]["timeouts"], [])
                self.click("#hint-btn")
                hinted, = self.hint_positions()
                self.assertIn(hinted, winning_positions)
                self.assertEqual(marks[hinted], "")
                self.assertEqual(self.visible_round(), before)
                self.assertEqual(self.marks(), marks)
                self.assertEqual(self.page.locator(".hint-card").evaluate(
                    "(card) => getComputedStyle(card, '::before').animationName"
                ), "hintPulse")
                self.page.clock.run_for(1_000)
                self.assertEqual(self.page.locator("#time-left").inner_text(), "3")
                self.play(hinted)
                self.assertEqual(self.marks()[hinted], player)
                self.assertEqual(self.hint_positions(), [])
                self.assertEqual(self.page.locator("#announce").inner_text(),
                                 f"Player {player} wins!")
                self.click("#hint-btn")
                self.assertEqual(self.hint_positions(), [])

    def test_hint_blocks_an_immediate_threat(self):
        self.play(0, 4, 1)
        self.click("#hint-btn")
        self.assertEqual(self.hint_positions(), [2])
        self.assertEqual(self.marks()[2], "")

    def test_hint_during_computer_turn_is_ignored(self):
        self.click("#btn-1p")
        self.play(0)
        before = self.visible_round()
        self.assertEqual(len(before["timers"]["timeouts"]), 1)
        self.play(1)
        self.assertEqual(self.visible_round(), before)
        dialogue = self.page.locator("#bot-dialogue").inner_text()
        self.click("#hint-btn")
        self.assertEqual(self.hint_positions(), [])
        self.assertEqual(self.visible_round(), before)
        self.assertEqual(self.page.locator("#bot-dialogue").inner_text(), dialogue)
        self.page.clock.run_for(500)
        self.click("#hint-btn")
        hinted, = self.hint_positions()
        self.assertEqual(self.marks()[hinted], "")
        self.assertEqual(self.page.locator("#bot-dialogue").inner_text(),
                         '"Need a hint? Fine, take a look!"')

    def test_full_draw_ignores_hints_and_retains_score_on_restart(self):
        self.play(0, 1, 2, 4, 3, 5, 7, 6, 8)
        before = self.visible_round()
        self.assertEqual(self.page.locator("#announce").inner_text(), "It's a draw!")
        self.assertEqual(self.page.locator("#score-ties").inner_text(), "1")
        self.click("#hint-btn")
        self.assertEqual(self.hint_positions(), [])
        self.assertEqual(self.visible_round(), before)
        self.click("#restart")
        self.assertEqual(self.marks(), [""] * 9)
        self.assertEqual(self.page.locator("#score-ties").inner_text(), "1")

    def test_computer_cannot_move_after_human_wins(self):
        self.click("#btn-1p")
        self.page.locator("#difficulty").select_option("0")
        self.page.evaluate("Math.random = () => 0.999")
        for position in (0, 1):
            self.play(position)
            self.page.clock.run_for(500)
        self.play(2)
        result = self.marks()
        self.assertEqual(result, ["X", "X", "X", "", "", "", "", "O", "O"])
        self.page.clock.run_for(1_000)
        self.assertEqual(self.marks(), result)
        self.assertEqual(self.page.locator("#score-X").inner_text(), "1")
        self.assertEqual(self.page.locator("#announce").inner_text(), "You win!")

    def test_themes_apply_without_resetting_the_board(self):
        self.play(4)
        theme_select = self.page.locator("#theme-select")
        for theme, font in [
            ("glass", "Lexend Deca"), ("cyberpunk", "Orbitron"),
            ("arcade", "Press Start 2P"), ("minimal", "Lexend Deca"),
        ]:
            with self.subTest(theme=theme):
                theme_select.select_option(f"theme-{theme}")
                self.page.clock.run_for(300)
                self.assertEqual(self.page.locator("body").get_attribute("class"),
                                 f"theme-{theme}")
                self.assertIn(font, self.page.locator("h1").evaluate(
                    "(heading) => getComputedStyle(heading).fontFamily"
                ))
                self.assertEqual(self.marks()[4], "X")

    def test_web_audio_and_bot_dialogue_during_play(self):
        self.page.evaluate("""() => {
            Math.random = () => 0;
            window.startedOscillators = [];
            window.oscillatorContexts = [];
            window.testAudioActivation = [];
            const resume = AudioContext.prototype.resume;
            AudioContext.prototype.resume = function () {
                window.testAudioActivation.push({
                    userGesture: navigator.userActivation?.isActive,
                    state: this.state
                });
                return resume.call(this);
            };
            const createOscillator = AudioContext.prototype.createOscillator;
            AudioContext.prototype.createOscillator = function () {
                const oscillator = createOscillator.call(this);
                if (!oscillatorContexts.length) {
                    const reportState = () => document.body.dataset.testAudioState = this.state;
                    this.addEventListener('statechange', reportState);
                    reportState();
                }
                const start = oscillator.start.bind(oscillator);
                oscillator.start = (...args) => {
                    start(...args);
                    startedOscillators.push(oscillator.type);
                    oscillatorContexts.push(this);
                };
                return oscillator;
            };
        }""")
        dialogue = self.page.locator("#bot-dialogue")
        self.click("#btn-1p")
        self.assertTrue(dialogue.is_visible())
        self.assertEqual(dialogue.inner_text(), '"Let\'s see what you\'ve got!"')
        # A real pointer click provides a browser user gesture for Web Audio.
        cell = self.page.locator('[id="0"]').bounding_box()
        self.page.mouse.click(cell["x"] + cell["width"] / 2, cell["y"] + cell["height"] / 2)
        self.assertEqual(dialogue.inner_text(), '"Bold choice..."')
        # Web Audio resumes independently of the synthetic game clock.
        try:
            expect(self.page.locator("body")).to_have_attribute("data-test-audio-state", "running")
        except AssertionError as error:
            activation = self.page.evaluate("window.testAudioActivation")
            raise AssertionError(f"Audio resume attempts: {activation!r}") from error
        self.page.clock.run_for(500)
        self.play(1)
        self.page.clock.run_for(500)
        self.play(3)
        self.page.clock.run_for(500)
        self.assertEqual(self.page.locator("#announce").inner_text(), "Computer wins!")
        self.assertEqual(dialogue.inner_text(), '"Calculated victory!"')
        self.assertEqual(self.page.evaluate("oscillatorContexts[0].state"), "running")
        self.assertEqual(self.page.evaluate("new Set(oscillatorContexts).size"), 1)
        self.assertEqual(self.page.evaluate("startedOscillators"), ["sine"] * 6 + ["sawtooth"])

        self.click("#btn-2p")
        self.assertTrue(dialogue.is_hidden())
        self.play(0, 3, 1, 4, 2)
        self.assertEqual(self.page.evaluate("startedOscillators.slice(-9)"), ["sine"] * 9)
        self.click("#speed-checkbox")
        self.page.clock.run_for(1_000)
        self.assertEqual(self.page.evaluate("startedOscillators.at(-1)"), "triangle")

    def test_nested_module_entry_and_controls_at_desktop_and_mobile_sizes(self):
        self.assertTrue({"style.css", "src/main.js"} <= self.requests, self.requests)
        self.assertEqual(self.page.locator("script[type=module]").get_attribute("src"),
                         "./src/main.js")
        for width, height in [(1280, 800), (390, 844)]:
            with self.subTest(width=width, height=height):
                self.page.set_viewport_size({"width": width, "height": height})
                self.click("#btn-1p")
                self.click("#speed-checkbox")
                self.assertEqual(self.page.locator(".card").count(), 9)
                for selector in ("#container", "#restart", "#hint-btn", "#mode-selection",
                                 "#theme-select", "#difficulty", "#timer-display"):
                    control = self.page.locator(selector)
                    control.evaluate("(element) => element.scrollIntoView({block: 'center'})")
                    bounds = control.bounding_box()
                    self.assertIsNotNone(bounds, selector)
                    self.assertGreaterEqual(bounds["x"], 0, selector)
                    self.assertGreaterEqual(bounds["y"], 0, selector)
                    self.assertLessEqual(bounds["x"] + bounds["width"], width, selector)
                    self.assertLessEqual(bounds["y"] + bounds["height"], height, selector)
                self.click("#speed-checkbox")

    def test_speed_mode_has_one_timer_and_resets_after_computer_moves(self):
        self.click("#btn-1p")
        self.click("#speed-checkbox")
        for _ in range(3):
            self.click("#restart")
            self.assertEqual(len(self.visible_round()["timers"]["intervals"]), 1)
        self.page.clock.run_for(1_000)
        self.assertEqual(self.visible_round()["timeLeft"], 4)
        self.play(0)
        self.assertEqual(self.visible_round()["timeLeft"], 5)
        self.assertEqual(self.visible_round()["timers"]["intervals"], [])
        self.page.clock.run_for(500)
        self.assertEqual(self.marks(), ["X", "", "", "", "O", "", "", "", ""])
        self.assertEqual(len(self.visible_round()["timers"]["intervals"]), 1)
        self.page.clock.run_for(4_999)
        self.assertEqual(self.visible_round()["timeLeft"], 1)
        self.page.clock.run_for(1)
        self.assertEqual(self.visible_round()["announcement"], "Time's up! Computer wins!")
        self.assertEqual(self.visible_round()["timers"], {"intervals": [], "timeouts": []})
        self.assertEqual(self.page.locator("#score-O").inner_text(), "1")
        self.click("#speed-checkbox")
        self.assertEqual(self.visible_round()["timers"], {"intervals": [], "timeouts": []})
        self.assertTrue(self.page.locator("#timer-display").is_hidden())
        self.play(0)
        self.page.clock.run_for(5_000)
        self.assertEqual(self.page.locator("#score-O").inner_text(), "1")
        self.assertEqual(self.visible_round()["announcement"], "Your turn")
        self.assertEqual(self.page.evaluate("testRegistrations"), {
            "container": 1, "btn-1p": 1, "btn-2p": 1, "restart": 1, "hint-btn": 1,
            "speed-checkbox": 1, "theme-select": 1,
        })
