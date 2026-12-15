// Blackjack (Oczko): 6 decks, dealer stands on 17, blackjack pays 3:2, double down allowed. The bankroll is remembered.
(function () {
    'use strict';
    var params = new URLSearchParams(window.location.search);
    function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    var rng = params.get('seed') ? mulberry32(+params.get('seed')) : Math.random;

    var SUIT = ['s', 'h', 'd', 'c'], START = 1000, MIN_BET = 10;
    var bankEl = document.getElementById('bank'), dealerEl = document.getElementById('dealer'), playerEl = document.getElementById('player');
    var msgEl = document.getElementById('msg'), ctl = document.getElementById('controls'), tableEl = document.getElementById('table');

    function loadBank() { try { var v = localStorage.getItem('oczko_bank'); return v === null ? START : Math.max(0, +v); } catch (e) { return START; } }
    function saveBank() { try { localStorage.setItem('oczko_bank', String(bank)); } catch (e) { /* ignore */ } }

    var bank = loadBank(), bet = 0, lastBet = 50, phase = 'bet', shoe = [], player = [], dealer = [], holeUp = false, message = '';

    function newShoe() {
        shoe = [];
        for (var d = 0; d < 6; d++) for (var s = 0; s < 4; s++) for (var r = 1; r <= 13; r++) shoe.push({ s: s, r: r });
        for (var i = shoe.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = shoe[i]; shoe[i] = shoe[j]; shoe[j] = t; }
    }
    function draw() { if (shoe.length < 60) newShoe(); return shoe.pop(); }
    function value(h) {
        var t = 0, aces = 0;
        h.forEach(function (c) { if (c.r === 1) { aces++; t += 11; } else t += Math.min(c.r, 10); });
        while (t > 21 && aces > 0) { t -= 10; aces--; }
        return t;
    }
    function natural(h) { return h.length === 2 && value(h) === 21; }

    // ---- rendering ------------------------------------------------------------------------------------------------
    function cardDir(w) {
        var dpr = window.devicePixelRatio || 1, dirs = [61, 79, 95, 122];
        for (var i = 0; i < dirs.length; i++) if (dirs[i] >= w * dpr) return dirs[i];
        return 122;
    }
    function showHand(el, cards, hideSecond, label) {
        var w = 84, h = Math.round(w / 0.642), dir = cardDir(w), W = tableEl.clientWidth;
        var step = Math.min(w * 0.75, (W - 200 - w) / Math.max(1, cards.length - 1));
        var total = w + step * Math.max(0, cards.length - 1), x0 = Math.round((W - total) / 2);
        el.innerHTML = '';
        var lab = document.createElement('div'); lab.className = 'label'; lab.textContent = label; el.appendChild(lab);
        cards.forEach(function (c, i) {
            var img = document.createElement('img');
            img.src = '../pasjans/cards/' + dir + '/' + (hideSecond && i === 1 ? 'facedown' : SUIT[c.s] + c.r) + '.png';
            img.style.left = Math.round(x0 + i * step) + 'px'; img.style.width = w + 'px'; img.style.height = h + 'px';
            img.draggable = false;
            el.appendChild(img);
        });
    }

    function button(label, cls, fn, disabled) {
        var b = document.createElement('button');
        b.textContent = label; if (cls) b.className = cls; if (disabled) b.disabled = true;
        b.addEventListener('click', fn); ctl.appendChild(b); return b;
    }

    function render() {
        bankEl.innerHTML = 'Żetony: ' + bank + (bet ? '<br>Zakład: ' + bet : '');
        var hide = phase === 'play';
        showHand(dealerEl, dealer, hide, phase === 'bet' || !dealer.length ? 'Krupier' : 'Krupier: ' + (hide ? value([dealer[0]]) : value(dealer)));
        showHand(playerEl, player, false, player.length ? 'Ty: ' + value(player) : 'Ty');
        msgEl.textContent = message;
        ctl.innerHTML = '';
        if (phase === 'bet') {
            if (bank < MIN_BET && !bet) { button('Nowa gra (' + START + ' żetonów)', 'go', resetBank); return; }
            [10, 50, 100, 500].forEach(function (v) { button('+' + v, 'chip', function () { addBet(v); }, bet + v > bank); });
            button('Wyczyść', '', function () { bet = 0; render(); }, !bet);
            button('Rozdaj', 'go', deal, bet < MIN_BET);
        } else if (phase === 'play') {
            button('Dobierz', 'go', hit);
            button('Pas', '', stand);
            button('Podwój', '', doubleDown, !(player.length === 2 && bank >= bet));
        } else {
            button('Następna ręka', 'go', nextHand);
        }
    }

    // ---- game flow ------------------------------------------------------------------------------------------------
    function addBet(v) { if (bet + v <= bank) { bet += v; render(); } }
    function resetBank() { bank = START; saveBank(); bet = 0; message = ''; player = []; dealer = []; render(); }

    function deal() {
        if (bet < MIN_BET || bet > bank) return;
        bank -= bet; lastBet = bet; saveBank();
        player = [draw(), draw()]; dealer = [draw(), draw()]; message = '';
        phase = 'play';
        if (natural(player) || natural(dealer)) { finish(); return; }
        render();
    }
    function hit() { player.push(draw()); if (value(player) >= 21) { value(player) > 21 ? finish() : stand(); } else render(); }
    function doubleDown() { bank -= bet; bet *= 2; saveBank(); player.push(draw()); value(player) > 21 ? finish() : stand(); }
    function stand() { finish(); }

    function finish() {
        phase = 'done';
        var pv = value(player), dv;
        if (pv <= 21 && !natural(player)) { while (value(dealer) < 17) dealer.push(draw()); }
        dv = value(dealer);
        var pn = natural(player), dn = natural(dealer), gain = 0;
        if (pv > 21) message = 'Przegrałeś (fura): −' + bet;
        else if (pn && dn) { gain = bet; message = 'Obaj blackjack: remis'; }
        else if (pn) { gain = Math.floor(bet * 2.5); message = 'Blackjack! +' + (gain - bet); }
        else if (dn) message = 'Krupier ma blackjacka: −' + bet;
        else if (dv > 21) { gain = bet * 2; message = 'Krupier przekroczył 21: wygrywasz +' + bet; }
        else if (pv > dv) { gain = bet * 2; message = 'Wygrałeś! +' + bet; }
        else if (pv === dv) { gain = bet; message = 'Remis'; }
        else message = 'Przegrałeś: −' + bet;
        bank += gain; saveBank();
        render();
    }

    function nextHand() {
        phase = 'bet'; player = []; dealer = []; message = '';
        bet = bank >= lastBet ? lastBet : Math.min(bank, lastBet);
        if (bank < MIN_BET) bet = 0;
        render();
    }

    KioskBar.addButton('Reset żetonów', function () { if (phase !== 'play') resetBank(); });
    window.OCZKO = { state: function () { return { bank: bank, bet: bet, phase: phase, player: player, dealer: dealer, message: message }; } };
    window.addEventListener('resize', render);
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    newShoe(); render();
})();
