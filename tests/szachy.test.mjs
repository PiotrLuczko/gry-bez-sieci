import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGameScripts } from './support/games.mjs';

const { CHESS } = loadGameScripts('szachy/engine.js');

// Node counts from https://www.chessprogramming.org/Perft_Results; they cover castling, en passant, promotion and pins.
const PERFT_POSITIONS = [
    { name: 'the start position', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', counts: [20, 400, 8902, 197281] },
    { name: 'Kiwipete', fen: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', counts: [48, 2039, 97862] },
    { name: 'position 3', fen: '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', counts: [14, 191, 2812, 43238] },
    { name: 'position 4', fen: 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', counts: [6, 264, 9467] },
    { name: 'position 5', fen: 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', counts: [44, 1486, 62379] },
];

for (const { name, fen, counts } of PERFT_POSITIONS) {
    test(`move generation from ${name} matches the published perft counts`, () => {
        const countedNodes = counts.map((_, index) => CHESS.perft(CHESS.fromFEN(fen), index + 1));

        assert.deepEqual(countedNodes, counts);
    });
}

test('a king in check with no legal move is checkmated, and the side that gave mate wins', () => {
    const afterFoolsMate = CHESS.fromFEN('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3');

    const { over, result, winner } = CHESS.status(afterFoolsMate);

    assert.deepEqual({ over, result, winner }, { over: true, result: 'mat', winner: -1 });
});

test('a king not in check with no legal move is stalemated, which is a draw', () => {
    const blackToMoveAndStuck = CHESS.fromFEN('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');

    const { over, result, winner } = CHESS.status(blackToMoveAndStuck);

    assert.deepEqual({ over, result, winner }, { over: true, result: 'pat', winner: 0 });
});

test('two bare kings are a draw by insufficient material', () => {
    const bareKings = CHESS.fromFEN('8/8/8/4k3/8/8/8/4K3 w - - 0 1');

    assert.equal(CHESS.status(bareKings).result, 'materiał');
});

test('the computer finds a mate in one', () => {
    const backRankMateAvailable = CHESS.fromFEN('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1');

    const move = CHESS.bestMove(backRankMateAvailable, 3, 5000, 0);

    assert.equal(CHESS.toAlg(move.f) + CHESS.toAlg(move.t), 'a1a8');
});
