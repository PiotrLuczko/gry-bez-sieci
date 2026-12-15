// Pasjans: Klondike (1 / 3 cards), FreeCell, Spider (1 / 2 / 4 suits). Touch: tap a card, then tap where it should go.
// A second tap on the selected card sends it to a foundation when that is possible.
(function () {
    'use strict';

    var params = new URLSearchParams(window.location.search);
    var GAME_ID = params.get('game') || 'klondike3';

    function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    var rng = params.get('seed') ? mulberry32(+params.get('seed')) : Math.random;

    var RANKS = 13;
    function isRed(s) { return s === 1 || s === 2; }        // suits: 0 spades, 1 hearts, 2 diamonds, 3 clubs
    var SUIT_CH = ['s', 'h', 'd', 'c'];

    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function fullDeck(suitList, copies) {
        var d = [], id = 0;
        for (var k = 0; k < copies; k++) suitList.forEach(function (s) { for (var r = 1; r <= RANKS; r++) d.push({ id: id++, s: s, r: r, up: false }); });
        return d;
    }
    function last(a) { return a[a.length - 1]; }
    function altDesc(a, b) { return a.r === b.r + 1 && isRed(a.s) !== isRed(b.s); }          // b may sit on a
    function isSeq(pile, i, ok) { for (var k = i; k < pile.length - 1; k++) if (!ok(pile[k], pile[k + 1])) return false; return true; }
    function foundationOK(pile, cards) {
        if (cards.length !== 1) return false;
        var c = cards[0];
        return pile.length ? (last(pile).s === c.s && last(pile).r === c.r - 1) : c.r === 1;
    }
    function names(prefix, n) { var a = []; for (var i = 0; i < n; i++) a.push(prefix + i); return a; }

    // ---------------------------------------------------------------------------------------------------------------
    // Game definitions
    // ---------------------------------------------------------------------------------------------------------------
    function makeKlondike(draw) {
        var F = names('f', 4), T = names('t', 7);
        return {
            name: draw === 3 ? 'Klondike (3 karty)' : 'Klondike (1 karta)', cols: 7, topRow: true,
            piles: ['stock', 'waste'].concat(F, T),
            cellPos: function (p) {                                    // [col, row]
                if (p === 'stock') return [0, 0]; if (p === 'waste') return [1, 0];
                if (p[0] === 'f') return [3 + +p[1], 0]; return [+p[1], 1];
            },
            kind: function (p) { return p === 'stock' ? 'stack' : p === 'waste' ? (draw === 3 ? 'wastefan' : 'stack') : p[0] === 'f' ? 'stack' : 'fan'; },
            isFound: function (p) { return p[0] === 'f'; },
            deal: function () {
                var deck = shuffle(fullDeck([0, 1, 2, 3], 1)), S = { piles: {}, done: 0 };
                this.piles.forEach(function (p) { S.piles[p] = []; });
                for (var i = 0; i < 7; i++) for (var j = 0; j <= i; j++) { var c = deck.pop(); c.up = j === i; S.piles['t' + i].push(c); }
                while (deck.length) S.piles.stock.push(deck.pop());
                return S;
            },
            pickable: function (S, p, i) {
                var pile = S.piles[p];
                if (p === 'stock') return false;
                if (p === 'waste' || p[0] === 'f') return i === pile.length - 1;
                return pile[i].up && isSeq(pile, i, altDesc);
            },
            canDrop: function (S, cards, from, to) {
                var pile = S.piles[to];
                if (to[0] === 'f') return foundationOK(pile, cards);
                if (to[0] !== 't') return false;
                if (!pile.length) return cards[0].r === 13;
                var top = last(pile);
                return top.up && altDesc(top, cards[0]);
            },
            afterMove: function (S, from) {
                if (from[0] === 't') { var t = last(S.piles[from]); if (t && !t.up) t.up = true; }
            },
            stock: function (S) {
                var st = S.piles.stock, w = S.piles.waste, c;
                if (st.length) { for (var i = 0; i < draw && st.length; i++) { c = st.pop(); c.up = true; w.push(c); } return true; }
                if (w.length) { while (w.length) { c = w.pop(); c.up = false; st.push(c); } return true; }
                return false;
            },
            won: function (S) { return F.every(function (f) { return S.piles[f].length === 13; }); }
        };
    }

    function makeFreecell() {
        var C = names('c', 4), F = names('f', 4), T = names('t', 8);
        function maxSeq(S, to) {
            var cells = C.filter(function (c) { return !S.piles[c].length; }).length;
            var cols = T.filter(function (t) { return !S.piles[t].length && t !== to; }).length;
            return (cells + 1) * Math.pow(2, cols);
        }
        return {
            name: 'FreeCell', cols: 8, topRow: true,
            piles: C.concat(F, T),
            cellPos: function (p) { if (p[0] === 'c') return [+p[1], 0]; if (p[0] === 'f') return [4 + +p[1], 0]; return [+p[1], 1]; },
            kind: function (p) { return p[0] === 't' ? 'fan' : 'stack'; },
            isFound: function (p) { return p[0] === 'f'; },
            deal: function () {
                var deck = shuffle(fullDeck([0, 1, 2, 3], 1)), S = { piles: {}, done: 0 };
                this.piles.forEach(function (p) { S.piles[p] = []; });
                deck.forEach(function (c, i) { c.up = true; S.piles['t' + (i % 8)].push(c); });
                return S;
            },
            pickable: function (S, p, i) {
                var pile = S.piles[p];
                if (p[0] === 'f') return false;
                if (p[0] === 'c') return pile.length === 1;
                return isSeq(pile, i, altDesc);
            },
            canDrop: function (S, cards, from, to) {
                var pile = S.piles[to];
                if (to[0] === 'f') return foundationOK(pile, cards);
                if (to[0] === 'c') return !pile.length && cards.length === 1;
                if (cards.length > maxSeq(S, to)) return false;
                if (!pile.length) return true;
                return altDesc(last(pile), cards[0]);
            },
            afterMove: function () { },
            stock: null,
            won: function (S) { return F.every(function (f) { return S.piles[f].length === 13; }); }
        };
    }

    function makeSpider(suits) {
        var T = names('t', 10);
        function complete(S, p) {
            var pile = S.piles[p];
            if (pile.length < 13) return;
            var top = pile.slice(pile.length - 13), s = top[0].s;
            for (var i = 0; i < 13; i++) if (!top[i].up || top[i].s !== s || top[i].r !== 13 - i) return;
            pile.splice(pile.length - 13, 13);
            S.done++;
        }
        function flip(S, p) { var t = last(S.piles[p]); if (t && !t.up) t.up = true; }
        return {
            name: 'Pająk (' + (suits === 1 ? '1 kolor' : suits === 2 ? '2 kolory' : '4 kolory') + ')', cols: 10, topRow: false,
            piles: ['stock'].concat(T),
            cellPos: function (p) { return [+p.slice(1), 0]; },
            kind: function (p) { return p === 'stock' ? 'hidden' : 'fan'; },
            isFound: function () { return false; },
            deal: function () {
                var list = suits === 1 ? [0] : suits === 2 ? [0, 1] : [0, 1, 2, 3];
                var deck = shuffle(fullDeck(list, 8 / list.length)), S = { piles: {}, done: 0 };
                this.piles.forEach(function (p) { S.piles[p] = []; });
                for (var i = 0; i < 10; i++) for (var j = 0; j < (i < 4 ? 6 : 5); j++) { var c = deck.pop(); c.up = false; S.piles['t' + i].push(c); }
                T.forEach(function (t) { last(S.piles[t]).up = true; });
                while (deck.length) S.piles.stock.push(deck.pop());
                return S;
            },
            pickable: function (S, p, i) {
                if (p === 'stock') return false;
                var pile = S.piles[p];
                return pile[i].up && isSeq(pile, i, function (a, b) { return a.s === b.s && a.r === b.r + 1; });
            },
            canDrop: function (S, cards, from, to) {
                if (to === 'stock') return false;
                var pile = S.piles[to];
                return !pile.length || last(pile).r === cards[0].r + 1;
            },
            afterMove: function (S, from, to) { complete(S, to); flip(S, from); flip(S, to); },
            stock: function (S) {
                if (!S.piles.stock.length) return false;
                if (T.some(function (t) { return !S.piles[t].length; })) { toast('Wypełnij puste kolumny, zanim rozdasz karty'); return false; }
                T.forEach(function (t) { var c = S.piles.stock.pop(); c.up = true; S.piles[t].push(c); });
                T.forEach(function (t) { complete(S, t); });
                return true;
            },
            won: function (S) { return S.done === 8; }
        };
    }

    var GAMES = {
        klondike3: makeKlondike(3), klondike1: makeKlondike(1), freecell: makeFreecell(),
        spider1: makeSpider(1), spider2: makeSpider(2), spider4: makeSpider(4)
    };
    var G = GAMES[GAME_ID] || GAMES.klondike3;

    // ---------------------------------------------------------------------------------------------------------------
    // State, undo, moves
    // ---------------------------------------------------------------------------------------------------------------
    var table = document.getElementById('table'), ov = document.getElementById('ov'), toastEl = document.getElementById('toast');
    var S, initialJSON, undoStack = [], sel = null, won = false, moves = 0, els = {}, slots = {}, L = null, where = {};
    var dealBtn = null;

    function clone(x) { return JSON.parse(JSON.stringify(x)); }
    function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.classList.remove('show'); }, 1800); }

    function pushUndo() { undoStack.push(JSON.stringify({ S: S, moves: moves })); if (undoStack.length > 300) undoStack.shift(); }
    function undo() {
        if (!undoStack.length || won) return;
        var snap = JSON.parse(undoStack.pop());
        S = snap.S; moves = snap.moves; sel = null; render(true);
    }

    function newGame(sameDeal) {
        if (sameDeal && initialJSON) S = JSON.parse(initialJSON); else { S = G.deal(); initialJSON = JSON.stringify(S); }
        undoStack = []; sel = null; won = false; moves = 0;
        ov.classList.remove('show');
        buildElements(); layout(); render(true);
    }

    function doMove(from, idx, to) {
        var cards = S.piles[from].slice(idx);
        pushUndo();
        S.piles[from].splice(idx, cards.length);
        cards.forEach(function (c) { S.piles[to].push(c); });
        G.afterMove(S, from, to);
        moves++;
        sel = null;
        render();
        checkWin();
    }

    function checkWin() {
        if (G.won(S)) {
            won = true;
            setTimeout(function () {
                ov.innerHTML = '<div>Brawo! Wygrana w ' + moves + ' ruchach<br><span style="font-size:24px;font-weight:normal">Dotknij, aby zagrać ponownie</span></div>';
                ov.classList.add('show');
            }, 500);
        }
    }

    function tryFoundation(p, idx) {
        var cards = S.piles[p].slice(idx);
        if (cards.length !== 1) return false;
        var fs = G.piles.filter(function (q) { return G.isFound(q); });
        for (var i = 0; i < fs.length; i++) {
            if (fs[i] !== p && G.canDrop(S, cards, p, fs[i])) { doMove(p, idx, fs[i]); return true; }
        }
        return false;
    }

    // ---------------------------------------------------------------------------------------------------------------
    // Layout & rendering
    // ---------------------------------------------------------------------------------------------------------------
    function buildElements() {
        table.innerHTML = ''; els = {}; slots = {};
        G.piles.forEach(function (p) {
            if (G.kind(p) === 'hidden') return;
            var d = document.createElement('div');
            d.className = 'slot' + (G.isFound(p) ? ' found' : '');
            d.setAttribute('data-pile', p);
            table.appendChild(d); slots[p] = d;
        });
        G.piles.forEach(function (p) {
            S.piles[p].forEach(function (c) {
                var img = document.createElement('img');
                img.className = 'card'; img.setAttribute('data-id', c.id); img.draggable = false;
                table.appendChild(img); els[c.id] = img;
            });
        });
    }

    var W = 0, H = 0;
    function layout() {
        W = table.clientWidth; H = table.clientHeight;
        var cols = G.cols, margin = 10, top = 8;
        var wW = Math.floor((W - 2 * margin - (cols - 1) * 8) / cols);
        var hMax = G.topRow ? Math.floor((H - top - 14 - 230) / 2) : Math.floor(H - top - 300);
        var w = Math.max(40, Math.min(wW, Math.floor(hMax * 0.642), 92));
        var h = Math.round(w / 0.642);
        var gapX = cols > 1 ? (W - 2 * margin - cols * w) / (cols - 1) : 0;
        var dpr = window.devicePixelRatio || 1;
        var dirs = [61, 79, 95, 122], dir = dirs[dirs.length - 1];
        for (var i = 0; i < dirs.length; i++) if (dirs[i] >= w * dpr) { dir = dirs[i]; break; }
        L = { w: w, h: h, gapX: gapX, x0: margin, y0: top, y1: G.topRow ? top + h + 14 : top, dir: dir };
        G.piles.forEach(function (p) {
            var s = slots[p]; if (!s) return;
            var pos = base(p);
            s.style.left = pos.x + 'px'; s.style.top = pos.y + 'px'; s.style.width = w + 'px'; s.style.height = h + 'px';
        });
    }

    function base(p) {
        var cp = G.cellPos(p);
        return { x: Math.round(L.x0 + cp[0] * (L.w + L.gapX)), y: cp[1] === 0 ? L.y0 : L.y1 };
    }

    function src(c) { return 'cards/' + L.dir + '/' + (c.up ? SUIT_CH[c.s] + c.r : 'facedown') + '.png'; }

    function render(instant) {
        where = {};
        G.piles.forEach(function (p) {
            var pile = S.piles[p], kind = G.kind(p), n = pile.length, z = 10;
            if (kind === 'hidden') { pile.forEach(function (c) { els[c.id].style.display = 'none'; where[c.id] = { p: p, i: 0 }; }); return; }
            var b = base(p);
            var offs = [];
            if (kind === 'fan') {
                var down = L.h * 0.13, up = L.h * 0.28, total = 0, i;
                for (i = 0; i < n - 1; i++) total += pile[i].up ? up : down;
                var room = H - b.y - L.h - 6, f = total > room && total > 0 ? room / total : 1;
                var y = 0;
                for (i = 0; i < n; i++) { offs.push(y); y += (pile[i].up ? up : down) * f; }
            }
            pile.forEach(function (c, i) {
                var el = els[c.id], x = b.x, y = b.y;
                el.style.display = '';
                if (kind === 'fan') y = b.y + offs[i];
                else if (kind === 'wastefan') { var k = i - (n - 3); x = b.x + (k > 0 ? k * L.w * 0.3 : 0); }
                el.style.left = Math.round(x) + 'px'; el.style.top = Math.round(y) + 'px';
                el.style.width = L.w + 'px'; el.style.height = L.h + 'px';
                el.style.zIndex = z + i;
                var s = src(c); if (el.getAttribute('src') !== s) el.setAttribute('src', s);
                el.classList.toggle('nomove', !!instant);
                el.classList.remove('sel');
                where[c.id] = { p: p, i: i };
            });
        });
        if (sel) {
            var pile = S.piles[sel.p];
            for (var i = sel.i; i < pile.length; i++) els[pile[i].id].classList.add('sel');
        }
        var t = document.querySelector('#kbar .ktitle');
        if (t) t.textContent = G.name + ' · ruchy: ' + moves + (GAME_ID.indexOf('spider') === 0 ? ' · ukończone: ' + S.done + '/8' : '');
        if (dealBtn && S.piles.stock) dealBtn.textContent = 'Rozdaj (' + Math.ceil(S.piles.stock.length / 10) + ')';
        if (instant) requestAnimationFrame(function () { requestAnimationFrame(function () { Object.keys(els).forEach(function (id) { els[id].classList.remove('nomove'); }); }); });
    }

    // ---------------------------------------------------------------------------------------------------------------
    // Input
    // ---------------------------------------------------------------------------------------------------------------
    function tapPile(p) {                       // tap on an empty spot / the pile background
        if (sel) {
            var cards = S.piles[sel.p].slice(sel.i);
            if (sel.p !== p && G.canDrop(S, cards, sel.p, p)) { doMove(sel.p, sel.i, p); return; }
            sel = null; render();
        }
    }

    function tapCard(id) {
        var loc = where[id]; if (!loc) return;
        var pile = S.piles[loc.p];
        if (sel) {
            if (sel.p === loc.p && sel.i === loc.i) {                // second tap on the selection: try the foundation
                var tried = tryFoundation(sel.p, sel.i);
                if (!tried) { sel = null; render(); }
                return;
            }
            var cards = S.piles[sel.p].slice(sel.i);
            if (sel.p !== loc.p && G.canDrop(S, cards, sel.p, loc.p)) { doMove(sel.p, sel.i, loc.p); return; }
        }
        if (G.pickable(S, loc.p, loc.i)) { sel = { p: loc.p, i: loc.i }; render(); }
        else { sel = null; render(); }
    }

    // the stock action mutates S before we can snapshot, so snapshot from the initial JSON of the previous state
    var stockSnapshot = null;
    function beforeStock() { stockSnapshot = JSON.stringify({ S: S, moves: moves }); }
    function pushUndoAfterStock() {
        if (stockSnapshot) { undoStack.push(stockSnapshot); stockSnapshot = null; }
        moves++; sel = null; render(); checkWin();
    }
    function tapStockEmpty() {
        beforeStock();
        if (G.stock && G.stock(S)) pushUndoAfterStock(); else stockSnapshot = null;
    }

    table.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (won) return;
        var card = e.target.closest ? e.target.closest('.card') : null;
        if (card) {
            var id = +card.getAttribute('data-id');
            if (where[id] && where[id].p === 'stock') { tapStockEmpty(); return; }
            tapCard(id); return;
        }
        var slot = e.target.closest ? e.target.closest('.slot') : null;
        if (slot) {
            var p = slot.getAttribute('data-pile');
            if (p === 'stock') { tapStockEmpty(); return; }
            tapPile(p);
        } else { sel = null; render(); }
    });
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); newGame(false); });

    KioskBar.addButton('Cofnij', undo);
    KioskBar.addButton('Od nowa', function () { newGame(true); });
    KioskBar.addButton('Nowa gra', function () { newGame(false); });
    if (G.piles.indexOf('stock') >= 0 && G.kind('stock') === 'hidden') {
        KioskBar.addButton('Rozdaj', function () { tapStockEmpty(); }, function (b) { dealBtn = b; render(); });
    }
    window.addEventListener('resize', function () { layout(); render(true); });

    window.PASJANS = { state: function () { return S; }, def: function () { return G; }, where: function () { return where; } };
    newGame(false);
    window.addEventListener('load', function () { render(); });
})();
