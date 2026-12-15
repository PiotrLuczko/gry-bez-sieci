// Texas Hold'em against three computer players (tournament: everyone starts with 1000, blinds go up).
(function () {
    'use strict';
    var P = window.POKER;
    var el = function (id) { return document.getElementById(id); };
    var boardEl = el('board'), potEl = el('pot'), msgEl = el('msg'), ctl = el('controls'), infoEl = el('info'), ov = el('ov');
    var seatEl = [el('seat0'), el('seat1'), el('seat2'), el('seat3')];
    var NAMES = ['Ty', 'Ania', 'Bolek', 'Czesia'];
    var STYLES = [null, { tight: 0.4, aggr: 0.5, bluff: 0.3 }, { tight: 0.2, aggr: 0.85, bluff: 0.7 }, { tight: 0.75, aggr: 0.35, bluff: 0.1 }];
    var m = /[?&]seed=(\d+)/.exec(location.search), seed = m ? +m[1] : Math.floor(Math.random() * 1e9);
    var rng = P.mulberry(seed), G, raiseAmt = 0, raising = false, timer = null, gameId = 0, fastBots = /[?&]fast=1/.test(location.search), winners = {};
    var SUIT = 'cdhs';

    function cardDir(w) { var dpr = window.devicePixelRatio || 1, dirs = [61, 79, 95, 122]; for (var i = 0; i < dirs.length; i++) if (dirs[i] >= w * dpr) return dirs[i]; return 122; }
    function src(c, w) { var r = c % 13 + 2; return '../pasjans/cards/' + cardDir(w) + '/' + (c < 0 ? 'facedown' : SUIT[Math.floor(c / 13)] + (r === 14 ? 1 : r)) + '.png'; }
    function img(c, w, left, top) {
        var i = document.createElement('img'), h = Math.round(w / 0.642);
        i.src = src(c, w); i.style.width = w + 'px'; i.style.height = h + 'px'; i.style.left = left + 'px'; i.style.top = (top || 0) + 'px'; i.draggable = false; return i;
    }

    function newGame() {
        gameId++; clearTimeout(timer); ov.classList.remove('show');
        G = P.createGame(NAMES, 1000, rng, 6); winners = {};
        nextHand();
    }
    function nextHand() {
        clearTimeout(timer); winners = {}; raising = false;
        if (!G.newHand()) { end(); return; }
        render(); step();
    }
    function end() {
        var youOut = G.players[0].out, txt = youOut ? 'Odpadłeś z turnieju' : 'Wygrałeś turniej!';
        ov.innerHTML = '<div>' + txt + '<br><span style="font-size:24px;font-weight:normal">Dotknij, aby zagrać ponownie</span></div>'; ov.classList.add('show'); render();
    }

    function step() {
        if (G.toAct < 0) { finishHand(); return; }
        render();
        if (G.toAct === 0) return;                                             // wait for the human
        var id = gameId, i = G.toAct, delay = fastBots ? 20 : (G.players[0].folded ? 350 : 800 + Math.random() * 500);
        timer = setTimeout(function () {
            if (id !== gameId) return;
            var d = P.botDecide(G, i, STYLES[i], rng);
            G.act(i, d.type, d.amount); step();
        }, delay);
    }

    function finishHand() {
        var r = G.result; winners = r.winners; render();
        var parts = [];
        Object.keys(r.winners).forEach(function (k) {
            var i = +k; parts.push((i === 0 ? 'Wygrywasz ' : G.players[i].name + ' wygrywa ') + r.winners[k] + (r.showdown && r.hands[i] ? ' (' + r.hands[i] + ')' : ''));
        });
        if (r.showdown && r.hands[0] && !r.winners[0]) parts.push('Twój układ: ' + r.hands[0]);
        msgEl.innerHTML = parts.join('<br>');
        ctl.innerHTML = '';
        var alive = G.players.filter(function (p) { return p.stack > 0; }), over = G.players[0].stack <= 0 || alive.length < 2;
        btn(over ? 'Dalej' : 'Następne rozdanie', 'go', function () { if (over) { G.players.forEach(function (p) { if (p.stack <= 0) p.out = true; }); end(); } else nextHand(); });
    }

    // ---- rendering ---------------------------------------------------------------------------------------------------
    function render() {
        var i, p, s;
        infoEl.innerHTML = 'Rozdanie ' + G.handNo + '<br>Blindy ' + G.sb + ' / ' + G.bb;
        potEl.textContent = G.pot() > 0 ? 'Pula: ' + G.pot() : '';
        boardEl.innerHTML = '';
        var cw = 64, gap = 8, x0 = Math.round((boardEl.clientWidth - (5 * cw + 4 * gap)) / 2);
        for (i = 0; i < 5; i++) {
            if (G.board[i] !== undefined) boardEl.appendChild(img(G.board[i], cw, x0 + i * (cw + gap)));
            else { var slot = document.createElement('div'); slot.style.cssText = 'position:absolute;border:2px dashed rgba(255,255,255,.25);border-radius:6px;box-sizing:border-box;left:' + (x0 + i * (cw + gap)) + 'px;width:' + cw + 'px;height:' + Math.round(cw / 0.642) + 'px'; boardEl.appendChild(slot); }
        }
        var showdown = G.street === 'showdown';
        for (i = 0; i < 4; i++) {
            p = G.players[i]; s = seatEl[i];
            s.className = 'seat' + (i === 0 ? ' me' : '') + (p.folded && !p.out ? ' folded' : '') + (G.toAct === i ? ' turn' : '') + (winners[i] ? ' win' : '') + (p.out ? ' folded' : '');
            var status = p.out ? 'odpadł' : p.folded ? 'pas' : p.allin ? 'ALL-IN' : '';
            var bet = p.bet > 0 && !winners[i] ? 'Stawka: ' + p.bet : '';
            s.innerHTML = '<div class="nm">' + p.name + (G.button === i && !p.out ? '<span class="dealer">D</span>' : '') + '<small>' + (p.out ? '' : 'Żetony: ' + p.stack) + '</small><small>' + (status || bet) + (winners[i] ? ' +' + winners[i] : '') + '</small></div>' + '<div class="cards"></div>';
            var cards = s.querySelector('.cards');
            if (p.out || (p.folded && i !== 0 && G.street !== 'showdown') || !p.hole.length) { if (!(i === 0 && p.hole.length && !p.out)) continue; }
            if (i === 0) { cards.appendChild(img(p.hole[0], 84, 0, 0)); cards.appendChild(img(p.hole[1], 84, 92, 0)); }
            else if (showdown && !p.folded) { cards.appendChild(img(p.hole[0], 46, 8, 0)); cards.appendChild(img(p.hole[1], 46, 58, 0)); }
            else if (!p.folded) { cards.appendChild(img(-1, 46, 8, 0)); cards.appendChild(img(-1, 46, 58, 0)); }
        }
        if (G.toAct === 0) controls(); else if (G.toAct >= 0) ctl.innerHTML = '';
        if (G.toAct >= 0) { var last = G.log.slice(-2); msgEl.innerHTML = last.join('<br>'); }
    }

    function btn(label, cls, fn) { var b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.addEventListener('click', fn); ctl.appendChild(b); return b; }
    function act(type, amount) { raising = false; G.act(0, type, amount); step(); }

    function controls() {
        ctl.innerHTML = '';
        var a = G.actions(0), pot = G.pot();
        if (raising && a.raise) {
            raiseAmt = Math.max(a.min, Math.min(a.max, raiseAmt));
            btn('◀ Wstecz', 'small', function () { raising = false; controls(); });
            btn('−', 'small', function () { raiseAmt = Math.max(a.min, raiseAmt - G.bb); controls(); });
            var lab = document.createElement('div'); lab.className = 'amt'; lab.textContent = raiseAmt >= a.max ? 'All-in ' + a.max : raiseAmt; ctl.appendChild(lab);
            btn('+', 'small', function () { raiseAmt = Math.min(a.max, raiseAmt + G.bb); controls(); });
            btn('½ puli', 'small gold', function () { raiseAmt = G.currentBet + Math.round((pot + a.call) / 2 / 5) * 5; controls(); });
            btn('Pula', 'small gold', function () { raiseAmt = G.currentBet + pot + a.call; controls(); });
            btn('All-in', 'small gold', function () { raiseAmt = a.max; controls(); });
            btn(G.currentBet === 0 ? 'Postaw' : 'Podbij', 'go', function () { act('raise', raiseAmt); });
            return;
        }
        if (a.fold) btn('Pas', 'red', function () { act('fold'); });
        if (a.check) btn('Czekaj', '', function () { act('check'); });
        else btn('Wyrównaj ' + a.call + (a.call >= G.players[0].stack ? ' (all-in)' : ''), 'go', function () { act('call'); });
        if (a.raise) btn(G.currentBet === 0 ? 'Postaw…' : 'Podbij…', 'gold', function () { raising = true; raiseAmt = a.min; controls(); });
    }

    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); newGame(); });
    KioskBar.addButton('Nowa gra', newGame);
    window.POKERUI = { G: function () { return G; }, act: act, step: step, seed: seed };
    newGame();
})();
