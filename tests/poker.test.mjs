import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGameScripts, seededRandom, SEEDS } from './support/games.mjs';

const { POKER } = loadGameScripts('poker/engine.js');

const RANKS = '23456789TJQKA', SUITS = 'cdhs';
const CATEGORY = { highCard: 0, pair: 1, twoPair: 2, trips: 3, straight: 4, flush: 5, fullHouse: 6, quads: 7, straightFlush: 8 };

// 'Ah' -> the engine's card number: rank = card % 13 + 2, suit = floor(card / 13).
function cards(text) {
    return text.split(' ').map(([rank, suit]) => SUITS.indexOf(suit) * 13 + RANKS.indexOf(rank));
}

function categoryOf(text) {
    return POKER.category(POKER.evaluate(cards(text)));
}

function* fiveCardHands() {
    const hand = [0, 0, 0, 0, 0];
    for (hand[0] = 0; hand[0] < 48; hand[0]++)
        for (hand[1] = hand[0] + 1; hand[1] < 49; hand[1]++)
            for (hand[2] = hand[1] + 1; hand[2] < 50; hand[2]++)
                for (hand[3] = hand[2] + 1; hand[3] < 51; hand[3]++)
                    for (hand[4] = hand[3] + 1; hand[4] < 52; hand[4]++) yield hand;
}

function fiveCardSubsets(sevenCards) {
    const subsets = [];
    for (let left = 0; left < 7; left++)
        for (let right = left + 1; right < 7; right++) subsets.push(sevenCards.filter((_, index) => index !== left && index !== right));
    return subsets;
}

test('every one of the 2,598,960 five-card hands falls into the category with the textbook frequency', () => {
    const counted = new Array(9).fill(0);
    for (const hand of fiveCardHands()) counted[POKER.category(POKER.evaluate(hand))]++;

    assert.deepEqual(counted, [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40]);
});

test('a seven-card hand is worth its best five cards', () => {
    const random = seededRandom(SEEDS[0]);
    for (let deal = 0; deal < 5000; deal++) {
        const sevenCards = POKER.freshDeck(random).slice(0, 7);
        const bestOfFive = Math.max(...fiveCardSubsets(sevenCards).map((five) => POKER.evaluate(five)));

        assert.equal(POKER.evaluate(sevenCards), bestOfFive, `cards ${sevenCards}`);
    }
});

test('the ace plays low in the wheel, the lowest straight', () => {
    assert.equal(categoryOf('Ah 2c 3d 4s 5h'), CATEGORY.straight);
    assert.ok(POKER.evaluate(cards('Ah 2c 3d 4s 5h')) < POKER.evaluate(cards('2h 3c 4d 5s 6h')));
});

test('the higher kicker wins between equal pairs', () => {
    assert.ok(POKER.evaluate(cards('Kh Kc 9d 5s 2h')) > POKER.evaluate(cards('Kd Ks 8c 7h 6d')));
});

test('a full house is built from the higher of two sets of three', () => {
    const ninesOverFours = cards('9h 9c 9d 4s 4h 4c 2d');
    const foursFullOfNines = cards('4h 4c 4d 9s 9h Kc 2d');

    assert.ok(POKER.evaluate(ninesOverFours) > POKER.evaluate(foursFullOfNines));
});

test('an ace-high straight flush is named a royal flush', () => {
    assert.equal(POKER.handName(POKER.evaluate(cards('Ts Js Qs Ks As'))), 'Poker królewski');
    assert.equal(POKER.handName(POKER.evaluate(cards('9s Ts Js Qs Ks'))), 'Poker');
});

const BOT_STYLES = [{ tight: 0.4, aggr: 0.5, bluff: 0.3 }, { tight: 0.2, aggr: 0.85, bluff: 0.7 }, { tight: 0.75, aggr: 0.35, bluff: 0.1 }];
const PLAYERS = ['Ala', 'Bolek', 'Celina', 'Darek'], STARTING_STACK = 1000;

function playTournament(seed, onHandPlayed) {
    const random = seededRandom(seed);
    const game = POKER.createGame(PLAYERS, STARTING_STACK, random, 6);
    while (game.newHand()) {
        while (game.toAct >= 0) {
            const decision = POKER.botDecide(game, game.toAct, BOT_STYLES[game.toAct % BOT_STYLES.length], random);
            game.act(game.toAct, decision.type, decision.amount);
        }
        onHandPlayed(game);
    }
    return game;
}

function chipsOnTable(game) {
    return game.players.reduce((sum, player) => sum + player.stack, 0);
}

test('no chips appear or vanish in a tournament played by bots', () => {
    for (const seed of SEEDS.slice(0, 3)) {
        playTournament(seed, (game) => assert.equal(chipsOnTable(game), PLAYERS.length * STARTING_STACK, `seed ${seed}, hand ${game.handNo}`));
    }
});

test('a tournament ends with one player holding every chip', () => {
    const game = playTournament(SEEDS[0], () => {});

    assert.equal(game.street, 'gameover');
    assert.deepEqual(game.players.map((player) => player.stack).filter((stack) => stack > 0), [PLAYERS.length * STARTING_STACK]);
});
