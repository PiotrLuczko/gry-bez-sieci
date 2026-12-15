import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGameScripts, seededRandom, SEEDS } from './support/games.mjs';

const { KIERKI } = loadGameScripts('kierki/engine.js');

const PLAYERS = ['Ala', 'Bolek', 'Celina', 'Darek'];
const HEARTS = 2, POINTS_PER_HAND = 26, SCORE_LIMIT = 100;

function newGame(seed) {
    const random = seededRandom(seed);
    return { game: KIERKI.createGame(PLAYERS, random, SCORE_LIMIT), random };
}

// Plays the current hand to its end with bots in every seat, reporting each card as it is played.
function playHand({ game, random }, onCardPlayed = () => {}) {
    while (game.phase === 'play') {
        if (game.trickDone) {
            game.resolveTrick();
            continue;
        }
        const player = game.toAct, hand = game.players[player].hand.slice();
        const card = KIERKI.botDecide(game, player, random);
        onCardPlayed({ player, hand, trick: game.trick.slice(), card });
        game.play(player, card);
    }
}

function playWholeGame(table, onHandEnd = () => {}) {
    for (;;) {
        playHand(table);
        onHandEnd(table.game);
        if (table.game.phase === 'gameover') return table.game;
        table.game.newHand();
    }
}

test('each player is dealt 13 different cards and the deal uses the whole deck', () => {
    const { game } = newGame(SEEDS[0]);

    const dealt = game.players.flatMap((player) => player.hand);

    assert.ok(game.players.every((player) => player.hand.length === 13));
    assert.equal(new Set(dealt).size, 52);
});

test('the holder of the two of clubs leads it to the first trick', () => {
    const { game } = newGame(SEEDS[0]);

    assert.ok(game.players[game.toAct].hand.includes(KIERKI.C2));
    assert.deepEqual(game.legal(game.toAct), [KIERKI.C2]);
});

test('a player who holds the suit that was led follows it', () => {
    for (const seed of SEEDS) {
        playHand(newGame(seed), ({ hand, trick, card }) => {
            if (trick.length === 0) return;
            const ledSuit = KIERKI.suitOf(trick[0].card);
            if (hand.some((held) => KIERKI.suitOf(held) === ledSuit)) assert.equal(KIERKI.suitOf(card), ledSuit, `seed ${seed}`);
        });
    }
});

test('nobody leads a heart before hearts are broken, unless they hold nothing else', () => {
    for (const seed of SEEDS) {
        let heartsBroken = false;
        playHand(newGame(seed), ({ hand, trick, card }) => {
            const leadsAHeart = trick.length === 0 && KIERKI.suitOf(card) === HEARTS;
            if (leadsAHeart && !heartsBroken) assert.ok(hand.every((held) => KIERKI.suitOf(held) === HEARTS), `seed ${seed}`);
            if (KIERKI.suitOf(card) === HEARTS) heartsBroken = true;
        });
    }
});

test('every hand hands out 26 penalty points, or 78 when someone shoots the moon', () => {
    for (const seed of SEEDS) {
        playWholeGame(newGame(seed), (game) => {
            const { deltas, moon } = game.handResult;
            const handedOut = deltas.reduce((sum, points) => sum + points, 0);

            assert.equal(handedOut, moon >= 0 ? 3 * POINTS_PER_HAND : POINTS_PER_HAND, `seed ${seed}, hand ${game.handNum}`);
        });
    }
});

test('the game ends once someone reaches the limit, and the lowest score wins', () => {
    const game = playWholeGame(newGame(SEEDS[0]));
    const scores = game.players.map((player) => player.score);

    assert.ok(Math.max(...scores) >= SCORE_LIMIT);
    assert.deepEqual(game.winners.map((winner) => scores[winner]), game.winners.map(() => Math.min(...scores)));
});

// The last trick of a hand in which player 0 has already taken every heart and the queen of spades.
function lastTrickAfterTakingAllPoints() {
    const { game } = newGame(SEEDS[0]);
    const allHearts = Array.from({ length: 13 }, (_, rank) => HEARTS * 13 + rank);
    const clubs = { ace: 12, king: 11, queen: 10, jack: 9 };
    game.players.forEach((player, index) => { player.collected = []; player.hand = [[clubs.ace, clubs.king, clubs.queen, clubs.jack][index]]; });
    game.players[0].collected = [...allHearts, KIERKI.QS];
    Object.assign(game, { trickNum: 12, trick: [], leader: 0, toAct: 0, heartsBroken: true });
    return game;
}

test('shooting the moon gives 26 points to each of the other players instead', () => {
    const game = lastTrickAfterTakingAllPoints();

    for (let player = 0; player < PLAYERS.length; player++) game.play(player, game.players[player].hand[0]);
    game.resolveTrick();

    assert.deepEqual(game.handResult.deltas, [0, POINTS_PER_HAND, POINTS_PER_HAND, POINTS_PER_HAND]);
});
