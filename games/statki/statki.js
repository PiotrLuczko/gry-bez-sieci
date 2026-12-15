// Statki (Battleship, the paper version): 10x10, fleet 1x4, 2x3, 3x2, 4x1, ships never touch (not even diagonally).
// A hit lets you shoot again. Sinking a ship marks the water around it. You place your fleet, then the computer and you take turns.
(function () {
    'use strict';
    var params = new URLSearchParams(window.location.search);
    function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    var rng = params.get('seed') ? mulberry32(+params.get('seed')) : Math.random;
    function rnd(n) { return Math.floor(rng() * n); }

    var N = 10, FLEET = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1], AI_DELAY = params.get('fast') ? 30 : 650;
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), tableEl = document.getElementById('table');
    var ctl = document.getElementById('controls'), ov = document.getElementById('ov'), toastEl = document.getElementById('toast');
    var mine, theirs, phase = 'place', horiz = true, L = null, ai = { hits: [] }, msg = '', aiTimer = null;

    function toast(m) { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.classList.remove('show'); }, 1500); }
    function idx(x, y) { return y * N + x; }
    function inb(x, y) { return x >= 0 && y >= 0 && x < N && y < N; }

    // ---- boards --------------------------------------------------------------------------------------------------
    function newBoard() { var c = []; for (var i = 0; i < N * N; i++) c.push({ s: -1, shot: false }); return { ships: [], cell: c }; }
    function canPlace(b, cells) {
        for (var i = 0; i < cells.length; i++) {
            var x = cells[i][0], y = cells[i][1];
            if (!inb(x, y)) return false;
            for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) if (inb(x + dx, y + dy) && b.cell[idx(x + dx, y + dy)].s >= 0) return false;
        }
        return true;
    }
    function place(b, cells) { var id = b.ships.length; b.ships.push({ cells: cells, hits: 0, sunk: false }); cells.forEach(function (c) { b.cell[idx(c[0], c[1])].s = id; }); }
    function shipCells(x, y, size, h) { var a = []; for (var i = 0; i < size; i++) a.push(h ? [x + i, y] : [x, y + i]); return a; }
    function randomFleet(b) {
        for (var restart = 0; restart < 50; restart++) {
            b.ships = []; b.cell.forEach(function (c) { c.s = -1; });
            var ok = true;
            for (var f = 0; f < FLEET.length && ok; f++) {
                var placed = false;
                for (var t = 0; t < 400 && !placed; t++) {
                    var h = rng() < 0.5, cells = shipCells(rnd(N), rnd(N), FLEET[f], h);
                    if (canPlace(b, cells)) { place(b, cells); placed = true; }
                }
                ok = placed;
            }
            if (ok) return;
        }
    }
    function fire(b, x, y) {
        var c = b.cell[idx(x, y)];
        if (c.shot) return null;
        c.shot = true;
        if (c.s < 0) return { res: 'miss' };
        var ship = b.ships[c.s]; ship.hits++;
        if (ship.hits < ship.cells.length) return { res: 'hit', ship: ship };
        ship.sunk = true;
        ship.cells.forEach(function (p) { for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) if (inb(p[0] + dx, p[1] + dy)) b.cell[idx(p[0] + dx, p[1] + dy)].shot = true; });
        return { res: 'sunk', ship: ship };
    }
    function allSunk(b) { return b.ships.length === FLEET.length && b.ships.every(function (s) { return s.sunk; }); }

    // ---- computer opponent ---------------------------------------------------------------------------------------
    function aiPick() {
        var cands = [], hs = ai.hits, i, x, y;
        function ok(px, py) { return inb(px, py) && !mine.cell[idx(px, py)].shot; }
        if (hs.length >= 2) {
            var horizontal = hs[0][1] === hs[1][1];
            var xs = hs.map(function (p) { return p[0]; }), ys = hs.map(function (p) { return p[1]; });
            var e = horizontal ? [[Math.min.apply(null, xs) - 1, hs[0][1]], [Math.max.apply(null, xs) + 1, hs[0][1]]] : [[hs[0][0], Math.min.apply(null, ys) - 1], [hs[0][0], Math.max.apply(null, ys) + 1]];
            e.forEach(function (p) { if (ok(p[0], p[1])) cands.push(p); });
        }
        if (!cands.length && hs.length) {
            hs.forEach(function (p) { [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { if (ok(p[0] + d[0], p[1] + d[1])) cands.push([p[0] + d[0], p[1] + d[1]]); }); });
        }
        if (cands.length) return cands[rnd(cands.length)];
        var maxLeft = 0; mine.ships.forEach(function (s) { if (!s.sunk) maxLeft = Math.max(maxLeft, s.cells.length); });
        var all = [], parity = [];
        for (y = 0; y < N; y++) for (x = 0; x < N; x++) if (ok(x, y)) { all.push([x, y]); if ((x + y) % 2 === 0) parity.push([x, y]); }
        var pool = maxLeft >= 2 && parity.length ? parity : all;
        return pool[rnd(pool.length)];
    }

    function aiTurn() {
        if (phase !== 'ai') return;
        var p = aiPick(); if (!p) return;
        var r = fire(mine, p[0], p[1]);
        if (r.res === 'hit') ai.hits.push(p);
        if (r.res === 'sunk') ai.hits = [];
        msg = r.res === 'miss' ? 'Komputer pudłuje: twoja kolej' : r.res === 'hit' ? 'Komputer trafia i strzela dalej…' : 'Komputer zatopił twój statek!';
        draw();
        if (allSunk(mine)) { finish(false); return; }
        if (r.res === 'miss') { phase = 'play'; draw(); return; }
        aiTimer = setTimeout(aiTurn, AI_DELAY);
    }

    // ---- flow ----------------------------------------------------------------------------------------------------
    function newGame() {
        clearTimeout(aiTimer);
        mine = newBoard(); theirs = newBoard(); randomFleet(theirs);
        phase = 'place'; horiz = true; ai = { hits: [] }; msg = ''; ov.classList.remove('show');
        layout(); buildControls(); draw();
    }
    function finish(win) {
        phase = 'over'; buildControls(); draw();
        setTimeout(function () {
            ov.innerHTML = '<div>' + (win ? 'Wygrałeś! Zatopiłeś całą flotę' : 'Komputer zatopił twoją flotę') + '<br><span style="font-size:24px;font-weight:normal">Dotknij, aby zagrać ponownie</span></div>';
            ov.classList.add('show');
        }, 700);
    }
    function startBattle() { if (mine.ships.length !== FLEET.length) return; phase = 'play'; msg = 'Twoja kolej: dotknij pole na planszy komputera'; buildControls(); layout(); draw(); }

    function button(label, cls, fn, disabled) { var b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; if (disabled) b.disabled = true; b.addEventListener('click', fn); ctl.appendChild(b); }
    function buildControls() {
        ctl.innerHTML = '';
        if (phase !== 'place') return;
        var done = mine.ships.length === FLEET.length;
        button(horiz ? 'Kierunek: poziomo' : 'Kierunek: pionowo', '', function () { horiz = !horiz; buildControls(); draw(); }, done);
        button('Ustaw losowo', '', function () { randomFleet(mine); buildControls(); draw(); });
        button('Cofnij statek', '', function () { var s = mine.ships.pop(); if (s) s.cells.forEach(function (c) { mine.cell[idx(c[0], c[1])].s = -1; }); buildControls(); draw(); }, !mine.ships.length);
        button('Zaczynamy!', 'go', startBattle, !done);
    }

    // ---- layout & drawing ----------------------------------------------------------------------------------------
    function layout() {
        var dpr = window.devicePixelRatio || 1, W = tableEl.clientWidth, H = tableEl.clientHeight;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        var big = Math.min(46, Math.floor((H - 80) / N)), small = Math.min(30, Math.floor(big * 0.66));
        if (phase === 'place') L = { dpr: dpr, W: W, H: H, own: { x: 40, y: 54, c: big }, enemy: null };
        else L = { dpr: dpr, W: W, H: H, own: { x: Math.round((W - (small * N + 40 + big * N)) / 2), y: 96, c: small }, enemy: { x: 0, y: 54, c: big } };
        if (L.enemy) L.enemy.x = L.own.x + small * N + 40;
    }

    function drawBoard(c, b, o, showShips, label) {
        var s = o.c, x, y;
        c.fillStyle = '#9bb0c8'; c.font = 'bold 20px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
        c.fillText(label, o.x, o.y - 10);
        c.fillStyle = '#1f5f8b'; c.fillRect(o.x, o.y, N * s, N * s);
        for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
            var cell = b.cell[idx(x, y)], px = o.x + x * s, py = o.y + y * s, ship = cell.s >= 0 ? b.ships[cell.s] : null;
            c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 1; c.strokeRect(px + .5, py + .5, s, s);
            if (ship && (showShips || ship.sunk)) { c.fillStyle = ship.sunk ? '#7f2a2a' : '#b0bec5'; c.fillRect(px + 2, py + 2, s - 4, s - 4); }
            if (cell.shot) {
                if (ship) {
                    c.strokeStyle = '#ff5252'; c.lineWidth = Math.max(2, s * 0.09); c.beginPath();
                    c.moveTo(px + s * 0.2, py + s * 0.2); c.lineTo(px + s * 0.8, py + s * 0.8); c.moveTo(px + s * 0.8, py + s * 0.2); c.lineTo(px + s * 0.2, py + s * 0.8); c.stroke();
                } else { c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(px + s / 2, py + s / 2, Math.max(2.5, s * 0.1), 0, 6.2832); c.fill(); }
            }
        }
        c.strokeStyle = '#cfd8dc'; c.lineWidth = 2; c.strokeRect(o.x, o.y, N * s, N * s);
    }

    function draw() {
        if (!L) return;
        var c = ctx; c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
        c.fillStyle = '#16202b'; c.fillRect(0, 0, L.W, L.H);
        drawBoard(c, mine, L.own, true, 'Twoje statki');
        if (L.enemy) drawBoard(c, theirs, L.enemy, phase === 'over', 'Statki komputera');
        c.textAlign = 'left'; c.fillStyle = '#ffe082'; c.font = 'bold 22px sans-serif';
        if (phase === 'place') {
            var n = mine.ships.length;
            c.fillText(n < FLEET.length ? 'Ustaw statek: ' + FLEET[n] + '-masztowiec (' + (horiz ? 'poziomo' : 'pionowo') + ')' : 'Flota gotowa: dotknij „Zaczynamy!”', L.own.x + L.own.c * N + 24, 100);
            c.fillStyle = '#9bb0c8'; c.font = '18px sans-serif';
            c.fillText('Dotknij pole, w którym ma być początek statku.', L.own.x + L.own.c * N + 24, 126);
        } else {
            c.fillText(msg, 40, 30);
            // fleet status of the computer
            var left = {}; theirs.ships.forEach(function (s) { if (!s.sunk) left[s.cells.length] = (left[s.cells.length] || 0) + 1; });
            c.fillStyle = '#9bb0c8'; c.font = '18px sans-serif';
            var ty = L.own.y + L.own.c * N + 28;
            c.fillText('Do zatopienia:', L.own.x, ty);
            [4, 3, 2, 1].forEach(function (k, i) { c.fillText((left[k] || 0) + '× ' + k + '-masztowe', L.own.x + 12, ty + 22 * (i + 1)); });
        }
    }

    // ---- input ---------------------------------------------------------------------------------------------------
    canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        var r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
        if (phase === 'place') {
            var o = L.own, x = Math.floor((mx - o.x) / o.c), y = Math.floor((my - o.y) / o.c);
            if (!inb(x, y) || mine.ships.length >= FLEET.length) return;
            var cells = shipCells(x, y, FLEET[mine.ships.length], horiz);
            if (!canPlace(mine, cells)) { toast('Tu nie można: statki nie mogą się stykać ani wychodzić poza planszę'); return; }
            place(mine, cells); buildControls(); draw(); return;
        }
        if (phase !== 'play') return;
        var q = L.enemy, tx = Math.floor((mx - q.x) / q.c), ty = Math.floor((my - q.y) / q.c);
        if (!inb(tx, ty)) return;
        var res = fire(theirs, tx, ty);
        if (!res) { toast('Tu już strzelałeś'); return; }
        if (allSunk(theirs)) { msg = 'Zatopiony! Koniec floty komputera'; draw(); finish(true); return; }
        if (res.res === 'miss') { msg = 'Pudło! Komputer strzela…'; phase = 'ai'; draw(); aiTimer = setTimeout(aiTurn, AI_DELAY); }
        else { msg = res.res === 'sunk' ? 'Zatopiony! Strzelasz dalej' : 'Trafiony! Strzelasz dalej'; draw(); }
    });
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); newGame(); });

    KioskBar.addButton('Nowa gra', newGame);
    window.addEventListener('resize', function () { layout(); draw(); });
    window.STATKI = {
        state: function () { return { phase: phase, mine: mine, theirs: theirs, msg: msg }; }, rect: function () { return L; },
        startBattle: startBattle, randomMine: function () { randomFleet(mine); buildControls(); draw(); }
    };
    newGame();
})();
