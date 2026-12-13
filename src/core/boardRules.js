const winningLines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6]
];

export function otherPlayer(player) {
    return player === 'X' ? 'O' : 'X';
}

function matchesLine(board, player, [a, b, c]) {
    return board[a] === player && board[b] === player && board[c] === player;
}

export function hasWinningLine(board, player) {
    for (let i = 0; i < winningLines.length; i++) {
        if (matchesLine(board, player, winningLines[i])) return true;
    }
    return false;
}

export function getWinningCells(board, player) {
    const cells = new Set();
    for (const line of winningLines) {
        if (matchesLine(board, player, line)) {
            for (const index of line) cells.add(index);
        }
    }
    return [...cells];
}
