// Tetravex: put the square tiles from the right-hand pool onto the board so that touching edges show the same number.
// Tap a tile to pick it up, then tap where it should go (an occupied spot swaps the two tiles).
(function () {
    'use strict';
    var params = new URLSearchParams(window.location.search);
    function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    var rng = params.get('seed') ? mulberry32(+params.get('seed')) : Math.random;
    function rnd(n) { return Math.floor(rng() * n); }
    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), tableEl = document.getElementById('table'), ov = document.getElementById('ov');
    var PALETTE = ['#455a64', '#e53935', '#fb8c00', '#fdd835', '#7cb342', '#00897b', '#1e88e5', '#5e35b1', '#d81b60', '#8d6e63'];
    var n = +params.get('n') || 3, tiles, board, pool, sel = null, start = 0, timerId = null, done = false, L = null, elapsed = 0;

    function newGame() {
        var H = [], V = [], x, y;
        for (y = 0; y < n; y++) { H.push([]); V.push([]); for (x = 0; x < n; x++) { H[y].push(rnd(10)); V[y].push(rnd(10)); } }
        tiles = [];
        for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
            tiles.push({ t: y > 0 ? V[y - 1][x] : rnd(10), r: x < n - 1 ? H[y][x] : rnd(10), b: y < n - 1 ? V[y][x] : rnd(10), l: x > 0 ? H[y][x - 1] : rnd(10) });
        }
        board = new Array(n * n).fill(-1);
        var idx = shuffle(tiles.map(function (_, i) { return i; }));
        pool = idx.slice();
        sel = null; done = false; start = 0; elapsed = 0; clearInterval(timerId); timerId = null;
        ov.classList.remove('show');
        layout(); draw(); updateTitle();
    }

    function solved() {
        for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
            var i = board[y * n + x]; if (i < 0) return false;
            var t = tiles[i];
            if (x < n - 1) { var rt = board[y * n + x + 1]; if (rt < 0 || tiles[rt].l !== t.r) return false; }
            if (y < n - 1) { var bt = board[(y + 1) * n + x]; if (bt < 0 || tiles[bt].t !== t.b) return false; }
        }
        return true;
    }

    function fmt(s) { var m = Math.floor(s / 60); s = s % 60; return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }
    function updateTitle() { var t = document.querySelector('#kbar .ktitle'); if (t) t.textContent = n + '×' + n + ' · ' + fmt(elapsed); }
    function startTimer() { if (start) return; start = Date.now(); timerId = setInterval(function () { elapsed = Math.floor((Date.now() - start) / 1000); updateTitle(); }, 500); }

    // ---- layout & drawing ----------------------------------------------------------------------------------------
    function layout() {
        var dpr = window.devicePixelRatio || 1, W = tableEl.clientWidth, H = tableEl.clientHeight;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        var t = Math.floor(Math.min((H - 30) / n, (W - 70) / (2 * n)));
        var total = 2 * n * t + 40;
        var bx = Math.round((W - total) / 2), by = Math.round((H - n * t) / 2);
        L = { dpr: dpr, W: W, H: H, t: t, bx: bx, by: by, px: bx + n * t + 40, py: by };
    }

    function tri(c, pts, color) { c.fillStyle = color; c.beginPath(); c.moveTo(pts[0], pts[1]); c.lineTo(pts[2], pts[3]); c.lineTo(pts[4], pts[5]); c.closePath(); c.fill(); }
    function drawTile(c, tile, x, y, t, selected) {
        var cx = x + t / 2, cy = y + t / 2, m = 2;
        tri(c, [x + m, y + m, x + t - m, y + m, cx, cy], PALETTE[tile.t]);
        tri(c, [x + t - m, y + m, x + t - m, y + t - m, cx, cy], PALETTE[tile.r]);
        tri(c, [x + m, y + t - m, x + t - m, y + t - m, cx, cy], PALETTE[tile.b]);
        tri(c, [x + m, y + m, x + m, y + t - m, cx, cy], PALETTE[tile.l]);
        c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 2; c.strokeRect(x + m, y + m, t - 2 * m, t - 2 * m);
        c.beginPath(); c.moveTo(x + m, y + m); c.lineTo(x + t - m, y + t - m); c.moveTo(x + t - m, y + m); c.lineTo(x + m, y + t - m); c.stroke();
        c.fillStyle = '#fff'; c.font = 'bold ' + Math.round(t * 0.26) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(tile.t), cx, y + t * 0.19); c.fillText(String(tile.b), cx, y + t * 0.81);
        c.fillText(String(tile.l), x + t * 0.17, cy); c.fillText(String(tile.r), x + t * 0.83, cy);
        if (selected) { c.strokeStyle = '#ffd54f'; c.lineWidth = 5; c.strokeRect(x + 3, y + 3, t - 6, t - 6); }
    }

    function slotPos(kind, i) { var x = i % n, y = Math.floor(i / n); return kind === 'b' ? { x: L.bx + x * L.t, y: L.by + y * L.t } : { x: L.px + x * L.t, y: L.py + y * L.t }; }

    function draw() {
        if (!L) return;
        var c = ctx; c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
        c.fillStyle = '#1d2229'; c.fillRect(0, 0, L.W, L.H);
        ['b', 'p'].forEach(function (kind) {
            c.fillStyle = '#2a323d'; var o = slotPos(kind, 0); c.fillRect(o.x - 4, o.y - 4, n * L.t + 8, n * L.t + 8);
            for (var i = 0; i < n * n; i++) {
                var p = slotPos(kind, i), idx = (kind === 'b' ? board : pool)[i];
                c.fillStyle = '#343d4a'; c.fillRect(p.x + 2, p.y + 2, L.t - 4, L.t - 4);
                if (idx >= 0) drawTile(c, tiles[idx], p.x, p.y, L.t, sel && sel.kind === kind && sel.i === i);
            }
        });
        c.fillStyle = '#9bb0c8'; c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        c.fillText('Plansza', L.bx + n * L.t / 2, L.by - 12); c.fillText('Płytki', L.px + n * L.t / 2, L.py - 12);
    }

    // ---- input -----------------------------------------------------------------------------------------------------
    function hit(mx, my) {
        var kinds = [['b', L.bx, L.by], ['p', L.px, L.py]];
        for (var k = 0; k < 2; k++) {
            var x = Math.floor((mx - kinds[k][1]) / L.t), y = Math.floor((my - kinds[k][2]) / L.t);
            if (x >= 0 && y >= 0 && x < n && y < n) return { kind: kinds[k][0], i: y * n + x };
        }
        return null;
    }
    function arr(kind) { return kind === 'b' ? board : pool; }

    canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (done) return;
        var r = canvas.getBoundingClientRect(), h = hit(e.clientX - r.left, e.clientY - r.top);
        if (!h) { sel = null; draw(); return; }
        var here = arr(h.kind)[h.i];
        if (!sel) { if (here >= 0) { sel = h; draw(); } return; }
        if (sel.kind === h.kind && sel.i === h.i) { sel = null; draw(); return; }
        // move or swap
        var from = arr(sel.kind), to = arr(h.kind), tmp = from[sel.i];
        from[sel.i] = to[h.i]; to[h.i] = tmp;
        sel = null; startTimer(); draw();
        if (solved()) {
            done = true; clearInterval(timerId); elapsed = Math.floor((Date.now() - start) / 1000); updateTitle();
            setTimeout(function () {
                ov.innerHTML = '<div>Brawo! Ułożone w ' + fmt(elapsed) + '<br><span style="font-size:24px;font-weight:normal">Dotknij, aby zagrać ponownie</span></div>';
                ov.classList.add('show');
            }, 400);
        }
    });
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); newGame(); });

    KioskBar.addButton('Rozmiar ' + n + '×' + n, function () { n = n >= 5 ? 2 : n + 1; this.textContent = 'Rozmiar ' + n + '×' + n; newGame(); });
    KioskBar.addButton('Nowa gra', newGame);
    window.addEventListener('resize', function () { layout(); draw(); });
    window.addEventListener('load', updateTitle);
    window.TETRAVEX = { state: function () { return { n: n, board: board, pool: pool, tiles: tiles, done: done }; }, solved: solved, rect: function () { return L; } };
    newGame();
})();
