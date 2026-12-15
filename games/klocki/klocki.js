// Klocki: falling blocks on a 10x20 board, 7 tetrominoes, line clears, levels. Touch buttons with hold-to-repeat.
(function () {
    'use strict';
    var COLS = 10, ROWS = 20;
    var canvas = document.getElementById('board'), ctx = canvas.getContext('2d');
    var nextCv = document.getElementById('next'), nctx = nextCv.getContext('2d');
    var ov = document.getElementById('ov');
    var scoreEl = document.getElementById('score'), linesEl = document.getElementById('lines'), levelEl = document.getElementById('level');
    var cell;

    var SHAPES = {
        I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
        O: [[1, 1], [1, 1]],
        T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
        S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
        Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
        J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
        L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]]
    };
    var COLORS = { I: '#4dd0e1', O: '#ffd54f', T: '#ba68c8', S: '#81c784', Z: '#e57373', J: '#64b5f6', L: '#ffb74d' };
    var NAMES = Object.keys(SHAPES);

    var grid, cur, next, score, lines, level, timer = null, state = 'ready', bag = [];

    function newGrid() { var g = []; for (var y = 0; y < ROWS; y++) g.push(new Array(COLS).fill(null)); return g; }
    function draw7() {
        if (!bag.length) { bag = NAMES.slice(); for (var i = bag.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = bag[i]; bag[i] = bag[j]; bag[j] = t; } }
        return bag.pop();
    }
    function makePiece(name) {
        var m = SHAPES[name].map(function (r) { return r.slice(); });
        return { name: name, m: m, x: Math.floor((COLS - m[0].length) / 2), y: 0 };
    }
    function rotate(m) {           // clockwise
        var n = m.length, r = [];
        for (var y = 0; y < n; y++) { r.push([]); for (var x = 0; x < n; x++) r[y].push(m[n - 1 - x][y]); }
        return r;
    }
    function collides(p, m, ox, oy) {
        for (var y = 0; y < m.length; y++) for (var x = 0; x < m[y].length; x++) {
            if (!m[y][x]) continue;
            var gx = ox + x, gy = oy + y;
            if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
            if (gy >= 0 && grid[gy][gx]) return true;
        }
        return false;
    }

    function fit() {
        cell = Math.max(12, Math.floor((window.innerHeight - 64 - 24) / ROWS));
        canvas.width = cell * COLS; canvas.height = cell * ROWS;
        nextCv.width = nextCv.height = cell * 4;
        render();
    }
    function block(c, x, y, color, s) {
        c.fillStyle = color; c.fillRect(x * s + 1, y * s + 1, s - 2, s - 2);
        c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x * s + 1, y * s + 1, s - 2, 4);
    }
    function render() {
        ctx.fillStyle = '#11151a'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#1a2129';
        for (var i = 1; i < COLS; i++) { ctx.beginPath(); ctx.moveTo(i * cell + .5, 0); ctx.lineTo(i * cell + .5, canvas.height); ctx.stroke(); }
        for (var j = 1; j < ROWS; j++) { ctx.beginPath(); ctx.moveTo(0, j * cell + .5); ctx.lineTo(canvas.width, j * cell + .5); ctx.stroke(); }
        if (!grid) return;
        for (var y = 0; y < ROWS; y++) for (var x = 0; x < COLS; x++) if (grid[y][x]) block(ctx, x, y, grid[y][x], cell);
        if (cur) {
            // ghost piece
            var gy = cur.y; while (!collides(cur, cur.m, cur.x, gy + 1)) gy++;
            ctx.globalAlpha = .22;
            cur.m.forEach(function (row, y) { row.forEach(function (v, x) { if (v) block(ctx, cur.x + x, gy + y, COLORS[cur.name], cell); }); });
            ctx.globalAlpha = 1;
            cur.m.forEach(function (row, y) { row.forEach(function (v, x) { if (v && cur.y + y >= 0) block(ctx, cur.x + x, cur.y + y, COLORS[cur.name], cell); }); });
        }
        nctx.fillStyle = '#11151a'; nctx.fillRect(0, 0, nextCv.width, nextCv.height);
        if (next) next.m.forEach(function (row, y) { row.forEach(function (v, x) { if (v) block(nctx, x, y, COLORS[next.name], cell); }); });
    }
    function showStats() { scoreEl.textContent = score; linesEl.textContent = lines; levelEl.textContent = level; }
    function overlay(html) { ov.innerHTML = '<div>' + html + '</div>'; ov.classList.add('show'); }

    function interval() { return Math.max(90, 800 - (level - 1) * 70); }
    function schedule() { clearTimeout(timer); timer = setTimeout(tick, interval()); }

    function start() {
        grid = newGrid(); score = 0; lines = 0; level = 1; bag = [];
        next = makePiece(draw7());
        spawn();
        state = 'running'; ov.classList.remove('show');
        showStats(); render(); schedule();
    }
    function spawn() {
        cur = next; next = makePiece(draw7());
        if (collides(cur, cur.m, cur.x, cur.y)) gameOver();
    }
    function gameOver() {
        state = 'dead'; clearTimeout(timer);
        overlay('Koniec gry<br>Wynik: ' + score + '<br><span style="font-size:26px;font-weight:normal">Dotknij, aby zagrać ponownie</span>');
    }
    function lock() {
        cur.m.forEach(function (row, y) { row.forEach(function (v, x) {
            if (v && cur.y + y >= 0) grid[cur.y + y][cur.x + x] = COLORS[cur.name];
        }); });
        var cleared = 0;
        for (var y = ROWS - 1; y >= 0; y--) {
            if (grid[y].every(Boolean)) { grid.splice(y, 1); grid.unshift(new Array(COLS).fill(null)); cleared++; y++; }
        }
        if (cleared) {
            score += [0, 100, 300, 500, 800][cleared] * level;
            lines += cleared; level = 1 + Math.floor(lines / 10);
            showStats();
        }
        spawn();
    }
    function tick() {
        if (state !== 'running') return;
        if (!collides(cur, cur.m, cur.x, cur.y + 1)) cur.y++; else lock();
        render();
        if (state === 'running') schedule();
    }

    function move(dx) { if (state === 'running' && !collides(cur, cur.m, cur.x + dx, cur.y)) { cur.x += dx; render(); } }
    function softDown() {
        if (state !== 'running') return;
        if (!collides(cur, cur.m, cur.x, cur.y + 1)) { cur.y++; score += 1; showStats(); render(); schedule(); }
        else { lock(); render(); if (state === 'running') schedule(); }
    }
    function hardDrop() {
        if (state !== 'running') return;
        var d = 0; while (!collides(cur, cur.m, cur.x, cur.y + 1)) { cur.y++; d++; }
        score += d * 2; showStats(); lock(); render();
        if (state === 'running') schedule();
    }
    function rot() {
        if (state !== 'running') return;
        var m = rotate(cur.m);
        var kicks = [0, -1, 1, -2, 2];
        for (var i = 0; i < kicks.length; i++) {
            if (!collides(cur, m, cur.x + kicks[i], cur.y)) { cur.m = m; cur.x += kicks[i]; render(); return; }
        }
    }

    // Buttons; left/right/down repeat while held
    function bind(id, fn, repeat) {
        var b = document.getElementById(id), t1 = null, t2 = null;
        function stop() { clearTimeout(t1); clearInterval(t2); t1 = t2 = null; }
        b.addEventListener('pointerdown', function (e) {
            e.preventDefault();
            if (state !== 'running') { start(); return; }
            fn();
            if (repeat) { t1 = setTimeout(function () { t2 = setInterval(fn, 70); }, 220); }
        });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { b.addEventListener(ev, stop); });
    }
    bind('left', function () { move(-1); }, true);
    bind('right', function () { move(1); }, true);
    bind('down', softDown, true);
    bind('rot', rot, false);
    bind('drop', hardDrop, false);
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); start(); });
    window.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') move(-1); else if (e.key === 'ArrowRight') move(1);
        else if (e.key === 'ArrowDown') softDown(); else if (e.key === 'ArrowUp') rot(); else if (e.key === ' ') hardDrop(); else return;
        e.preventDefault();
    });
    window.addEventListener('resize', fit);

    grid = newGrid(); score = 0; lines = 0; level = 1; showStats(); fit();
    overlay('Klocki<br><span style="font-size:26px;font-weight:normal">Dotknij, aby zacząć</span>');
})();
