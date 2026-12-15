import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGameScripts } from './support/games.mjs';

const { SOKOBAN_LEVELS } = loadGameScripts('sokoban/levels.js');

const STEPS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
const WALL = '#', GOALS = '.*+', BOXES = '$*', PLAYERS = '@+';

function parseLevel(map) {
    const walls = new Set(), goals = new Set(), boxes = new Set(), players = [];
    map.forEach((row, y) => [...row].forEach((tile, x) => {
        const square = `${x},${y}`;
        if (tile === WALL) walls.add(square);
        if (GOALS.includes(tile)) goals.add(square);
        if (BOXES.includes(tile)) boxes.add(square);
        if (PLAYERS.includes(tile)) players.push([x, y]);
    }));
    return { walls, goals, boxes, players };
}

// Replays a solution in the usual notation: a lower-case letter walks, an upper-case letter pushes a box.
function replay(level) {
    const { walls, goals, boxes, players: [[startX, startY]] } = parseLevel(level.map);
    let x = startX, y = startY, pushes = 0;
    for (const [moveNumber, letter] of [...level.sol].entries()) {
        const [dx, dy] = STEPS[letter.toLowerCase()];
        const next = `${x + dx},${y + dy}`, beyond = `${x + 2 * dx},${y + 2 * dy}`;
        const isPush = letter !== letter.toLowerCase();
        if (walls.has(next)) throw new Error(`move ${moveNumber} walks into a wall`);
        if (isPush !== boxes.has(next)) throw new Error(`move ${moveNumber} is marked as ${isPush ? 'a push' : 'a walk'} but is not`);
        if (isPush) {
            if (walls.has(beyond) || boxes.has(beyond)) throw new Error(`move ${moveNumber} pushes a box into something`);
            boxes.delete(next);
            boxes.add(beyond);
            pushes++;
        }
        x += dx;
        y += dy;
    }
    return { pushes, boxesOffGoals: [...boxes].filter((box) => !goals.has(box)) };
}

test('every level has one player and as many goals as boxes', () => {
    for (const [index, level] of SOKOBAN_LEVELS.entries()) {
        const { goals, boxes, players } = parseLevel(level.map);

        assert.equal(players.length, 1, `level ${index + 1}`);
        assert.equal(goals.size, boxes.size, `level ${index + 1}`);
    }
});

test('every stored solution solves its level with the stored number of pushes', () => {
    for (const [index, level] of SOKOBAN_LEVELS.entries()) {
        const { pushes, boxesOffGoals } = replay(level);

        assert.deepEqual(boxesOffGoals, [], `level ${index + 1}`);
        assert.equal(pushes, level.pushes, `level ${index + 1}`);
    }
});

test('no level appears twice', () => {
    const maps = SOKOBAN_LEVELS.map((level) => level.map.join('\n'));

    assert.equal(new Set(maps).size, maps.length);
});
