import json

from playwright.sync_api import expect

from test_game import GameBrowserCase

KEY = "kartheek06hue/TicTacToe:saved-game"


class PersistenceTest(GameBrowserCase):
    def view(self, name):
        self.click(f'[data-view="{name}"]')

    def saved(self):
        return self.page.evaluate("(key) => JSON.parse(localStorage.getItem(key))", KEY)

    def seed(self, size):
        self.page.evaluate("""async ([key, size]) => {
            const {matchFixture} = await import('./tests/fixtures/matches.js');
            const {createAggregate} = await import('./src/core/statisticsEngine.js');
            const {DEFAULT_PREFERENCES} = await import('./src/config.js');
            const matches = Array.from({length: size}, (_, i) => matchFixture(i, {
                outcome: ['X', 'O', 'draw', 'timeout'][i % 4], time: Date.UTC(2025, 11, 31) + i * 1000
            }));
            localStorage.setItem(key, JSON.stringify({schemaVersion: 1, preferences: DEFAULT_PREFERENCES,
                archivedStatistics: createAggregate(), recentMatches: matches, persistenceMetadata: {progressId: 'initial'}}));
        }""", [KEY, size])
        self.page.reload()

    def reset(self, scope, cancel=False):
        self.click(f'[data-reset="{scope}"]')
        if cancel:
            self.page.keyboard.press("Escape")
        else:
            self.click("#confirm-reset")
        expect(self.page.locator("#reset-dialog")).to_be_hidden()
        expect(self.page.locator(f'[data-reset="{scope}"]')).to_be_focused()

    def test_first_launch_and_empty_states(self):
        self.assertIsNone(self.saved())
        self.view("statistics")
        expect(self.page.get_by_text("Complete a match in this mode to see its outcomes.")).to_be_visible()
        expect(self.page.get_by_text("No retained matches in this mode yet.")).to_be_visible()
        self.view("history")
        expect(self.page.locator("#history-count")).to_have_text("0 of 0 retained matches")
        expect(self.page.locator("#history-empty")).to_contain_text("No completed matches yet")
        self.assertIsNone(self.saved())

    def test_local_results_persist_across_reload_with_detached_boards(self):
        self.play(0, 3, 1, 4, 2)
        self.click("#restart")
        self.play(0, 3, 1, 4, 8, 5)
        self.click("#restart")
        self.play(0, 1, 2, 4, 3, 5, 7, 6, 8)
        self.page.reload()
        self.assertEqual(self.marks(), [""] * 9)
        self.assertEqual(self.page.locator(".score-box span").all_text_contents(), ["1", "1", "1"])
        self.view("history")
        expect(self.page.locator("#history-count")).to_have_text("3 of 3 retained matches")
        self.assertEqual(self.page.locator(".match-heading h4").all_text_contents(), ["Draw", "Player O wins", "Player X wins"])
        board = self.page.locator(".match-record").last
        board.locator("summary").press("Enter")
        expect(board.get_by_role("img")).to_have_accessible_name("Final board. Row 1: X (winning cell), X (winning cell), X (winning cell). Row 2: O, O, empty. Row 3: empty, empty, empty.")
        self.assertEqual(board.locator(".preview-winner").count(), 3)
        self.view("play")
        self.assertEqual(self.marks(), [""] * 9)

    def test_human_and_computer_outcomes_are_recorded(self):
        self.click("#btn-1p")
        self.page.evaluate("Math.random = () => 0")
        self.page.locator("#difficulty").select_option("0")
        for move in (3, 4, 5):
            self.play(move)
            self.page.clock.run_for(500)
        self.page.locator("#difficulty").select_option("1")
        self.click("#restart")
        for move in (0, 1, 3):
            self.play(move)
            self.page.clock.run_for(500)
        records = self.saved()["recentMatches"]
        self.assertEqual([(m["humanOutcome"], m["difficulty"]) for m in records], [("win", "0"), ("loss", "1")])
        self.view("statistics")
        self.page.locator("#statistics-mode").select_option("single-player")
        expect(self.page.locator(".summary-grid")).to_contain_text("50%")
        expect(self.page.get_by_role("heading", name="Difficulty performance")).to_be_visible()
        expect(self.page.get_by_role("list", name="Recent outcomes in chronological order")).to_contain_text("Computer win")

    def test_pending_difficulty_used_only_for_successful_moves_and_can_be_mixed(self):
        self.click("#btn-1p")
        self.page.evaluate("Math.random = () => 0")
        self.play(3)
        self.page.locator("#difficulty").select_option("0")
        self.page.clock.run_for(500)
        self.play(4)
        self.page.locator("#difficulty").select_option("0.25")
        self.page.evaluate("() => { Math.random = (values => () => values.shift() ?? 0)([0.9, 0]); }")
        self.page.clock.run_for(500)
        self.play(5)
        records = self.saved()["recentMatches"]
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["computerLevels"], [0, 0.25])
        self.assertEqual(records[0]["difficulty"], "mixed")

    def test_restored_speed_mode_is_idle_then_a_valid_move_starts_play(self):
        self.click("#btn-1p")
        self.page.locator("#difficulty").select_option("0.25")
        self.page.locator("#theme-select").select_option("theme-cyberpunk")
        self.click("#speed-checkbox")
        self.play(4)
        self.page.reload()
        expect(self.page.locator("body")).to_have_class("theme-cyberpunk")
        expect(self.page.locator("#theme-select")).to_have_value("theme-cyberpunk")
        expect(self.page.locator("#btn-1p")).to_have_attribute("aria-pressed", "true")
        expect(self.page.locator("#difficulty")).to_have_value("0.25")
        expect(self.page.locator("#opponent")).to_be_visible()
        expect(self.page.locator("#speed-checkbox")).to_be_checked()
        expect(self.page.locator("#timer-label")).to_have_text("Make a move or start a new round")
        self.page.clock.run_for(20_000)
        self.assertEqual(self.marks(), [""] * 9)
        self.assertEqual(self.saved()["recentMatches"], [])
        self.play(4)
        self.page.clock.run_for(500)
        expect(self.page.locator("#time-left")).to_have_text("5")
        self.page.clock.run_for(5_000)
        self.assertEqual(self.saved()["recentMatches"][0]["reason"], "timeout")

    def test_timer_and_completion_continue_in_other_views(self):
        self.click("#btn-1p")
        self.click("#speed-checkbox")
        self.view("history")
        self.page.clock.run_for(5_000)
        expect(self.page.locator("#history-count")).to_have_text("1 of 1 retained matches")
        expect(self.page.locator("#match-list")).to_contain_text("Timeout")
        saved = self.saved()["recentMatches"][0]
        self.assertEqual((saved["reason"], saved["difficulty"], saved["moveCount"]), ("timeout", "none", 0))
        self.view("play")
        expect(self.page.locator("#score-O")).to_have_text("1")

    def test_abandoned_round_and_stale_computer_do_not_save_matches(self):
        self.click("#btn-1p")
        self.play(0)
        self.click("#restart")
        self.play(4)
        self.click("#btn-2p")
        self.page.clock.run_for(2_000)
        self.assertEqual(self.marks(), [""] * 9)
        self.assertEqual(self.saved()["recentMatches"], [])

    def test_history_filters_report_matches_and_reset(self):
        self.seed(20)
        self.view("history")
        expect(self.page.locator("#history-count")).to_have_text("20 of 20 retained matches")
        self.assertEqual(self.page.locator(".match-record").count(), 10)
        self.click("#history-next")
        expect(self.page.locator("#history-page")).to_have_text("Page 2 of 2")
        self.page.get_by_label("Outcome", exact=True).select_option("timeout")
        self.page.get_by_label("Pace", exact=True).select_option("speed")
        expect(self.page.locator("#history-count")).to_have_text("5 of 20 retained matches")
        self.page.get_by_label("Mode", exact=True).select_option("single-player")
        expect(self.page.locator("#history-empty")).to_contain_text("No matches fit these filters")
        self.click("#reset-filters")
        expect(self.page.locator("#history-page")).to_have_text("Page 1 of 2")
        expect(self.page.locator("#history-count")).to_have_text("20 of 20 retained matches")

    def test_downloads_contain_actual_records_and_retention(self):
        self.play(0, 3, 1, 4, 2)
        self.view("history")
        with self.page.expect_download() as future:
            self.click("#export-json")
        download = future.value
        self.assertRegex(download.suggested_filename, r"tic-tac-toe-data-\d{4}-\d\d-\d\d.json")
        data = json.loads(download.path().read_text(encoding="utf-8"))
        self.assertEqual(data["retention"]["retained"], 1)
        self.assertEqual(data["lifetimeStatistics"]["local"]["X"], 1)
        self.assertEqual(data["retainedMatches"][0]["board"], list("XXXOOEEEE"))
        with self.page.expect_download() as future:
            self.click("#export-csv")
        download = future.value
        csv = download.path().read_text(encoding="utf-8-sig")
        self.assertTrue(csv.startswith('"Match ID","Completed at (UTC)"'))
        self.assertIn('"local-two-player","","X win","X","win","false","5"', csv)

    def test_keyboard_navigation_filters_and_confirmation_focus(self):
        navigation = self.page.get_by_role("navigation", name="Game views")
        statistics = navigation.get_by_role("button", name="Statistics", exact=True)
        statistics.press("Enter")
        expect(self.page.get_by_role("heading", name="Statistics", exact=True)).to_be_focused()
        self.page.keyboard.press("Tab")
        expect(self.page.get_by_label("Statistics mode")).to_be_focused()
        navigation.get_by_role("button", name="Match history", exact=True).press("Enter")
        expect(self.page.get_by_role("heading", name="Match history", exact=True)).to_be_focused()
        expect(self.page.get_by_label("Difficulty", exact=True)).to_have_accessible_name("Difficulty")
        self.page.get_by_role("button", name="Reset progress", exact=True).press("Enter")
        dialog = self.page.get_by_role("dialog", name="Reset progress?")
        expect(dialog).to_have_accessible_description("This clears the scoreboard, lifetime statistics and match history. An active round will end.")
        expect(dialog.get_by_role("button", name="Cancel")).to_be_focused()
        self.page.keyboard.press("Tab")
        expect(dialog.get_by_role("button", name="Reset progress")).to_be_focused()
        self.page.keyboard.press("Escape")
        expect(self.page.get_by_role("button", name="Reset progress", exact=True)).to_be_focused()

    def test_confirmed_progress_reset_cancels_pending_play_and_preserves_preferences(self):
        self.play(0, 3, 1, 4, 2)
        self.click("#btn-1p")
        self.play(4)
        self.view("history")
        self.reset("progress", cancel=True)
        expect(self.page.locator("#history-count")).to_have_text("1 of 1 retained matches")
        self.reset("progress")
        self.page.clock.run_for(5_500)
        expect(self.page.locator("#history-count")).to_have_text("0 of 0 retained matches")
        self.view("play")
        self.assertEqual(self.marks(), [""] * 9)
        expect(self.page.locator("#score-X")).to_have_text("0")
        expect(self.page.locator("#btn-1p")).to_have_attribute("aria-pressed", "true")

    def test_preference_reset_and_clear_all_are_scoped(self):
        self.play(0, 3, 1, 4, 2)
        self.page.locator("#theme-select").select_option("theme-minimal")
        self.click("#btn-1p")
        self.page.evaluate("localStorage.setItem('another-app', 'preserve')")
        self.view("history")
        self.reset("preferences")
        expect(self.page.locator("#history-count")).to_have_text("1 of 1 retained matches")
        expect(self.page.locator("body")).to_have_class("theme-glass")
        self.view("play")
        self.page.locator("#theme-select").select_option("theme-minimal")
        self.view("history")
        self.reset("all")
        self.assertEqual(self.saved()["recentMatches"], [])
        self.assertEqual(self.saved()["preferences"], {
            "theme": "theme-glass", "mode": "local-two-player", "difficulty": 1, "speedMode": False
        })
        self.assertEqual(self.page.evaluate("localStorage.getItem('another-app')"), "preserve")
        expect(self.page.locator("body")).to_have_class("theme-glass")
        expect(self.page.locator("#history-count")).to_have_text("0 of 0 retained matches")

    def test_clear_all_rejects_a_round_in_a_tab_that_missed_storage_events(self):
        self.play(0, 3, 1, 4, 2)
        other = self.page.context.new_page()
        self.addCleanup(other.close)
        other.on("pageerror", lambda error: self.errors.append(error))
        other.add_init_script(f"""
            // Let the stale tab catch up only when it attempts to save a completed round.
            window.addEventListener('storage', event => {{
                if (event.key === {json.dumps(KEY)}) event.stopImmediatePropagation();
            }});
        """)
        other.goto(self.url)
        for move in (0, 3, 1, 4):
            other.locator(f'[id="{move}"]').click()

        self.view("history")
        self.reset("all")
        self.page.reload()
        self.play(0, 3, 1, 4, 8, 5)
        expect(other.locator('[id="0"]')).to_have_text("X")
        other.locator('[id="2"]').click()

        expect(other.locator("#score-X")).to_have_text("0")
        expect(other.locator("#score-O")).to_have_text("1")
        expect(other.locator("#announce")).to_have_text("Player X's turn")
        self.assertEqual(other.locator(".card").all_text_contents(), [""] * 9)
        self.assertEqual([match["winner"] for match in self.saved()["recentMatches"]], ["O"])

    def test_corrupt_storage_recovers_and_can_be_replaced_on_completion(self):
        self.page.evaluate("(key) => localStorage.setItem(key, '{invalid')", KEY)
        self.page.reload()
        expect(self.page.locator("#storage-status")).to_contain_text("Available progress was recovered")
        self.play(0, 3, 1, 4, 2)
        expect(self.page.locator("#storage-status")).to_be_empty()
        self.assertEqual(self.saved()["recentMatches"][0]["winner"], "X")

    def test_blocked_storage_preserves_in_memory_gameplay_and_reset_feedback(self):
        self.page.add_init_script("""Object.defineProperty(window, 'localStorage', {
            get() { throw new DOMException('Blocked', 'SecurityError'); }
        });""")
        self.page.reload()
        expect(self.page.locator("#storage-status")).to_contain_text("Progress can’t be saved")
        self.play(0, 3, 1, 4, 2)
        expect(self.page.locator("#score-X")).to_have_text("1")
        self.view("history")
        expect(self.page.locator("#history-count")).to_have_text("1 of 1 retained matches")
        self.reset("progress")
        expect(self.page.locator("#reset-feedback")).to_contain_text("for this session only")

    def test_quota_error_preserves_current_session_and_reports_failed_write(self):
        self.page.evaluate("""() => {
            Storage.prototype.setItem = () => {
                throw new DOMException('Test quota exhausted', 'QuotaExceededError');
            };
        }""")
        self.play(0, 3, 1, 4, 2)
        expect(self.page.locator("#score-X")).to_have_text("1")
        expect(self.page.locator("#storage-status")).to_contain_text("Progress can’t be saved")
        self.assertIsNone(self.saved())

    def test_two_tabs_reconcile_progress_and_keep_live_preferences_until_refresh(self):
        other = self.page.context.new_page()
        self.addCleanup(other.close)
        other.on("pageerror", lambda error: self.errors.append(error))
        other.goto(self.url)
        self.page.locator("#theme-select").select_option("theme-minimal")
        self.play(0, 3, 1, 4, 2)
        expect(other.locator("#score-X")).to_have_text("1")
        expect(other.locator("body")).to_have_class("theme-glass")
        other.locator("#theme-select").select_option("theme-arcade")
        other.locator('[id="4"]').click()
        self.view("history")
        self.reset("progress")
        expect(other.locator("#score-X")).to_have_text("0")
        expect(other.locator('[id="4"]')).to_be_empty()
        self.page.reload()
        expect(self.page.locator("body")).to_have_class("theme-arcade")

    def test_two_tabs_sync_scores_without_disturbing_a_live_hint_or_timer(self):
        other = self.page.context.new_page()
        self.addCleanup(other.close)
        other.on("pageerror", lambda error: self.errors.append(error))
        other.goto(self.url)
        self.click("#btn-1p")
        self.page.evaluate("() => { Math.random = () => 0; }")
        self.page.locator("#difficulty").select_option("0.25")
        self.click("#speed-checkbox")
        self.play(0)
        self.page.clock.run_for(2_500)
        hint_button = self.page.locator("#hint-btn")
        hint_button.press("Enter")
        before = self.visible_round()
        hint = self.page.locator(".hint-card")
        hint_note = self.page.locator("#hint-note")
        hint_announcement = self.page.locator("#hint-announcement")
        suggestion = "Suggested move: row 1, column 2."
        expect(hint_note).to_have_text(suggestion)
        self.assertEqual(before["timeLeft"], 3)

        for move in (0, 3, 1, 4, 2):
            other.locator(f'[id="{move}"]').click()
        expect(self.page.locator("#score-X")).to_have_text("1")
        self.assertEqual(self.visible_round(), {**before, "scores": ["1", "0", "0"]})
        expect(self.page.locator("#btn-1p")).to_have_attribute("aria-pressed", "true")
        expect(self.page.locator("#difficulty")).to_have_value("0.25")
        expect(hint).to_have_attribute("id", "1")
        expect(hint).to_have_accessible_description("Suggested move")
        expect(hint_note).to_have_text(suggestion)
        expect(hint_note).to_have_class("has-hint")
        expect(hint_announcement).to_have_text(suggestion)
        expect(hint_button).to_be_focused()

        self.page.clock.run_for(2_999)
        expect(hint).to_have_count(1)
        self.page.clock.run_for(1)
        expect(self.page.locator("#announce")).to_have_text("Time's up! Computer wins!")
        expect(hint).to_have_count(0)
        expect(self.page.locator(".card[aria-description]")).to_have_count(0)
        expect(hint_note).not_to_have_class("has-hint")
        expect(hint_note).to_have_text("Start a new round to use a hint.")
        expect(hint_announcement).to_be_empty()

    def test_full_history_rolls_over_and_dashboard_keeps_lifetime_totals(self):
        self.seed(500)
        self.play(0, 3, 1, 4, 2)
        self.page.reload()
        data = self.saved()
        self.assertEqual(len(data["recentMatches"]), 500)
        self.assertEqual(data["archivedStatistics"]["local"]["X"], 1)
        self.assertEqual(data["recentMatches"][0]["id"], "round-1")
        self.view("statistics")
        expect(self.page.locator(".summary-grid")).to_contain_text("501")
        self.view("history")
        expect(self.page.locator("#history-count")).to_have_text("500 of 500 retained matches")

    def test_analytics_support_reduced_motion_and_visible_focus(self):
        self.page.emulate_media(reduced_motion="reduce")
        self.page.keyboard.press("Tab")
        self.page.keyboard.press("Tab")
        self.page.keyboard.press("Tab")
        expect(self.page.get_by_role("button", name="Statistics", exact=True)).to_be_focused()
        self.page.keyboard.press("Enter")
        heading = self.page.get_by_role("heading", name="Statistics", exact=True)
        self.assertEqual(heading.evaluate("el => getComputedStyle(el).outlineStyle"), "solid")
        self.assertEqual(self.page.locator("#statistics-view .panel").first.evaluate(
            "el => getComputedStyle(el).transitionProperty"), "none")
