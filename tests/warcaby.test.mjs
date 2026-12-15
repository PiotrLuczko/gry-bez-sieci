import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGameScripts } from './support/games.mjs';

const { DRAUGHTS } = loadGameScripts('warcaby/engine.js');

const WHITE = 1, WHITE_MAN = 1, BLACK_MAN = -1;
const RUSSIAN = DRAUGHTS.rulesFor(8);
const POLISH = DRAUGHTS.rulesFor(10);

function perftCounts(rules, depth) {
    const start = DRAUGHTS.initial(rules);
    return Array.from({ length: depth }, (_, index) => DRAUGHTS.perft(start, WHITE, index + 1, rules));
}

function boardWith(rules, pieces) {
    const board = new Array(rules.n * rules.n).fill(0);
    for (const [x, y, piece] of pieces) board[y * rules.n + x] = piece;
    return board;
}

function capturedCounts(moves) {
    return moves.map((move) => move.caps.length).sort();
}

// Node counts as published on the World Draughts Forum: Russian draughts in https://damforum.nl/viewtopic.php?t=2498,
// international draughts (Ed Gilbert, BikDam) in https://damforum.nl/viewtopic.php?p=64993.
test('move generation from the Russian start position matches the published perft counts', () => {
    assert.deepEqual(perftCounts(RUSSIAN, 7), [7, 49, 302, 1469, 7482, 37986, 190146]);
});

test('move generation from the Polish (international) start position matches the published perft counts', () => {
    assert.deepEqual(perftCounts(POLISH, 6), [9, 81, 658, 4265, 27117, 167140]);
});

// A white man at (3, 6) can take one black man to the left, or two to the right.
const SHORT_OR_LONG_CAPTURE = [[3, 6, WHITE_MAN], [2, 5, BLACK_MAN], [4, 5, BLACK_MAN], [6, 3, BLACK_MAN]];

test('in Russian draughts the player may choose a shorter capture', () => {
    const board = boardWith(RUSSIAN, SHORT_OR_LONG_CAPTURE);

    assert.deepEqual(capturedCounts(DRAUGHTS.genMoves(board, WHITE, RUSSIAN)), [1, 2]);
});

test('in Polish draughts the capture that takes the most pieces is mandatory', () => {
    const board = boardWith(POLISH, SHORT_OR_LONG_CAPTURE);

    assert.deepEqual(capturedCounts(DRAUGHTS.genMoves(board, WHITE, POLISH)), [2]);
});

test('a capture is mandatory, so no quiet move is offered while one exists', () => {
    const board = boardWith(RUSSIAN, [[3, 6, WHITE_MAN], [4, 5, BLACK_MAN], [0, 7, WHITE_MAN]]);

    assert.deepEqual(capturedCounts(DRAUGHTS.genMoves(board, WHITE, RUSSIAN)), [1]);
});

// A white man at (1, 2) jumps onto the last row at (3, 0); a second black man waits at (5, 2), out of a man's reach.
const PROMOTION_IN_THE_MIDDLE = [[1, 2, WHITE_MAN], [2, 1, BLACK_MAN], [5, 2, BLACK_MAN]];

test('in Russian draughts a man crowned in the middle of a capture goes on capturing as a king', () => {
    const board = boardWith(RUSSIAN, PROMOTION_IN_THE_MIDDLE);

    const moves = DRAUGHTS.genMoves(board, WHITE, RUSSIAN);

    assert.ok(moves.length > 0);
    assert.ok(moves.every((move) => move.caps.length === 2 && move.king));
});

test('in Polish draughts a man reaching the last row in the middle of a capture does not go on as a king', () => {
    const board = boardWith(POLISH, PROMOTION_IN_THE_MIDDLE);

    assert.deepEqual(capturedCounts(DRAUGHTS.genMoves(board, WHITE, POLISH)), [1]);
});
