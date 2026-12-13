# Application screenshots

Captured in Codex Cloud with Chromium 156.0.8078.79 on the nested `/TicTacToe/` HTTP path. Desktop viewports are 1440×900 and the mobile viewport is 390×844. Captures show the application at 1× device scale with browser chrome omitted. Gameplay uses reproducible moves, and the three seconds shown in speed mode were reached with a controlled browser clock. The images are optimized lossless WebP.

## Gameplay and themes

| Theme              | Screenshot                                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------- |
| Glassmorphism      | ![Navy glass-style game with X and O marks and the game settings at right](_screenshots/glass.webp)           |
| Cyberpunk Neon     | ![Purple neon layout with an Orbitron heading, cyan X marks and magenta O marks](_screenshots/cyberpunk.webp) |
| Retro Arcade       | ![Dark arcade layout with pixel typography and block tiles](_screenshots/arcade.webp)                         |
| Monochrome Minimal | ![Light neutral layout with blue and teal game marks](_screenshots/minimal.webp)                              |

## Mobile, speed mode and victory

![Mobile gameplay showing the three game views, scoreboard, square board and round controls in one narrow column](_screenshots/mobile.webp)

![Speed mode showing a partially played board and three seconds on the turn clock](_screenshots/speed.webp)

![Completed game with Player X's top-row win highlighted and the score incremented](_screenshots/win.webp)

## Statistics and match history

These images use 28 deterministic demonstration matches from the [QA fixture](../tests/fixtures/matches.js) in a fresh browser context on a temporary local origin. The example outcomes and dates are illustrative.

![Single-player Statistics dashboard with win, draw and loss figures from demonstration data](_screenshots/statistics.webp)

![Cropped Difficulty performance section showing outcomes grouped by computer difficulty](_screenshots/difficulty.webp)

![Match history with mode, difficulty, outcome and speed filters above sample completed rounds](_screenshots/history.webp)

![Cropped match card with an expanded read-only final board, highlighted winning cells and outcome details](_screenshots/historical-board.webp)

The screenshots live in a documentation-only directory with an underscore prefix for Jekyll's default static file exclusions. The game requests none of these images. See [Pages publishing scope](production-operations.md#publishing-scope).
