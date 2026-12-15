// Texas Hold'em engine (no DOM): hand evaluation, no-limit betting with side pots, and a Monte-Carlo based bot.
// Cards are ints 0..51: rank = c % 13 + 2 (2..14, ace high), suit = floor(c / 13) (0 c, 1 d, 2 h, 3 s).
(function (root) {
    'use strict';
    var CAT = ['Wysoka karta', 'Para', 'Dwie pary', 'Trójka', 'Strit', 'Kolor', 'Full', 'Kareta', 'Poker'];
    var B = 15, B2 = B * B, B3 = B2 * B, B4 = B3 * B, B5 = B4 * B;

    function straightHigh(mask) {                                   // highest straight in a rank bit-mask (bit r = rank r), 0 if none
        if (mask & (1 << 14)) mask |= 2;                            // ace also plays low
        for (var hi = 14; hi >= 5; hi--) if (((mask >> (hi - 4)) & 31) === 31) return hi;
        return 0;
    }
    function topBits(mask, n, skip) {                               // n highest ranks in mask, excluding those in `skip` mask
        var out = [];
        for (var r = 14; r >= 2 && out.length < n; r--) if ((mask & (1 << r)) && !(skip & (1 << r))) out.push(r);
        return out;
    }
    function pack(cat, arr) { var s = cat * B5, m = [B4, B3, B2, B, 1]; for (var i = 0; i < 5; i++) s += (arr[i] || 0) * m[i]; return s; }

    function evaluate(cards) {                                      // any number of cards >= 5
        var cnt = new Array(15).fill(0), sm = [0, 0, 0, 0], sc = [0, 0, 0, 0], mask = 0, i, r, s;
        for (i = 0; i < cards.length; i++) { r = cards[i] % 13 + 2; s = (cards[i] / 13) | 0; cnt[r]++; sm[s] |= 1 << r; sc[s]++; mask |= 1 << r; }
        for (s = 0; s < 4; s++) if (sc[s] >= 5) {
            var sf = straightHigh(sm[s]);
            if (sf) return pack(8, [sf]);
            return pack(5, topBits(sm[s], 5, 0));
        }
        var quads = 0, trips = [], pairs = [];
        for (r = 14; r >= 2; r--) { if (cnt[r] === 4) quads = r; else if (cnt[r] === 3) trips.push(r); else if (cnt[r] === 2) pairs.push(r); }
        if (quads) return pack(7, [quads].concat(topBits(mask, 1, 1 << quads)));
        if (trips.length && (trips.length > 1 || pairs.length)) {
            var pr = trips.length > 1 ? Math.max(trips[1], pairs.length ? pairs[0] : 0) : pairs[0];
            return pack(6, [trips[0], pr]);
        }
        var st = straightHigh(mask);
        if (st) return pack(4, [st]);
        if (trips.length) return pack(3, [trips[0]].concat(topBits(mask, 2, 1 << trips[0])));
        if (pairs.length >= 2) return pack(2, [pairs[0], pairs[1]].concat(topBits(mask, 1, (1 << pairs[0]) | (1 << pairs[1]))));
        if (pairs.length) return pack(1, [pairs[0]].concat(topBits(mask, 3, 1 << pairs[0])));
        return pack(0, topBits(mask, 5, 0));
    }
    function category(score) { return Math.floor(score / B5); }
    function handName(score) {
        var c = category(score);
        if (c === 8 && Math.floor(score / B4) % B === 14) return 'Poker królewski';
        return CAT[c];
    }

    // ---- deck / rng --------------------------------------------------------------------------------------------------
    function mulberry(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function shuffle(deck, rng) { for (var i = deck.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = deck[i]; deck[i] = deck[j]; deck[j] = t; } return deck; }
    function freshDeck(rng) { var d = []; for (var i = 0; i < 52; i++) d.push(i); return shuffle(d, rng); }

    // Monte-Carlo win probability (ties count half) of `hole` against `opps` random hands.
    function equity(hole, board, opps, iters, rng) {
        var used = {}, rest = [], i, k;
        hole.concat(board).forEach(function (c) { used[c] = 1; });
        for (i = 0; i < 52; i++) if (!used[i]) rest.push(i);
        var win = 0, need = 5 - board.length, n = rest.length;
        for (var it = 0; it < iters; it++) {
            var draw = need + opps * 2;
            for (i = 0; i < draw; i++) { k = i + Math.floor(rng() * (n - i)); var t = rest[i]; rest[i] = rest[k]; rest[k] = t; }
            var full = board.concat(rest.slice(0, need)), mine = evaluate(hole.concat(full)), best = -1, tied = 1, lose = false;
            for (var o = 0; o < opps; o++) {
                var sc = evaluate([rest[need + o * 2], rest[need + o * 2 + 1]].concat(full));
                if (sc > mine) { lose = true; break; }
                if (sc === mine) tied++;
            }
            if (!lose) win += 1 / tied;
        }
        return win / iters;
    }

    // ---- game --------------------------------------------------------------------------------------------------------
    var BLINDS = [[10, 20], [15, 30], [25, 50], [50, 100], [75, 150], [100, 200], [150, 300], [200, 400], [300, 600], [500, 1000]];

    function createGame(names, stack, rng, handsPerLevel) {
        var G = { players: names.map(function (n) { return { name: n, stack: stack, hole: [], bet: 0, committed: 0, folded: false, allin: false, acted: false, raiseClosed: false, out: false }; }),
            button: -1, board: [], deck: [], street: 'idle', toAct: -1, currentBet: 0, lastRaise: 0, handNo: 0, sb: 10, bb: 20, result: null, log: [], rng: rng || Math.random, hpl: handsPerLevel || 6 };
        var total = stack * names.length;

        function live() { return G.players.filter(function (p) { return !p.out; }); }
        function inHand() { return G.players.filter(function (p) { return !p.out && !p.folded; }); }
        function pot() { var s = 0; G.players.forEach(function (p) { s += p.committed; }); return s; }
        function nextSeat(i, pred) { var n = G.players.length; for (var k = 1; k <= n; k++) { var j = (i + k) % n; if (pred(G.players[j], j)) return j; } return -1; }
        function say(t) { G.log.push(t); }

        function post(i, amt) {
            var p = G.players[i], a = Math.min(amt, p.stack);
            p.stack -= a; p.bet += a; p.committed += a; if (p.stack === 0) p.allin = true;
            return a;
        }

        G.newHand = function () {
            G.players.forEach(function (p) { if (p.stack <= 0) p.out = true; });
            if (live().length < 2) { G.street = 'gameover'; return false; }
            G.handNo++;
            var lvl = Math.min(BLINDS.length - 1, Math.floor((G.handNo - 1) / G.hpl)); G.sb = BLINDS[lvl][0]; G.bb = BLINDS[lvl][1];
            G.players.forEach(function (p) { p.hole = []; p.bet = 0; p.committed = 0; p.folded = p.out; p.allin = false; p.acted = false; p.raiseClosed = false; });
            G.board = []; G.result = null; G.log = [];
            G.button = nextSeat(G.button < 0 ? G.players.length - 1 : G.button, function (p) { return !p.out; });
            G.deck = freshDeck(G.rng);
            for (var r = 0; r < 2; r++) G.players.forEach(function (p) { if (!p.out) p.hole.push(G.deck.pop()); });
            var alive = function (p) { return !p.out; }, sbi, bbi, first;
            if (live().length === 2) { sbi = G.button; bbi = nextSeat(sbi, alive); first = sbi; }
            else { sbi = nextSeat(G.button, alive); bbi = nextSeat(sbi, alive); first = nextSeat(bbi, alive); }
            post(sbi, G.sb); post(bbi, G.bb);
            G.sbi = sbi; G.bbi = bbi;
            G.street = 'preflop'; G.currentBet = G.bb; G.lastRaise = G.bb;
            G.toAct = first;
            if (!needsAction(first)) G.toAct = findNext(first);
            settleRound();
            return true;
        };

        function needsAction(i) { var p = G.players[i]; return !p.out && !p.folded && !p.allin && (!p.acted || p.bet < G.currentBet); }
        function findNext(from) { return nextSeat(from, function (p, j) { return needsAction(j); }); }

        G.actions = function (i) {                               // what player i may do now
            var p = G.players[i], toCall = Math.min(G.currentBet - p.bet, p.stack), a = { fold: toCall > 0, check: toCall === 0, call: toCall, raise: false };
            if (!p.raiseClosed && p.stack > toCall) {
                a.raise = true; a.max = p.bet + p.stack;
                a.min = Math.min(a.max, G.currentBet + G.lastRaise);
            }
            return a;
        };

        G.act = function (i, type, amount) {
            if (i !== G.toAct) throw new Error('not your turn');
            var p = G.players[i], a = G.actions(i);
            if (type === 'fold') { p.folded = true; say(p.name + ' pasuje'); }
            else if (type === 'check') { if (!a.check) throw new Error('cannot check'); p.acted = true; say(p.name + ' czeka'); }
            else if (type === 'call') { var c = post(i, a.call); p.acted = true; say(p.name + (a.call === 0 ? ' czeka' : ' wyrównuje ' + c)); }
            else if (type === 'raise') {
                if (!a.raise) throw new Error('cannot raise');
                var to = Math.max(a.min, Math.min(a.max, Math.round(amount)));
                var full = to - G.currentBet >= G.lastRaise;
                post(i, to - p.bet); p.acted = true;
                say(p.name + (p.allin ? ' idzie all-in ' : G.currentBet === 0 ? ' stawia ' : ' podbija do ') + to);
                if (to > G.currentBet) {
                    if (full) { G.lastRaise = to - G.currentBet; G.players.forEach(function (q, j) { if (j !== i) q.raiseClosed = false; }); }
                    else G.players.forEach(function (q, j) { if (j !== i && q.acted) q.raiseClosed = true; });
                    G.currentBet = to;
                }
            } else throw new Error('bad action');
            G.toAct = findNext(i);
            settleRound();
        };

        function settleRound() {                                 // move on when nobody has to act any more
            if (G.street === 'showdown' || G.street === 'done') return;
            if (inHand().length === 1) { award(false); return; }
            if (G.toAct >= 0 && needsAction(G.toAct)) return;
            G.toAct = findNext(G.toAct >= 0 ? G.toAct : G.button);
            if (G.toAct >= 0) return;
            // betting round finished
            G.players.forEach(function (p) { p.bet = 0; p.acted = false; p.raiseClosed = false; });
            G.currentBet = 0; G.lastRaise = G.bb;
            var canBet = inHand().filter(function (p) { return !p.allin; }).length;
            if (G.street === 'river') { award(true); return; }
            G.street = G.street === 'preflop' ? 'flop' : G.street === 'flop' ? 'turn' : 'river';
            if (G.street === 'flop') { G.deck.pop(); G.board.push(G.deck.pop(), G.deck.pop(), G.deck.pop()); } else { G.deck.pop(); G.board.push(G.deck.pop()); }
            if (canBet < 2) { settleRound(); return; }           // everybody all-in (or one left with chips): run the board out
            G.toAct = nextSeat(G.button, function (p, j) { return needsAction(j); });
            if (G.toAct < 0) settleRound();
        }

        function award(showdown) {
            var contenders = inHand(), pots = [], res = { pots: [], winners: {}, showdown: showdown, hands: {} };
            var levels = [], seen = {};
            G.players.forEach(function (p) { if (p.committed > 0 && !seen[p.committed]) { seen[p.committed] = 1; levels.push(p.committed); } });
            levels.sort(function (x, y) { return x - y; });
            var scores = {};
            if (showdown) contenders.forEach(function (p) { var idx = G.players.indexOf(p); scores[idx] = evaluate(p.hole.concat(G.board)); res.hands[idx] = handName(scores[idx]); });
            var prev = 0;
            levels.forEach(function (L) {
                var amount = 0, elig = [];
                G.players.forEach(function (p, j) { amount += Math.min(p.committed, L) - Math.min(p.committed, prev); if (!p.folded && !p.out && p.committed >= L) elig.push(j); });
                prev = L;
                if (!amount) return;
                if (!elig.length) { var last = res.pots[res.pots.length - 1]; if (last) { last.amount += amount; } return; }
                res.pots.push({ amount: amount, elig: elig });
            });
            res.pots.forEach(function (pt) {
                var winners;
                if (!showdown || pt.elig.length === 1) winners = pt.elig.slice();
                else { var top = Math.max.apply(null, pt.elig.map(function (j) { return scores[j]; })); winners = pt.elig.filter(function (j) { return scores[j] === top; }); }
                // odd chips go to the winner closest to the left of the button
                winners.sort(function (x, y) { return ((x - G.button + 8) % 8) - ((y - G.button + 8) % 8) || x - y; });
                var share = Math.floor(pt.amount / winners.length), extra = pt.amount - share * winners.length;
                winners.forEach(function (j, k) { var g = share + (k < extra ? 1 : 0); G.players[j].stack += g; res.winners[j] = (res.winners[j] || 0) + g; });
                pt.winners = winners;
            });
            G.players.forEach(function (p) { p.bet = 0; });
            G.result = res; G.street = showdown ? 'showdown' : 'done'; G.toAct = -1;
            var chk = 0; G.players.forEach(function (p) { chk += p.stack; });
            if (chk !== total) throw new Error('chips not conserved: ' + chk + ' vs ' + total);
        }

        G.pot = pot;
        G.total = total;
        G.alive = live;
        return G;
    }

    // ---- bot ---------------------------------------------------------------------------------------------------------
    // style: { tight: 0..1 (higher = needs better hands), aggr: 0..1 (higher = raises more), bluff: 0..1 }
    function botDecide(G, i, style, rng) {
        var p = G.players[i], a = G.actions(i), opps = G.players.filter(function (q, j) { return j !== i && !q.folded && !q.out; }).length;
        var iters = G.street === 'preflop' ? 900 : 1200;
        var eq = equity(p.hole, G.board, Math.max(1, opps), iters, rng);
        // random hands are weaker than what people actually continue with, so shade the estimate a little for several opponents
        eq = eq - 0.02 * (opps - 1) + (rng() - 0.5) * 0.06;
        var pot = G.pot(), toCall = a.call, need = toCall / (pot + toCall || 1);
        var nOpp = Math.max(1, opps), fair = 1 / (nOpp + 1);
        var strong = fair + (0.3 + 0.25 * style.tight) * (1 - fair) * 0.8, decent = fair + 0.12 * (1 - fair) + 0.1 * style.tight * (1 - fair);
        function raiseTo(frac) {
            var target = G.currentBet + Math.max(G.lastRaise, Math.round((pot + toCall) * frac));
            target = Math.round(target / 5) * 5;
            return Math.max(a.min, Math.min(a.max, target));
        }
        var bluff = a.raise && rng() < style.bluff * 0.12 && eq > 0.2;
        if (toCall === 0) {
            if (a.raise && (eq > strong || bluff) && rng() < 0.55 + 0.4 * style.aggr) return { type: 'raise', amount: raiseTo(0.45 + 0.4 * rng() + 0.2 * style.aggr) };
            return { type: 'check' };
        }
        var stackShare = toCall / (p.stack + toCall);
        if (eq > strong + 0.08 && a.raise && rng() < 0.35 + 0.55 * style.aggr) return { type: 'raise', amount: raiseTo(0.7 + 0.6 * rng()) };
        if (eq >= need + 0.03 + 0.05 * style.tight * stackShare * 4 || (eq > decent && stackShare < 0.08)) return { type: 'call' };
        if (bluff && stackShare < 0.3) return { type: 'raise', amount: raiseTo(0.8) };
        if (a.fold) return { type: 'fold' };
        return { type: 'check' };
    }

    root.POKER = { evaluate: evaluate, handName: handName, category: category, createGame: createGame, equity: equity, botDecide: botDecide, mulberry: mulberry, shuffle: shuffle, freshDeck: freshDeck, BLINDS: BLINDS };
})(typeof window !== 'undefined' ? window : globalThis);
