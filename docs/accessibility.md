# Accessibility and responsive behavior

The board consists of native buttons with a roving tab stop. Tab and Shift+Tab enter or leave the board, arrow keys move focus within it, and Enter or Space activates a cell. Occupied cells can receive focus but cannot be played again. Cell names include row, column and mark. Visible focus rings identify the active control. The hint includes row and column text and a visual highlight.

Turn status, outcomes, score changes, hints and selected analytics feedback use live regions. Rapid countdown ticks stay outside the turn announcements. Analytics charts have text labels and numbers. Match history has native disclosure controls and labeled read-only final boards. Reset dialogs have a name, description, initial Cancel focus and a return to the triggering control. Styles cover reduced motion and forced colors. The board stays square and the settings move below it as space narrows.

## Automated scope

The Phase 6 [hosted main CI run](https://github.com/kartheek06hue/TicTacToe/actions/runs/49073363060) passed three axe audit scenarios in Chromium, Firefox and WebKit, yielding 192 scans with zero confirmed automated violations. The Phase 7 Cloud rerun used Chromium 156.0.8078.79 and passed all three scenarios and 64 scans, with no axe violations. The suite covers all themes at 390×844 and 1440×900 across representative game states, analytics, resets and storage warnings. Browser regression also covers keyboard play, focus restoration, reduced motion, touch emulation and responsive layout. See [Quality](quality.md#browser-and-accessibility-scope) for its engine and platform scope.

The Cloud axe run returned 285 incomplete contrast node results and 76 incomplete label-content results across scans, counting repeated elements independently. These are manual review entries. Gradient or composited backgrounds prevented automatic contrast resolution in some views. Board-label checks can also be incomplete for symbols. The browser suite confirms row, column and mark names in representative states. That resolves what the browser exposes in those cases and leaves spoken output and voice recognition to dedicated testing.

## Mode switch contrast regression

The initial Phase 7 WebKit audit measured 3.95:1 on the Single player label during a mode change in Glassmorphism. The text color changed immediately while the background was still transitioning. The mode buttons now apply the text and background together and retain their transform transition. The existing browser regression checks both buttons' computed colors immediately after a switch. It reproduced the mismatch before the fix and passed after it. [Initial hosted WebKit audit](https://github.com/kartheek06hue/TicTacToe/actions/runs/49078132536/job/150966871422)

## Cloud spot checks

In Chromium at 1440×900, computed foreground colors and the brightest sampled composited background under each text region gave these ratios in Glassmorphism. The background was sampled with text fill temporarily hidden in a disposable test context.

| Text                            | Calculated contrast |
| ------------------------------- | ------------------: |
| Game settings heading           |             15.40:1 |
| Speed-mode description          |              9.13:1 |
| Hint note                       |              9.23:1 |
| Match-history mode filter label |              9.13:1 |

All four themes passed checks for horizontal overflow in Play, Statistics, Match history and the reset dialog at a 720×450 CSS viewport, equivalent to halving a 1440×900 layout area, and at 390×844 with 20 px root text. These are viewport and text-size simulations. Chromium forced-colors emulation exposed a visible keyboard focus outline and the occupied cell name “Row 1, column 1, X”.

## Manual verification checklist

- Use the keyboard to play a round, pick a hint, change modes, open a final board and cancel a reset. Verify that focus remains visible and returns to the triggering control after the dialog closes.
- Verify representative text contrast with the computed foreground and the rendered, composited background. Repeat for all unresolved theme and state combinations, including focused controls, disabled visual states and overlays.
- Exercise native browser zoom at 200%, larger browser text preferences, narrow widths, touch hardware and system high-contrast settings. The Phase 5 Chromium review included real 200% desktop zoom. [Historical quality evidence](quality.md#historical-performance-and-test-continuity)
- With a dedicated screen reader and supported browser pairing, verify turn, computer thinking, hints, wins, draws, timeout and score announcements. Check reset focus and the final board reading order. Record versions and the announced text. Dedicated screen-reader and speech-input testing remain open.
- Check Safari on macOS and iOS and representative Android hardware. The CI matrix covers pinned Linux Playwright engines and emulated viewports. Axe results are scoped automated evidence and do not establish WCAG conformance.
