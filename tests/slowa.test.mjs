import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGameScripts } from './support/games.mjs';

const { FIVE_LETTER_WORDS, HANG_WORDS } = loadGameScripts('slowne/words.js');

// The 32 letters of the Polish alphabet: exactly the keys of the on-screen keyboard in slowne/keyboard.js (no q, v or x).
const POLISH_WORD = /^[aąbcćdeęfghijklłmnńoóprsśtuwyzźż]+$/u;

function duplicatesIn(words) {
    return words.filter((word, index) => words.indexOf(word) !== index);
}

test('every word in Pięć liter has five letters, all of which can be typed on the on-screen keyboard', () => {
    const misfits = FIVE_LETTER_WORDS.filter((word) => [...word].length !== 5 || !POLISH_WORD.test(word));

    assert.deepEqual(misfits, []);
});

test('no word is listed twice in Pięć liter', () => {
    assert.deepEqual(duplicatesIn(FIVE_LETTER_WORDS), []);
});

test('every hangman category has words, each made only of letters on the on-screen keyboard', () => {
    for (const [category, words] of Object.entries(HANG_WORDS)) {
        assert.ok(words.length > 0, category);
        assert.deepEqual(words.filter((word) => !POLISH_WORD.test(word)), [], category);
    }
});

test('no word is listed twice within a hangman category', () => {
    for (const [category, words] of Object.entries(HANG_WORDS)) assert.deepEqual(duplicatesIn(words), [], category);
});
