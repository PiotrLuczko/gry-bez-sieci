// Kulki (Color Lines): 9x9 board, move a ball along a free path, make a line of 5+ of one colour to clear it.
// Each turn that does not clear a line adds 3 new balls (shown in advance). The game ends when the board is full.
(function () {
    'use strict';
    var params = new URLSearchParams(window.location.search);
    function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    var rng = params.get('seed') ? mulberry32(+params.get('seed')) : Math.random;

    var N = 9, COLORS = ['#e53935', '#43a047', '#1e88e5', '#fdd835', '#8e24aa', '#00acc1', '#fb8c00'], LINE = 5;
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), tableEl = document.getElementById('table');
    var ov = document.getElementById('ov'), toastEl = document.getElementById('toast');
    var grid, next, score, best = loadBest(), sel = null, over = false, busy = false, undoSnap = null, L = null, bounceT = 0;

    function loadBest() { try { return +localStorage.getItem('kulki_best') || 0; } catch (e) { return 0; } }
    function saveBest() { try { localStorage.setItem('kulki_best', String(best)); } catch (e) { /* ignore */ } }
    function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.classList.remove('show'); }, 1500); }
    function rnd(n) { return Math.floor(rng() * n); }
    function randColors(k) { var a = []; for (var i = 0; i < k; i++) a.push(rnd(COLORS.length)); return a; }

    function empties() { var e = []; for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if (grid[y][x] < 0) e.push([x, y]); return e; }

    // ---- lines -------------------------------------------------------------------------------------------------
    function lineAt(x, y) {                       // all balls in lines of >= LINE through (x, y)
        var c = grid[y][x], out = {}, dirs = [[1, 0], [0, 1], [1, 1], [1, -1]], removed = 0;
        if (c < 0) return [];
        dirs.forEach(function (d) {
            var cells = [[x, y]], k, nx, ny;
            for (k = 1; ; k++) { nx = x + d[0] * k; ny = y + d[1] * k; if (nx < 0 || ny < 0 || nx >= N || ny >= N || grid[ny][nx] !== c) break; cells.push([nx, ny]); }
            for (k = 1; ; k++) { nx = x - d[0] * k; ny = y - d[1] * k; if (nx < 0 || ny < 0 || nx >= N || ny >= N || grid[ny][nx] !== c) break; cells.push([nx, ny]); }
            if (cells.length >= LINE) cells.forEach(function (p) { out[p[0] + ',' + p[1]] = p; });
        });
        return Object.keys(out).map(function (k) { return out[k]; });
    }
    function clearCells(cells) {
        cells.forEach(function (p) { grid[p[1]][p[0]] = -1; });
        var n = cells.length; score += n * (n - 3);
        if (score > best) { best = score; saveBest(); }
    }

    // ---- path (orthogonal moves through empty cells) -----------------------------------------------------------
    function findPath(from, to) {
        var prev = {}, q = [from], key = function (p) { return p[0] + ',' + p[1]; };
        prev[key(from)] = null;
        while (q.length) {
            var p = q.shift();
            if (p[0] === to[0] && p[1] === to[1]) {
                var path = [];
                for (var c = p; c; c = prev[key(c)]) path.unshift(c);
                return path;
            }
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
                var nx = p[0] + d[0], ny = p[1] + d[1], k = nx + ',' + ny;
                if (nx < 0 || ny < 0 || nx >= N || ny >= N || k in prev || grid[ny][nx] >= 0) return;
                prev[k] = p; q.push([nx, ny]);
            });
        }
        return null;
    }

    // ---- game flow ---------------------------------------------------------------------------------------------
    function snapshot() { return JSON.stringify({ grid: grid, next: next, score: score }); }
    function restore(s) { var o = JSON.parse(s); grid = o.grid; next = o.next; score = o.score; }

    function spawn() {
        var placed = [];
        next.forEach(function (c) {
            var e = empties(); if (!e.length) return;
            var p = e[rnd(e.length)]; grid[p[1]][p[0]] = c; placed.push(p);
        });
        next = randColors(3);
        placed.forEach(function (p) { var l = lineAt(p[0], p[1]); if (l.length) clearCells(l); });
        if (!empties().length) gameOver();
    }

    function newGame() {
        grid = []; for (var y = 0; y < N; y++) { grid.push([]); for (var x = 0; x < N; x++) grid[y].push(-1); }
        score = 0; over = false; busy = false; sel = null; undoSnap = null;
        next = randColors(5);                                  // the opening 5 balls
        spawn();
        next = randColors(3);
        ov.classList.remove('show');
        layout(); draw(); updateTitle();
    }

    function gameOver() {
        over = true;
        setTimeout(function () {
            ov.innerHTML = '<div>Koniec gry<br>Wynik: ' + score + (score >= best && score > 0 ? ' (rekord!)' : '') + '<br><span style="font-size:24px;font-weight:normal">Dotknij, aby zagrać ponownie</span></div>';
            ov.classList.add('show');
        }, 350);
    }

    function moveBall(path) {
        busy = true; undoSnap = snapshot();
        var color = grid[path[0][1]][path[0][0]], i = 0;
        grid[path[0][1]][path[0][0]] = -1; sel = null;
        (function step() {
            if (i > 0) grid[path[i - 1][1]][path[i - 1][0]] = -1;
            var p = path[i]; grid[p[1]][p[0]] = color; draw();
            if (++i < path.length) { setTimeout(step, 28); return; }
            var end = path[path.length - 1], l = lineAt(end[0], end[1]);
            if (l.length) { clearCells(l); }
            else spawn();
            busy = false; draw(); updateTitle();
        })();
    }

    function undo() {
        if (!undoSnap || busy) return;
        restore(undoSnap); undoSnap = null; sel = null; over = false; ov.classList.remove('show'); draw(); updateTitle();
    }

    function updateTitle() { var t = document.querySelector('#kbar .ktitle'); if (t) t.textContent = 'Wynik: ' + score + ' · rekord: ' + best; }

    // ---- drawing -----------------------------------------------------------------------------------------------
    function layout() {
        var dpr = window.devicePixelRatio || 1, W = tableEl.clientWidth, H = tableEl.clientHeight;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        var cell = Math.floor(Math.min((H - 20) / N, (W - 240) / N));
        L = { dpr: dpr, W: W, H: H, cell: cell, x0: Math.round((W - N * cell) / 2 - 90 > 10 ? (W - N * cell) / 2 - 90 : 10), y0: Math.round((H - N * cell) / 2) };
    }

    function ball(c, cx, cy, r, ci) {
        var g = c.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
        g.addColorStop(0, '#fff'); g.addColorStop(0.25, COLORS[ci]); g.addColorStop(1, shade(COLORS[ci]));
        c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, 6.2832); c.fill();
    }
    function shade(hex) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; return 'rgb(' + Math.round(r * 0.55) + ',' + Math.round(g * 0.55) + ',' + Math.round(b * 0.55) + ')'; }

    function draw() {
        if (!L) return;
        var c = ctx; c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
        c.fillStyle = '#1d2229'; c.fillRect(0, 0, L.W, L.H);
        var s = L.cell, x, y;
        c.fillStyle = '#2a323d'; c.fillRect(L.x0 - 4, L.y0 - 4, N * s + 8, N * s + 8);
        for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
            c.fillStyle = (x + y) % 2 ? '#3a4452' : '#343d4a'; c.fillRect(L.x0 + x * s + 1, L.y0 + y * s + 1, s - 2, s - 2);
            if (grid[y][x] >= 0) {
                var bounce = sel && sel[0] === x && sel[1] === y ? -Math.abs(Math.sin(bounceT)) * s * 0.14 : 0;
                ball(c, L.x0 + x * s + s / 2, L.y0 + y * s + s / 2 + bounce, s * 0.38, grid[y][x]);
            }
        }
        // side panel: next balls and score
        var px = L.x0 + N * s + 30;
        c.fillStyle = '#9bb0c8'; c.font = 'bold 22px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
        c.fillText('Następne', px, L.y0 + 24);
        next.forEach(function (ci, i) { ball(c, px + 22 + i * 52, L.y0 + 66, 20, ci); });
        c.fillStyle = '#e8eaed'; c.font = 'bold 26px sans-serif';
        c.fillText('Wynik', px, L.y0 + 140); c.fillText(String(score), px, L.y0 + 174);
        c.fillStyle = '#ffe082'; c.fillText('Rekord', px, L.y0 + 220); c.fillText(String(best), px, L.y0 + 254);
    }

    var lastT = 0;
    function tick(t) { bounceT += (t - lastT) / 110; lastT = t; if (sel && !busy) draw(); requestAnimationFrame(tick); }
    requestAnimationFrame(tick);

    // ---- input -------------------------------------------------------------------------------------------------
    canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (over || busy || !L) return;
        var r = canvas.getBoundingClientRect(), x = Math.floor((e.clientX - r.left - L.x0) / L.cell), y = Math.floor((e.clientY - r.top - L.y0) / L.cell);
        if (x < 0 || y < 0 || x >= N || y >= N) { sel = null; draw(); return; }
        if (grid[y][x] >= 0) { sel = sel && sel[0] === x && sel[1] === y ? null : [x, y]; bounceT = 0; draw(); return; }
        if (!sel) return;
        var path = findPath(sel, [x, y]);
        if (!path) { toast('Brak drogi do tego pola'); return; }
        moveBall(path);
    });
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); newGame(); });

    KioskBar.addButton('Cofnij', undo);
    KioskBar.addButton('Nowa gra', newGame);
    window.addEventListener('resize', function () { layout(); draw(); });
    window.addEventListener('load', updateTitle);
    window.KULKI = { state: function () { return { grid: grid, next: next, score: score, over: over }; }, pick: function (x, y) { sel = [x, y]; }, path: findPath, rect: function () { return L; } };
    newGame();
})();
