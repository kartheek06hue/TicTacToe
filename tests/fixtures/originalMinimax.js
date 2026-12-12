// Historical search from 1fa17c6, kept as a benchmark fixture.
// Its scores are from O's perspective and do not account for depth.
const winner = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

function checkWinForAlgorithm(board, player) {
    for (let i = 0; i < winner.length; i++) {
        const [a, b, c] = winner[i];
        if (board[a] === player && board[b] === player && board[c] === player) {
            return true;
        }
    }
    return false;
}

// Minimax Algorithm
export function minimax(newBoard, player) {
    let availSpots = [];
    for (let i = 0; i < newBoard.length; i++) {
        if (newBoard[i] === 'E') availSpots.push(i);
    }

    if (checkWinForAlgorithm(newBoard, 'X')) {
        return {score: -10};
    } else if (checkWinForAlgorithm(newBoard, 'O')) {
        return {score: 10};
    } else if (availSpots.length === 0) {
        return {score: 0};
    }

    let moves = [];
    for (let i = 0; i < availSpots.length; i++) {
        let move = {};
        move.index = availSpots[i];
        newBoard[availSpots[i]] = player;

        if (player === 'O') {
            let result = minimax(newBoard, 'X');
            move.score = result.score;
        } else {
            let result = minimax(newBoard, 'O');
            move.score = result.score;
        }

        newBoard[availSpots[i]] = 'E';
        moves.push(move);
    }

    let bestMove;
    if (player === 'O') {
        let bestScore = -10000;
        for (let i = 0; i < moves.length; i++) {
            if (moves[i].score > bestScore) {
                bestScore = moves[i].score;
                bestMove = i;
            }
        }
    } else {
        let bestScore = 10000;
        for (let i = 0; i < moves.length; i++) {
            if (moves[i].score < bestScore) {
                bestScore = moves[i].score;
                bestMove = i;
            }
        }
    }
    return moves[bestMove];
}
