// Kierki (Polish Hearts) engine, no DOM: legal moves, trick resolution, scoring, and a heuristic bot.
// Cards are ints 0..51, same convention as the poker engine: rank = c % 13 + 2 (2..14, ace high), suit = floor(c / 13) (0 c, 1 d, 2 h, 3 s).
(function (root) {
    'use strict';
    var HEARTS = 2, SPADES = 3, QS = SPADES * 13 + (12 - 2);              // queen of spades: rank 12, suit 3
    var C2 = 0;                                                          // two of clubs: suit 0, rank 2 -> card 0
    function suitOf(c) { return (c / 13) | 0; }
    function rankOf(c) { return c % 13 + 2; }

    function mulberry(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

    function createGame(names, rng, limit) {
        var G = {
            players: names.map(function (n) { return { name: n, hand: [], collected: [], score: 0 }; }),
            trick: [], leader: -1, toAct: -1, trickNum: 0, handNum: 0, dealer: -1,
            heartsBroken: false, trickDone: false, trickWinner: -1, lastTrick: null, handResult: null,
            phase: 'idle', winners: null, rng: rng || Math.random, limit: limit || 100
        };

        function freshDeck() {
            var d = []; for (var i = 0; i < 52; i++) d.push(i);
            for (var i = d.length - 1; i > 0; i--) { var j = Math.floor(G.rng() * (i + 1)), t = d[i]; d[i] = d[j]; d[j] = t; }
            return d;
        }

        G.newHand = function () {
            G.handNum++; G.dealer = (G.dealer + 1) % G.players.length;
            var deck = freshDeck();
            G.players.forEach(function (p, i) { p.hand = deck.slice(i * 13, i * 13 + 13).sort(function (a, b) { return suitOf(a) - suitOf(b) || rankOf(a) - rankOf(b); }); p.collected = []; });
            G.heartsBroken = false; G.trickNum = 0; G.trick = []; G.trickDone = false; G.trickWinner = -1; G.lastTrick = null; G.handResult = null;
            var lead = 0; G.players.forEach(function (p, i) { if (p.hand.indexOf(C2) >= 0) lead = i; });
            G.leader = lead; G.toAct = lead; G.phase = 'play';
        };

        // legal cards for player i right now (does not require it to be their turn - used by the bot and by the UI to grey out cards)
        G.legal = function (i) {
            var hand = G.players[i].hand;
            if (G.trick.length === 0) {                                 // leading
                if (G.trickNum === 0) return [C2];
                var nonHeart = hand.filter(function (c) { return suitOf(c) !== HEARTS; });
                return (G.heartsBroken || !nonHeart.length) ? hand.slice() : nonHeart;
            }
            var led = suitOf(G.trick[0].card), same = hand.filter(function (c) { return suitOf(c) === led; });
            if (same.length) return same;
            if (G.trickNum === 0) {
                var safe = hand.filter(function (c) { return suitOf(c) !== HEARTS && c !== QS; });
                if (safe.length) return safe;
            }
            return hand.slice();
        };

        G.play = function (i, card) {
            if (i !== G.toAct) throw new Error('not your turn');
            if (G.legal(i).indexOf(card) < 0) throw new Error('illegal card');
            var p = G.players[i]; p.hand.splice(p.hand.indexOf(card), 1);
            G.trick.push({ player: i, card: card });
            if (suitOf(card) === HEARTS) G.heartsBroken = true;
            if (G.trick.length === 4) {
                var led = suitOf(G.trick[0].card), best = -1, win = -1;
                G.trick.forEach(function (t) { if (suitOf(t.card) === led && rankOf(t.card) > best) { best = rankOf(t.card); win = t.player; } });
                G.trickWinner = win; G.trickDone = true; G.toAct = -1;
            } else G.toAct = (i + 1) % G.players.length;
        };

        // after the 4th card of a trick is shown, the UI calls this (once the player has had a moment to see it) to collect it and move on
        G.resolveTrick = function () {
            if (!G.trickDone) return;
            var win = G.trickWinner;
            G.lastTrick = { cards: G.trick.slice(), winner: win };
            G.players[win].collected = G.players[win].collected.concat(G.trick.map(function (t) { return t.card; }));
            G.trick = []; G.trickDone = false; G.trickWinner = -1; G.trickNum++;
            if (G.trickNum === 13) finishHand(); else { G.leader = win; G.toAct = win; }
        };

        function finishHand() {
            var deltas = G.players.map(function (p) {
                var hearts = 0, qs = false;
                p.collected.forEach(function (c) { if (suitOf(c) === HEARTS) hearts++; if (c === QS) qs = true; });
                return hearts + (qs ? 13 : 0);
            });
            var moon = -1; deltas.forEach(function (d, i) { if (d === 26) moon = i; });
            if (moon >= 0) deltas = deltas.map(function (d, i) { return i === moon ? 0 : 26; });
            G.players.forEach(function (p, i) { p.score += deltas[i]; });
            G.handResult = { deltas: deltas, moon: moon };
            G.toAct = -1;
            var over = G.players.some(function (p) { return p.score >= G.limit; });
            G.phase = over ? 'gameover' : 'handEnd';
            if (over) {
                var min = Math.min.apply(null, G.players.map(function (p) { return p.score; }));
                G.winners = G.players.map(function (p, i) { return i; }).filter(function (i) { return G.players[i].score === min; });
            }
        }

        G.newHand();
        return G;
    }

    // ---- bot -----------------------------------------------------------------------------------------------------
    // Heuristic, no card counting: lead from the shortest suit (avoiding hearts and, if avoidable, a lone queen of spades);
    // when following, duck under the current winner with the highest safe card, otherwise win as cheaply as possible;
    // when void, unload the queen of spades first, then the highest heart, then the highest other card.
    function botDecide(G, i, rng) {
        var legal = G.legal(i); if (legal.length === 1) return legal[0];
        var hand = G.players[i].hand;
        function bySuit(cards) { var m = [[], [], [], []]; cards.forEach(function (c) { m[suitOf(c)].push(c); }); return m; }
        if (G.trick.length === 0) {
            var byHand = bySuit(hand), inLegal = bySuit(legal);
            var suits = [0, 1, 2, 3].filter(function (s) { return inLegal[s].length; });
            var opts = suits.filter(function (s) { return !(s === SPADES && hand.indexOf(QS) >= 0); });
            if (!opts.length) opts = suits;
            opts.sort(function (a, b) { return byHand[a].length - byHand[b].length || (rng() - 0.5); });
            var cards = inLegal[opts[0]].slice().sort(function (a, b) { return rankOf(a) - rankOf(b); });
            return cards[0];
        }
        var led = suitOf(G.trick[0].card), curWin = -1;
        G.trick.forEach(function (t) { if (suitOf(t.card) === led && rankOf(t.card) > curWin) curWin = rankOf(t.card); });
        var hasLed = legal.some(function (c) { return suitOf(c) === led; });
        if (hasLed) {
            var under = legal.filter(function (c) { return rankOf(c) < curWin; });
            if (under.length) { under.sort(function (a, b) { return rankOf(b) - rankOf(a); }); return under[0]; }
            var over = legal.slice().sort(function (a, b) { return rankOf(a) - rankOf(b); }); return over[0];
        }
        if (legal.indexOf(QS) >= 0) return QS;
        var hearts = legal.filter(function (c) { return suitOf(c) === HEARTS; });
        if (hearts.length) { hearts.sort(function (a, b) { return rankOf(b) - rankOf(a); }); return hearts[0]; }
        var rest = legal.slice().sort(function (a, b) { return rankOf(b) - rankOf(a); }); return rest[0];
    }

    root.KIERKI = { createGame: createGame, botDecide: botDecide, mulberry: mulberry, suitOf: suitOf, rankOf: rankOf, QS: QS, C2: C2 };
})(typeof window !== 'undefined' ? window : globalThis);
