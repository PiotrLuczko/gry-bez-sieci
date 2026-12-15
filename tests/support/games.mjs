import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const GAMES_DIRECTORY = new URL('../../games/', import.meta.url);

// The game scripts are plain browser files that register themselves on `window`. node --test runs every test file in a
// process of its own, so the test's global object can play `window` without one game's globals reaching another file.
globalThis.window = globalThis;

export function loadGameScripts(...relativePaths) {
    for (const relativePath of relativePaths) {
        const url = new URL(relativePath, GAMES_DIRECTORY);
        vm.runInThisContext(readFileSync(url, 'utf8'), { filename: fileURLToPath(url) });
    }
    return globalThis;
}

// The same generator the games use, so a failing seed can be replayed in the browser.
export function seededRandom(seed) {
    let state = seed >>> 0;
    return function () {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// For engines that call Math.random themselves.
export function withSeededMathRandom(seed, action) {
    const originalRandom = Math.random;
    Math.random = seededRandom(seed);
    try {
        return action();
    } finally {
        Math.random = originalRandom;
    }
}

export function shuffled(items, random) {
    const copy = items.slice();
    for (let index = copy.length - 1; index > 0; index--) {
        const other = Math.floor(random() * (index + 1));
        [copy[index], copy[other]] = [copy[other], copy[index]];
    }
    return copy;
}

export const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
