const {readFileSync} = require('node:fs');
const {join} = require('node:path');

const gameSource = readFileSync(join(__dirname, '..', 'TicTacToe.js'), 'utf8');

// Load the game's own script. These are the only DOM APIs called during setup.
function loadMinimax(source = gameSource, metrics) {
    const document = {getElementById: () => ({addEventListener() {}})};
    const load = new Function('document', 'window', 'metrics', `"use strict";\n${source}\nreturn minimax;`);
    return load(document, {}, metrics);
}

module.exports = {gameSource, loadMinimax};
