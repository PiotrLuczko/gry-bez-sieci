import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGameScripts, seededRandom, shuffled, SEEDS } from './support/games.mjs';

const { JIGSAW } = loadGameScripts('puzzle/jigsaw.js');

const PIECE_WIDTH = 60, PIECE_HEIGHT = 50;

function scatteredPuzzle(seed, cols = 4, rows = 3) {
    const puzzle = JIGSAW.create({ cols, rows, pw: PIECE_WIDTH, ph: PIECE_HEIGHT, seed });
    puzzle.scatter(0, 0, 2000, 2000, seededRandom(seed));
    return puzzle;
}

// Drags the group of `piece` so that it sits `offset` px away from its correct place next to `anchor`, then lets go.
function dropNextTo(puzzle, piece, anchor, offset = 0) {
    const target = { x: anchor.x + (piece.c - anchor.c) * PIECE_WIDTH + offset, y: anchor.y + (piece.r - anchor.r) * PIECE_HEIGHT + offset };
    puzzle.moveGroup(piece.g, target.x - piece.x, target.y - piece.y);
    return puzzle.settle(piece.g);
}

test('a piece dropped close to its place beside a neighbour snaps exactly into place and joins its group', () => {
    const puzzle = scatteredPuzzle(SEEDS[0]);
    const [left, right] = puzzle.pieces;

    const { merged } = dropNextTo(puzzle, right, left, 5);

    assert.equal(merged, 1);
    assert.equal(left.g, right.g);
    assert.deepEqual([right.x - left.x, right.y - left.y], [PIECE_WIDTH, 0]);
});

test('a piece dropped far from its place stays on its own', () => {
    const puzzle = scatteredPuzzle(SEEDS[0]);
    const [left, right] = puzzle.pieces;

    const { merged } = dropNextTo(puzzle, right, left, PIECE_WIDTH);

    assert.equal(merged, 0);
    assert.notEqual(left.g, right.g);
});

test('the puzzle is finished once every piece has been put in place, in any order', () => {
    for (const seed of SEEDS) {
        const puzzle = scatteredPuzzle(seed, 6, 4);
        const order = shuffled(puzzle.pieces, seededRandom(seed));
        const anchor = order[0];

        for (const piece of order.slice(1)) {
            assert.equal(puzzle.solved(), false, `seed ${seed}`);
            dropNextTo(puzzle, piece, anchor);
        }

        assert.equal(puzzle.solved(), true, `seed ${seed}`);
    }
});
