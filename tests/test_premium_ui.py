from playwright.sync_api import expect

from browser_fonts import local_display_font_loaded
from test_game import GameBrowserCase


THEMES = ("glass", "cyberpunk", "arcade", "minimal")
VIEWPORTS = ((320, 568), (360, 800), (390, 844), (768, 1024),
             (844, 390), (1280, 800), (1440, 900), (1920, 1080))


class PremiumUITest(GameBrowserCase):
    def test_initial_render_and_local_modules(self):
        expect(self.page.get_by_role("heading", level=1, name="Tic-Tac-Toe")).to_be_visible()
        expect(self.page.get_by_role("button", name="Two players", pressed=True)).to_be_visible()
        expect(self.page.get_by_role("group", name="Scoreboard")).to_be_visible()
        self.assertEqual(self.page.locator(".score-box span").all_text_contents(), ["0", "0", "0"])
        expect(self.page.locator("#difficulty-selection")).to_be_hidden()
        expect(self.page.locator("#timer-display")).to_be_hidden()
        expect(self.page.locator("#opponent")).to_be_hidden()
        self.assertEqual({resource for resource in self.requests if resource.endswith(".js")}, {
            "src/main.js", "src/config.js", "src/controllers/gameController.js",
            "src/core/aiEngine.js", "src/core/boardRules.js", "src/core/gameEngine.js",
            "src/services/audioManager.js", "src/services/botDialogue.js",
            "src/services/timerManager.js", "src/ui/renderer.js", "src/ui/themeManager.js",
            "src/core/matchHistory.js", "src/core/statisticsEngine.js",
            "src/services/storageManager.js", "src/services/exportManager.js",
            "src/ui/analyticsElements.js", "src/ui/statisticsView.js", "src/ui/historyView.js",
        })

    def test_board_cell_names_include_coordinates_and_marks(self):
        board = self.page.get_by_role("group", name="Tic-tac-toe board", exact=True)
        expect(board).to_have_accessible_description("Use arrow keys to move. Press Enter or Space to place a mark.")
        expect(board.get_by_role("button")).to_have_count(9)
        for row in range(1, 4):
            for column in range(1, 4):
                expect(board.get_by_role("button", name=f"Row {row}, column {column}, empty")).to_have_count(1)
        self.play(0, 4)
        expect(board.get_by_role("button", name="Row 1, column 1, X")).to_be_disabled()
        o_cell = board.get_by_role("button", name="Row 2, column 2, O")
        expect(o_cell).to_be_disabled()
        self.assertTrue(o_cell.evaluate("""cell => {
            const mark = getComputedStyle(cell, '::before');
            return mark.borderStyle === 'solid' && parseFloat(mark.borderWidth) >= 3 &&
                parseFloat(mark.width) >= 24;
        }"""))
        expect(board.get_by_role("button", name="Row 3, column 3, empty")).to_be_enabled()

    def test_keyboard_only_round_and_arrow_navigation(self):
        status = self.page.locator("#announce")
        expect(status).to_have_text("Player X's turn")
        for _ in range(7):
            self.page.keyboard.press("Tab")
        expect(self.page.locator('[id="0"]')).to_be_focused()
        self.page.keyboard.press("ArrowLeft")
        expect(self.page.locator('[id="0"]')).to_be_focused()
        self.page.keyboard.press("Enter")
        expect(status).to_have_text("Player O's turn")
        expect(self.page.locator("#score-card-O")).to_have_class("score-box score-o is-current")

        for keys, position in [
            (("ArrowDown", "Space"), 3),
            (("ArrowUp", "ArrowRight", "Enter"), 1),
            (("ArrowDown", "Space"), 4),
            (("ArrowUp", "ArrowRight", "Enter"), 2),
        ]:
            for key in keys:
                self.page.keyboard.press(key)
            expect(self.page.locator(f'[id="{position}"]')).to_be_focused()

        expect(status).to_have_text("Player X wins!")
        self.assertEqual(self.hint_positions(), [])
        self.assertEqual(self.page.locator(".winning-card").count(), 3)
        expect(self.page.locator("#score-announcement")).to_have_text("Score. Player X 1, Player O 0, draws 0.")
        self.page.keyboard.press("Tab")
        expect(self.page.locator("#hint-btn")).to_be_focused()
        self.page.keyboard.press("Tab")
        expect(self.page.locator("#restart")).to_be_focused()
        self.page.keyboard.press("Space")
        expect(self.page.locator("#restart")).to_be_focused()
        self.assertEqual(self.marks(), [""] * 9)
        expect(self.page.locator("#score-X")).to_have_text("1")

    def test_focus_ring_and_illegal_keyboard_moves(self):
        cell = self.page.locator('[id="0"]')
        cell.focus()
        before = self.page.locator("#container").bounding_box()
        self.page.keyboard.press("Enter")
        self.page.keyboard.press("Space")
        self.assertEqual(self.marks(), ["X"] + [""] * 8)
        expect(self.page.locator("#announce")).to_have_text("Player O's turn")
        self.assertEqual(self.page.locator("#container").bounding_box(), before)
        for theme in THEMES:
            self.page.locator("#theme-select").select_option(f"theme-{theme}")
            outline = cell.evaluate("""cell => {
                const style = getComputedStyle(cell);
                return [cell.matches(':focus-visible'), style.outlineStyle, style.outlineWidth];
            }""")
            self.assertEqual(outline, [True, "solid", "3px"], theme)
        self.page.keyboard.press("ArrowDown")
        expect(self.page.locator('[id="3"]')).to_be_focused()
        self.page.keyboard.press("Tab")
        expect(self.page.locator("#hint-btn")).to_be_focused()
        self.page.keyboard.press("Shift+Tab")
        expect(self.page.locator('[id="3"]')).to_be_focused()
        self.assertEqual(self.page.locator(".card[tabindex='0']").count(), 1)

    def test_computer_thinking_and_control_availability(self):
        before, after = self.page.evaluate("""() => {
            const buttons = [...document.querySelectorAll('.mode-btn')];
            const colors = () => buttons.map(button => {
                const style = getComputedStyle(button);
                return [style.color, style.backgroundColor];
            });
            const before = colors();
            buttons[0].click();
            return [before, colors()];
        }""")
        self.assertNotEqual(before[0], before[1])
        self.assertEqual(after, before[::-1], "Mode text and background must update together")
        expect(self.page.locator("#announce")).to_have_text("Your turn")
        expect(self.page.locator("#label-X")).to_have_text("You (X)")
        expect(self.page.locator("#label-O")).to_have_text("Computer (O)")
        expect(self.page.locator("#difficulty-description")).to_contain_text("Unbeatable")
        self.play(0)
        expect(self.page.locator("#announce")).to_have_text("Computer is thinking")
        expect(self.page.locator(".round-status")).to_have_attribute("data-tone", "thinking")
        expect(self.page.locator("#score-card-O")).to_have_class("score-box score-o is-current")
        expect(self.page.locator("#hint-btn")).to_be_disabled()
        expect(self.page.locator("#hint-btn")).to_have_accessible_description("Hints are available on your turn.")
        for selector in ("#restart", "#btn-2p", "#difficulty", "#theme-select", "#speed-checkbox"):
            expect(self.page.locator(selector)).to_be_enabled()
        self.page.locator('[id="1"]').press("Space")
        self.page.locator("#hint-btn").press("Enter")
        self.page.clock.run_for(499)
        self.assertEqual(self.marks(), ["X"] + [""] * 8)
        self.assertEqual(self.hint_positions(), [])
        self.page.clock.run_for(1)
        expect(self.page.locator("#announce")).to_have_text("Your turn")
        expect(self.page.locator("#hint-btn")).to_be_enabled()

    def test_hint_is_visible_and_announced(self):
        self.play(0, 4, 1)
        self.page.locator("#hint-btn").press("Enter")
        hint = "Suggested move: row 1, column 3."
        expect(self.page.locator("#hint-note")).to_have_text(hint)
        expect(self.page.locator("#hint-announcement")).to_have_text(hint)
        expect(self.page.locator('[id="2"]')).to_have_accessible_description("Suggested move")
        expect(self.page.locator("#hint-btn")).to_be_focused()
        self.play(2)
        expect(self.page.locator("#hint-announcement")).to_be_empty()
        expect(self.page.locator('[id="2"]')).to_have_accessible_name("Row 1, column 3, O")
        self.assertEqual(self.hint_positions(), [])

    def test_draw_and_double_win_outcome_styles(self):
        self.play(0, 1, 2, 4, 3, 5, 7, 6, 8)
        expect(self.page.locator(".round-status")).to_have_attribute("data-tone", "draw")
        expect(self.page.locator("#announce")).to_have_text("It's a draw!")
        expect(self.page.locator("#score-ties")).to_have_text("1")
        expect(self.page.locator("#hint-btn")).to_be_disabled()
        self.assertEqual(self.marks().count(""), 0)
        self.click("#restart")
        self.play(0, 1, 2, 3, 6, 5, 8, 7, 4)
        expect(self.page.locator(".round-status")).to_have_attribute("data-tone", "win")
        self.assertEqual(self.page.locator(".winning-card").count(), 5)
        expect(self.page.locator('[id="4"]')).to_have_accessible_name("Row 2, column 2, X, winning cell")
        expect(self.page.locator("#score-X")).to_have_text("1")
        self.click("#btn-1p")
        expect(self.page.locator("#score-X")).to_have_text("1")
        expect(self.page.locator("#score-ties")).to_have_text("1")

    def test_single_player_defeat_and_restart(self):
        self.click("#btn-1p")
        for position in (0, 1, 3):
            self.play(position)
            self.page.clock.run_for(500)
        expect(self.page.locator("#announce")).to_have_text("Computer wins!")
        expect(self.page.locator(".round-status")).to_have_attribute("data-tone", "defeat")
        expect(self.page.locator("#score-announcement")).to_have_text("Score. You (X) 0, Computer (O) 1, draws 0.")
        expect(self.page.locator(".winning-card")).to_have_count(3)
        self.page.locator('[id="4"]').press("Enter")
        expect(self.page.locator('[id="4"]')).to_be_focused()
        self.page.locator("#restart").press("Space")
        expect(self.page.locator("#announce")).to_have_text("Your turn")
        expect(self.page.locator("#score-O")).to_have_text("1")

    def test_countdown_progress_pause_and_timeout(self):
        self.click("#btn-1p")
        self.click("#speed-checkbox")
        progress = self.page.get_by_role("progressbar", name="Seconds remaining")
        expect(progress).to_have_attribute("max", "5")
        expect(progress).to_have_attribute("value", "5")
        self.page.clock.run_for(3_000)
        expect(progress).to_have_attribute("value", "2")
        expect(self.page.locator("#timer-label")).to_contain_text("Hurry")
        expect(self.page.locator("#announce")).to_have_text("Your turn")
        before = self.page.locator("#container").bounding_box()
        self.play(0)
        expect(progress).to_be_hidden()
        expect(self.page.locator("#timer-label")).to_have_text("Timer paused for computer")
        self.assertEqual(self.page.locator("#container").bounding_box(), before)
        self.page.clock.run_for(500)
        expect(progress).to_be_visible()
        expect(progress).to_have_attribute("value", "5")
        self.page.clock.run_for(4_999)
        expect(progress).to_have_attribute("value", "1")
        self.page.clock.run_for(1)
        expect(progress).to_have_attribute("value", "0")
        expect(self.page.locator("#timer-label")).to_have_text("Time expired")
        expect(self.page.locator("#announce")).to_have_text("Time's up! Computer wins!")
        expect(self.page.locator(".round-status")).to_have_attribute("data-tone", "timeout")
        expect(self.page.locator(".winning-card")).to_have_count(0)
        expect(self.page.locator("#score-O")).to_have_text("1")

    def test_timeout_clears_hint_presentation_and_allows_new_hints(self):
        hint_button = self.page.locator("#hint-btn")
        hint_note = self.page.locator("#hint-note")
        hint_announcement = self.page.locator("#hint-announcement")
        for mode, winning_label in (("2p", "Player O"), ("1p", "Computer")):
            with self.subTest(mode=mode):
                self.page.evaluate("localStorage.removeItem('kartheek06hue/TicTacToe:saved-game')")
                self.page.reload()
                self.click(f"#btn-{mode}")
                self.click("#speed-checkbox")
                self.play(4)
                if mode == "1p":
                    self.page.clock.run_for(500)
                else:
                    self.play(0)
                board = self.marks()
                self.assertCountEqual(board, ["X", "O"] + [""] * 7)

                self.click("#hint-btn")
                hinted_cell = self.page.locator(".hint-card")
                expect(hinted_cell).to_have_accessible_description("Suggested move")
                expect(hint_note).to_have_class("has-hint")
                expect(hint_announcement).to_contain_text("Suggested move")
                self.page.clock.run_for(4_999)
                expect(hinted_cell).to_have_count(1)
                self.page.clock.run_for(1)

                expect(self.page.locator("#announce")).to_have_text(f"Time's up! {winning_label} wins!")
                expect(self.page.locator("#score-O")).to_have_text("1")
                self.assertEqual(self.marks(), board)
                expect(self.page.locator(".winning-card")).to_have_count(0)
                self.assertEqual(self.hint_positions(), [])
                expect(self.page.locator(".card[aria-description]")).to_have_count(0)
                expect(self.page.locator("#hint-note.has-hint")).to_have_count(0)
                expect(hint_announcement).to_be_empty()
                expect(hint_button).to_be_disabled()
                expect(hint_note).to_have_text("Start a new round to use a hint.")

                self.click("#restart")
                self.assertEqual(self.marks(), [""] * 9)
                expect(self.page.locator("#score-O")).to_have_text("1")
                expect(self.page.locator("#time-left")).to_have_text("5")
                expect(hint_button).to_be_enabled()
                self.click("#hint-btn")
                expect(hinted_cell).to_have_accessible_description("Suggested move")
                expect(hint_announcement).to_contain_text("Suggested move")

    def test_theme_switch_preserves_marks_score_and_timer(self):
        self.play(0, 3, 1, 4, 2)
        self.click("#speed-checkbox")
        self.play(4)
        self.page.clock.run_for(1_000)
        before = self.visible_round()
        for theme in THEMES:
            self.page.locator("#theme-select").select_option(f"theme-{theme}")
            self.assertEqual(self.visible_round(), before)
        self.page.clock.run_for(1_000)
        expect(self.page.locator("#time-left")).to_have_text("3")

    def test_reduced_motion_preserves_hint_and_win(self):
        self.page.emulate_media(reduced_motion="reduce")
        self.click("#hint-btn")
        hinted = self.page.locator(".hint-card")
        expect(hinted).to_be_visible()
        self.assertEqual(hinted.evaluate("el => getComputedStyle(el, '::before').animationName"), "none")
        self.play(0, 3, 1, 4, 2)
        expect(self.page.locator(".winning-card")).to_have_count(3)
        self.assertEqual(self.page.locator("#score-X").evaluate("el => getComputedStyle(el).animationName"), "none")
        self.assertEqual(self.page.locator('[id="2"]').evaluate("el => getComputedStyle(el, '::before').animationName"), "none")
        expect(self.page.locator("#announce")).to_have_text("Player X wins!")

    def test_theme_change_does_not_restart_move_animation(self):
        self.play(4)
        cell = self.page.locator('[id="4"]')
        cell.evaluate("""el => {
            window.moveEffects = el.getAnimations({subtree: true}).filter(effect => effect.animationName === 'popIn');
            for (const effect of moveEffects) effect.pause();
        }""")
        self.assertEqual(self.page.evaluate("moveEffects.length"), 2)
        self.page.locator("#theme-select").select_option("theme-cyberpunk")
        expect(cell).to_have_text("X")
        self.assertTrue(cell.evaluate("""el => {
            const effects = el.getAnimations({subtree: true}).filter(effect => effect.animationName === 'popIn');
            return effects.length === moveEffects.length && effects.every(effect => moveEffects.includes(effect));
        }"""))

    def test_local_display_fonts_and_fallback(self):
        for theme, font, file in (
            ("cyberpunk", "Orbitron", "orbitron-latin-700.woff2"),
            ("arcade", "Press Start 2P", "press-start-2p-latin-400.woff2"),
        ):
            self.page.locator("#theme-select").select_option(f"theme-{theme}")
            self.assertTrue(local_display_font_loaded(self.page, font), font)
            self.assertIn(f"assets/{file}", self.requests)

        page = self.browser.new_page(viewport={"width": 320, "height": 568})
        self.addCleanup(page.close)
        page.route("**/assets/*.woff2", lambda route: route.abort())
        page.goto(self.url)
        page.locator("#theme-select").select_option("theme-arcade")
        page.evaluate("document.fonts.ready.then(() => true)")
        expect(page.get_by_role("heading", name="Tic-Tac-Toe")).to_be_visible()
        page.locator('[id="0"]').press("Enter")
        expect(page.locator('[id="0"]')).to_have_accessible_name("Row 1, column 1, X")
        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"), 320)

    def test_responsive_layout_for_all_themes(self):
        self.click("#btn-1p")
        self.click("#speed-checkbox")
        self.play(0)
        self.page.clock.run_for(500)
        for width, height in VIEWPORTS:
            self.page.set_viewport_size({"width": width, "height": height})
            for theme in THEMES:
                with self.subTest(size=(width, height), theme=theme):
                    self.page.locator("#theme-select").select_option(f"theme-{theme}")
                    metrics = self.page.evaluate("""() => {
                        const size = el => [el.offsetWidth, el.offsetHeight];
                        const visibleControls = [...document.querySelectorAll('button, select, .switch-row')].filter(el => el.offsetWidth);
                        return {
                            scrollWidth: document.documentElement.scrollWidth,
                            board: size(document.getElementById('container')),
                            cells: [...document.querySelectorAll('.card')].map(size),
                            targets: visibleControls.map(size),
                            clipped: [...document.querySelectorAll('h1, h2, .score-label, .setting p, .mode-btn, .button')]
                                .some(el => el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 1)
                        };
                    }""")
                    self.assertEqual(metrics["scrollWidth"], width)
                    self.assertEqual(metrics["board"][0], metrics["board"][1])
                    for cell_width, cell_height in metrics["cells"]:
                        self.assertAlmostEqual(cell_width, cell_height, delta=1)
                    self.assertTrue(all(min(target) >= 44 for target in metrics["targets"]))
                    self.assertFalse(metrics["clipped"])
                    expect(self.page.locator('[id="0"]')).to_have_text("X")
                    expect(self.page.locator(".card.O")).to_have_count(1)

    def test_mobile_touch_and_landscape_scroll(self):
        # Firefox supports touch emulation, but Playwright cannot enable its mobile viewport mode.
        context = self.browser.new_context(
            viewport={"width": 844, "height": 390}, is_mobile=self.engine != "firefox", has_touch=True
        )
        self.addCleanup(context.close)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(error))
        page.goto(self.url)
        page.get_by_role("button", name="Row 1, column 1, empty").tap()
        expect(page.get_by_role("button", name="Row 1, column 1, X")).to_be_visible()
        page.get_by_role("button", name="New round").tap()
        expect(page.get_by_role("button", name="Row 1, column 1, empty")).to_be_visible()
        page.set_viewport_size({"width": 390, "height": 844})
        page.get_by_role("switch", name="Speed mode").tap()
        expect(page.get_by_role("progressbar")).to_be_visible()
        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"), 390)
        self.assertEqual(errors, [])
