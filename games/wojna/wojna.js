// Wojna (War): each side turns over the top card, the higher one takes both. A tie starts a war: 3 cards face down, 1 face up.
(function () {
    'use strict';
    var params = new URLSearchParams(window.location.search);
    function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    var rng = params.get('seed') ? mulberry32(+params.get('seed')) : Math.random;
    var SUIT = ['s', 'h', 'd', 'c'];

    var tableEl = document.getElementById('table'), cpuEl = document.getElementById('cpu'), meEl = document.getElementById('me');
    var msgEl = document.getElementById('msg'), ctl = document.getElementById('controls'), ov = document.getElementById('ov');

    var mine, theirs, myTable, theirTable, round, auto = false, timer = null, over = false, message = '';
    var autoBtn = null;

    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function rank(c) { return c.r === 1 ? 14 : c.r; }

    function newGame() {
        var deck = [];
        for (var s = 0; s < 4; s++) for (var r = 1; r <= 13; r++) deck.push({ s: s, r: r });
        shuffle(deck);
        mine = deck.slice(0, 26); theirs = deck.slice(26);
        myTable = []; theirTable = []; round = 0; over = false; message = 'Dotknij „Wyłóż karty”';
        ov.classList.remove('show'); setAuto(false);
        render();
    }

    // ---- one step -------------------------------------------------------------------------------------------------
    function step() {
        if (over) return;
        if (myTable.length && theirTable.length && lastResolved) { myTable = []; theirTable = []; lastResolved = false; }
        if (!mine.length || !theirs.length) { finish(); return; }
        round++;
        var pot = [], war = 0, myTop, theirTop;
        myTable = []; theirTable = [];
        // first flip
        myTop = mine.shift(); theirTop = theirs.shift();
        myTable.push({ c: myTop, up: true }); theirTable.push({ c: theirTop, up: true });
        pot.push(myTop, theirTop);
        while (rank(myTop) === rank(theirTop)) {
            war++;
            if (!mine.length || !theirs.length) break;
            // 3 cards face down (fewer if a player runs short, but each keeps one for the face-up card)
            var n = Math.max(0, Math.min(3, mine.length - 1, theirs.length - 1));
            for (var i = 0; i < n; i++) {
                var a = mine.shift(), b = theirs.shift();
                myTable.push({ c: a, up: false }); theirTable.push({ c: b, up: false }); pot.push(a, b);
            }
            myTop = mine.shift(); theirTop = theirs.shift();
            myTable.push({ c: myTop, up: true }); theirTable.push({ c: theirTop, up: true });
            pot.push(myTop, theirTop);
        }
        var winner = rank(myTop) > rank(theirTop) ? 'me' : rank(myTop) < rank(theirTop) ? 'cpu' : (mine.length >= theirs.length ? 'me' : 'cpu');
        shuffle(pot);                                                // shuffled so a game can never loop forever
        (winner === 'me' ? mine : theirs).push.apply(winner === 'me' ? mine : theirs, pot);
        message = (war ? 'WOJNA! ' : '') + (winner === 'me' ? 'Zabierasz karty (+' + pot.length + ')' : 'Komputer zabiera karty (+' + pot.length + ')');
        lastResolved = true;
        render();
        if (!mine.length || !theirs.length || round > 4000) finish();
    }
    var lastResolved = false;

    function finish() {
        over = true; setAuto(false);
        var win = mine.length > theirs.length;
        ov.innerHTML = '<div>' + (win ? 'Wygrałeś wojnę!' : 'Komputer wygrał wojnę') + '<br><span style="font-size:24px;font-weight:normal">Rund: ' + round + ' · dotknij, aby zagrać ponownie</span></div>';
        ov.classList.add('show');
    }

    // ---- rendering ------------------------------------------------------------------------------------------------
    function cardDir(w) {
        var dpr = window.devicePixelRatio || 1, dirs = [61, 79, 95, 122];
        for (var i = 0; i < dirs.length; i++) if (dirs[i] >= w * dpr) return dirs[i];
        return 122;
    }
    function drawRow(el, table, count) {
        var w = 84, h = Math.round(w / 0.642), dir = cardDir(w), W = tableEl.clientWidth;
        el.innerHTML = '';
        var stack = document.createElement('img');                        // the pile it draws from
        stack.src = '../pasjans/cards/' + dir + '/facedown.png';
        stack.style.left = '60px'; stack.style.width = w + 'px'; stack.style.height = h + 'px';
        el.appendChild(stack);
        var cnt = document.createElement('div'); cnt.className = 'count'; cnt.style.left = (60 + w + 10) + 'px'; cnt.textContent = count;
        el.appendChild(cnt);
        var startX = 60 + w + 110, room = W - startX - w - 30;
        var step = Math.min(w * 0.7, room / Math.max(1, table.length - 1));
        table.forEach(function (t, i) {
            var img = document.createElement('img');
            img.src = '../pasjans/cards/' + dir + '/' + (t.up ? SUIT[t.c.s] + t.c.r : 'facedown') + '.png';
            img.style.left = Math.round(startX + i * step) + 'px'; img.style.width = w + 'px'; img.style.height = h + 'px';
            img.draggable = false;
            el.appendChild(img);
        });
    }

    function render() {
        drawRow(cpuEl, theirTable, theirs.length);
        drawRow(meEl, myTable, mine.length);
        msgEl.textContent = message;
        ctl.innerHTML = '';
        var go = document.createElement('button'); go.className = 'go'; go.textContent = 'Wyłóż karty'; go.addEventListener('click', function () { if (!auto) step(); });
        ctl.appendChild(go);
        autoBtn = document.createElement('button'); autoBtn.textContent = auto ? 'Auto: WŁ.' : 'Auto: wył.';
        autoBtn.addEventListener('click', function () { setAuto(!auto); });
        ctl.appendChild(autoBtn);
    }

    function setAuto(on) {
        auto = on; clearInterval(timer);
        if (on) timer = setInterval(step, 650);
        if (autoBtn) autoBtn.textContent = on ? 'Auto: WŁ.' : 'Auto: wył.';
    }

    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); newGame(); });
    KioskBar.addButton('Nowa gra', newGame);
    window.WOJNA = { state: function () { return { mine: mine.length, theirs: theirs.length, round: round, over: over }; }, step: step };
    window.addEventListener('resize', render);
    newGame();
})();
