// Kierki (Polish Hearts) against three computer players. Avoid taking hearts (1 point each) and the queen of spades (13 points);
// lowest score when someone reaches 100 wins. Taking every heart and the queen in one hand ("strzał") dumps 26 points on everyone else instead.
(function () {
    'use strict';
    var K = window.KIERKI;
    var el = function (id) { return document.getElementById(id); };
    var tableEl = el('table'), scoresEl = el('scores'), msgEl = el('msg'), lastEl = el('lasttrick'), centerEl = el('center'), handEl = el('hand'), resEl = el('handres'), ov = el('ov');
    var seatEl = [null, el('seat1'), el('seat2'), el('seat3')];                        // index 0 (you) has no opponent box, just the hand
    var NAMES = ['Ty', 'Ania', 'Bolek', 'Czesia'];
    var POS = ['bottom', 'left', 'top', 'right'];                                      // trick-slot position for each seat, relative to you
    var SUIT = 'cdhs', SUIT_NAME = ['trefl', 'karo', 'kier', 'pik'];
    var m = /[?&]seed=(\d+)/.exec(location.search), seed = m ? +m[1] : Math.floor(Math.random() * 1e9);
    var rng = K.mulberry(seed), G, timer = null, gameId = 0, fastBots = /[?&]fast=1/.test(location.search);
    var lastCaption = '';

    function cardDir(w) { var dpr = window.devicePixelRatio || 1, dirs = [61, 79, 95, 122]; for (var i = 0; i < dirs.length; i++) if (dirs[i] >= w * dpr) return dirs[i]; return 122; }
    function src(c, w) { var r = K.rankOf(c); return '../pasjans/cards/' + cardDir(w) + '/' + (c < 0 ? 'facedown' : SUIT[K.suitOf(c)] + (r === 14 ? 1 : r)) + '.png'; }
    function mkImg(c, w) { var i = document.createElement('img'); i.src = src(c, w); i.style.width = w + 'px'; i.style.height = Math.round(w / 0.642) + 'px'; i.draggable = false; return i; }

    function newGame() {
        gameId++; clearTimeout(timer); ov.classList.remove('show'); resEl.classList.remove('show'); lastCaption = '';
        G = K.createGame(NAMES, rng, 100);
        render(); step();
    }
    function nextHand() {
        clearTimeout(timer); resEl.classList.remove('show'); lastCaption = '';
        G.newHand(); render(); step();
    }

    // ---- game loop -------------------------------------------------------------------------------------------------
    function step() {
        if (G.phase === 'gameover') { showHandEnd(); return; }
        if (G.trickDone) {
            var id = gameId;
            timer = setTimeout(function () {
                if (id !== gameId) return;
                var winner = G.trickWinner;
                G.resolveTrick(); lastCaption = NAMES[winner] + (winner === 0 ? ' bierzesz' : ' bierze') + ' lewę';
                render();
                if (G.phase === 'handEnd' || G.phase === 'gameover') showHandEnd(); else step();
            }, fastBots ? 40 : 1100);
            return;
        }
        render();
        if (G.toAct === 0) return;                                                    // wait for the human
        var id = gameId, i = G.toAct;
        timer = setTimeout(function () {
            if (id !== gameId) return;
            var card = K.botDecide(G, i, rng);
            G.play(i, card); render(); step();
        }, fastBots ? 20 : 550 + Math.random() * 500);
    }
    function playCard(card) {
        if (G.toAct !== 0 || G.trickDone) return;
        if (G.legal(0).indexOf(card) < 0) return;
        G.play(0, card); render(); step();
    }

    // ---- hand-end / game-over panel ---------------------------------------------------------------------------------
    function showHandEnd() {
        var r = G.handResult, over = G.phase === 'gameover';
        var rows = G.players.map(function (p, i) {
            var cls = (i === 0 ? 'me' : '') + (r.moon === i ? ' moon' : '');
            return '<tr class="' + cls + '"><td>' + p.name + '</td><td>+' + r.deltas[i] + '</td><td>' + p.score + '</td></tr>';
        }).join('');
        var moonMsg = r.moon >= 0 ? '<div class="moonmsg">' + (r.moon === 0 ? 'Zgarnąłeś wszystkie kiery i damę pik!' : NAMES[r.moon] + ' zgarnia wszystkie kiery i damę pik!') + '</div>' : '';
        var html = '<div class="box"><h3>Rozdanie ' + G.handNum + '</h3>' + moonMsg +
            '<table><tr><td></td><td>w tym rozdaniu</td><td>razem</td></tr>' + rows + '</table>' +
            '<button id="bNext">' + (over ? 'Zobacz wynik' : 'Następne rozdanie') + '</button></div>';
        resEl.innerHTML = html; resEl.classList.add('show');
        el('bNext').addEventListener('click', function () { if (over) endGame(); else nextHand(); });
    }
    function endGame() {
        resEl.classList.remove('show');
        var youWin = G.winners.indexOf(0) >= 0;
        var names = G.winners.map(function (i) { return NAMES[i]; }).join(', ');
        var txt = youWin ? (G.winners.length > 1 ? 'Remis, wygrywacie: ' + names : 'Wygrywasz!') : 'Wygrywa: ' + names;
        ov.innerHTML = '<div>' + txt + '<br><span style="font-size:24px;font-weight:normal">Najmniej punktów wygrywa<br>Dotknij, aby zagrać ponownie</span></div>';
        ov.classList.add('show'); render();
    }

    // ---- rendering ----------------------------------------------------------------------------------------------------
    function render() {
        // scoreboard
        scoresEl.innerHTML = G.players.map(function (p, i) {
            var cls = (i === 0 ? 'me' : '') + (G.toAct === i && !G.trickDone ? ' turn' : '') + (p.score >= G.limit - 25 ? ' warn' : '');
            return '<div class="row ' + cls + '"><span>' + p.name + '</span><b>' + p.score + '</b></div>';
        }).join('') + '<div class="hb">' + (G.heartsBroken ? 'Kierki złamane' : 'Kierki nie złamane') + '</div>';
        msgEl.textContent = (G.phase === 'play' && !G.trickDone) ? (G.toAct === 0 ? 'Twoja kolej' : NAMES[G.toAct] + ' myśli…') : '';
        lastEl.textContent = lastCaption;
        // opponent boxes
        for (var i = 1; i < 4; i++) {
            var p = G.players[i], s = seatEl[i];
            s.className = 'seat ' + (i === 2 ? 'top' : i === 1 ? 'side left' : 'side right') + (G.toAct === i && !G.trickDone ? ' turn' : '');
            s.innerHTML = '<div class="nm">' + p.name + '<small>kart: ' + p.hand.length + '</small></div>';
        }
        // trick in the centre: cards currently on the table, or (briefly) the trick that was just taken
        centerEl.innerHTML = '';
        G.trick.forEach(function (t) {
            var pos = POS[t.player], im = mkImg(t.card, 66); im.className = 'tc ' + pos; centerEl.appendChild(im);
        });
        // hand
        renderHand();
    }
    function renderHand() {
        handEl.innerHTML = '';
        var hand = G.players[0].hand.slice().sort(function (a, b) { return K.suitOf(a) - K.suitOf(b) || K.rankOf(a) - K.rankOf(b); });
        if (!hand.length) return;
        var legal = (G.toAct === 0 && !G.trickDone) ? G.legal(0) : [];
        var W = handEl.clientWidth, cw = 66, avail = W - 20;
        var step = hand.length > 1 ? Math.min(cw * 0.62, (avail - cw) / (hand.length - 1)) : 0;
        var totalW = cw + step * (hand.length - 1), x0 = Math.max(10, Math.round((W - totalW) / 2));
        hand.forEach(function (c, k) {
            var im = mkImg(c, cw); im.style.left = Math.round(x0 + k * step) + 'px'; im.style.zIndex = String(k);
            var ok = legal.indexOf(c) >= 0;
            im.className = ok ? 'legal' : 'illegal';
            if (ok) im.addEventListener('pointerdown', function (e) { e.preventDefault(); playCard(c); });
            handEl.appendChild(im);
        });
    }

    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); newGame(); });
    KioskBar.addButton('Nowa gra', newGame);
    window.addEventListener('resize', function () { render(); });
    window.KIERKIUI = { G: function () { return G; }, play: playCard, step: step, seed: seed, newGame: newGame };
    newGame();
})();
