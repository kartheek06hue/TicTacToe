# Tic Tac Toe Game

A simple, interactive two-player Tic Tac Toe game built with HTML, CSS, and JavaScript.

## Features

- Two-player gameplay with alternating turns
- Detects win, loss, or draw conditions
- Allows players to reset the game and start over
- Responsive design for both desktop and mobile devices
- Clean and intuitive user interface

## Technologies Used

- HTML5
- CSS3
- JavaScript (ES6)

## How to Play

1. Open the `index.html` file in a web browser.
2. Players take turns clicking on the grid to place their marks (X or O).
3. The game automatically checks for a winner or a draw after each move.
4. Click the restart button to start a new game.

## Project Structure

/TicTacToe  
├── index.html  
├── style.css  
└── TicTacToe.js  


## Live Demo

[https://kartheek06hue.github.io/TicTacToe/]

## Browser regression tests

From the repository root, run:

```sh
python3 -B -m unittest discover -s tests -v
```

The tests use Python 3.11+, Playwright 1.45+ for Python, and Chromium. They start a local HTTP server automatically. If Chromium is installed somewhere other than `/usr/bin/chromium`, set `CHROMIUM_PATH` to its executable. These tools are only needed for testing.
