import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGameScripts, seededRandom, withSeededMathRandom, SEEDS } from './support/games.mjs';

const { PINBALL } = loadGameScripts('pinball/engine.js');

const FRAME = 1 / 60, HALF_AN_HOUR = 30 * 60;
const DRAIN_DEPTH = 40;   // the ball is drained once it falls 30 px below the table, and one physics step moves it at most ~6 px

// Plays one game the way a person would: launch every ball, and either never touch the flippers or press them at random.
// Returns every event the table reported, with the ball's position after each frame.
function playGame(seed, { pressFlippers }) {
    return withSeededMathRandom(seed, () => {
        const random = seededRandom(seed + 1000), table = PINBALL.create(), events = [], positions = [];
        for (let frame = 0; frame < HALF_AN_HOUR / FRAME && !table.over; frame++) {
            if (table.state === 'plunger') table.launch(0.3 + 0.7 * random());
            if (pressFlippers) {
                table.setFlipper('l', random() < 0.5);
                table.setFlipper('r', random() < 0.5);
            }
            table.step(FRAME);
            events.push(...table.events.splice(0).map((event) => event.name));
            positions.push({ x: table.ball.x, y: table.ball.y, score: table.score });
        }
        return { table, events, positions };
    });
}

function savesPerBall(events) {
    const saves = [0];
    for (const event of events) {
        if (event === 'save') saves[saves.length - 1]++;
        if (event === 'drain') saves.push(0);
    }
    return saves;
}

test('the ball stays on the table', () => {
    for (const seed of SEEDS) {
        for (const { x, y } of playGame(seed, { pressFlippers: true }).positions) {
            assert.ok(Number.isFinite(x) && Number.isFinite(y), `seed ${seed}: the ball's position is not a number`);
            assert.ok(x >= 0 && x <= PINBALL.W && y >= 0 && y <= PINBALL.H + DRAIN_DEPTH, `seed ${seed}: ball at ${x}, ${y}`);
        }
    }
});

test('the score never goes down', () => {
    for (const seed of SEEDS) {
        const scores = playGame(seed, { pressFlippers: true }).positions.map((frame) => frame.score);

        scores.slice(1).forEach((score, index) => assert.ok(score >= scores[index], `seed ${seed}: score fell from ${scores[index]} to ${score}`));
    }
});

test('a game played with the flippers ends after the last ball drains', () => {
    for (const seed of SEEDS) assert.ok(playGame(seed, { pressFlippers: true }).table.over, `seed ${seed}`);
});

test('the ball save gives each ball back at most once', () => {
    for (const seed of SEEDS) {
        const { events } = playGame(seed, { pressFlippers: false });

        assert.ok(savesPerBall(events).every((saves) => saves <= 1), `seed ${seed}: saves per ball ${savesPerBall(events)}`);
    }
});

test('a game in which the flippers are never touched still ends', () => {
    for (const seed of SEEDS) assert.ok(playGame(seed, { pressFlippers: false }).table.over, `seed ${seed}`);
});
