// Warcaby: you against the computer. Tap a piece, then tap where it goes (for multi-jumps tap each landing square in turn).
// 8x8 = Russian rules; 10x10 = Polish/international rules. Capturing is mandatory.
(function () {
    'use strict';
    var D = window.DRAUGHTS;
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), tableEl = document.getElementById('table');
    var statusEl = document.getElementById('status'), ctl = document.getElementById('controls'), ov = document.getElementById('ov'), toastEl = document.getElementById('toast');
    var LEVELS = ['łatwy', 'średni', 'trudny'], SIZES = [8, 10];
    var level = 1, size = 8, playerSide = 1;
    var rules, board, turn, legal, sel, chosen, last, history, over, thinking, L = null, msg = '';

    function toast(m) { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.classList.remove('show'); }, 1600); }

    function newGame() {
        rules = D.rulesFor(size); board = D.initial(rules); turn = 1; history = []; sel = null; chosen = []; last = null; over = false; thinking = false;
        ov.classList.remove('show'); buildControls(); layout(); beginTurn();
    }

    function beginTurn() {
        legal = D.genMoves(board, turn, rules);
        if (!legal.length) { finish(turn === playerSide ? 'Komputer wygrał' : 'Wygrałeś!'); return; }
        if (turn === playerSide) { msg = legal[0].caps.length ? 'Twoja kolej. Bicie jest obowiązkowe.' : 'Twoja kolej.'; draw(); }
        else { msg = 'Komputer myśli…'; draw(); thinking = true; setTimeout(aiMove, 350); }
    }

    function aiMove() {
        var cfg = [[2, 300, 1], [5, 900, 0.15], [9, size === 8 ? 2200 : 2800, 0]][level];
        var m = D.bestMove(board, turn, rules, cfg[0], cfg[1], cfg[2]);
        thinking = false;
        if (m) play(m); else finish('Wygrałeś!');
    }

    function play(m) {
        history.push({ board: board, turn: turn, last: last });
        board = D.apply(board, m, rules);
        last = { from: m.from, to: m.path[m.path.length - 1] };
        turn = -turn; sel = null; chosen = [];
        beginTurn();
    }

    function finish(text) {
        over = true; msg = text; draw();
        setTimeout(function () {
            ov.innerHTML = '<div>' + text + '<br><span style="font-size:24px;font-weight:normal">Dotknij, aby zagrać ponownie</span></div>'; ov.classList.add('show');
        }, 500);
    }

    function undo() {
        if (thinking || !history.length) return;
        // go back to the player's previous turn
        var snap = null;
        while (history.length) { snap = history.pop(); if (snap.turn === playerSide) break; }
        if (!snap) return;
        board = snap.board; turn = snap.turn; last = snap.last; over = false; sel = null; chosen = []; ov.classList.remove('show'); beginTurn();
    }

    function buildControls() {
        ctl.innerHTML = '';
        function b(label, fn) { var e = document.createElement('button'); e.textContent = label; e.addEventListener('click', fn); ctl.appendChild(e); }
        b('Poziom: ' + LEVELS[level], function () { level = (level + 1) % 3; buildControls(); });
        b('Plansza: ' + size + '×' + size + (size === 8 ? ' (rosyjskie)' : ' (polskie)'), function () { size = size === 8 ? 10 : 8; newGame(); });
        b('Grasz: ' + (playerSide > 0 ? 'białymi' : 'czarnymi'), function () { playerSide = -playerSide; newGame(); });
    }

    // ---- layout & drawing --------------------------------------------------------------------------------------------
    function layout() {
        var dpr = window.devicePixelRatio || 1, W = tableEl.clientWidth, H = tableEl.clientHeight;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        var n = rules.n, cell = Math.floor(Math.min((H - 24) / n, (W - 290) / n));
        L = { dpr: dpr, W: W, H: H, n: n, cell: cell, x0: Math.max(10, Math.round((W - 260 - n * cell) / 2)), y0: Math.round((H - n * cell) / 2) };
    }
    function screenPos(x, y) { var n = L.n; var sx = playerSide > 0 ? x : n - 1 - x, sy = playerSide > 0 ? y : n - 1 - y; return [L.x0 + sx * L.cell, L.y0 + sy * L.cell]; }

    function piece(c, x, y, p) {
        var s = L.cell, cx = x + s / 2, cy = y + s / 2, r = s * 0.4, white = p > 0;
        c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(cx + 1.5, cy + 2.5, r, 0, 6.2832); c.fill();
        var g = c.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
        if (white) { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#cfc7b8'); } else { g.addColorStop(0, '#5a5a5a'); g.addColorStop(1, '#151515'); }
        c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, 6.2832); c.fill();
        c.strokeStyle = white ? '#8d8574' : '#000'; c.lineWidth = 2; c.stroke();
        c.strokeStyle = white ? '#b5ac9a' : '#3c3c3c'; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, r * 0.68, 0, 6.2832); c.stroke();
        if (Math.abs(p) === 2) {                                         // king: gold crown-like star
            c.fillStyle = '#f2b705'; c.beginPath();
            for (var i = 0; i < 10; i++) { var a = -1.5708 + i * 0.6283, rr = i % 2 ? r * 0.26 : r * 0.5; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
            c.closePath(); c.fill(); c.strokeStyle = '#7a5b00'; c.lineWidth = 1.5; c.stroke();
        }
    }

    function draw() {
        if (!L || !board) return;
        var c = ctx; c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
        c.fillStyle = '#2b2118'; c.fillRect(0, 0, L.W, L.H);
        var n = L.n, s = L.cell, x, y;
        var targets = {};
        if (sel && turn === playerSide && !over) {
            legal.forEach(function (m) {
                if (m.from[0] !== sel[0] || m.from[1] !== sel[1]) return;
                for (var i = 0; i < chosen.length; i++) if (m.path[i][0] !== chosen[i][0] || m.path[i][1] !== chosen[i][1]) return;
                var nx = m.path[chosen.length]; if (nx) targets[nx[0] + ',' + nx[1]] = true;
            });
        }
        var movers = {};
        if (turn === playerSide && !over && !thinking) legal.forEach(function (m) { movers[m.from[0] + ',' + m.from[1]] = true; });
        for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
            var p = screenPos(x, y), dark = (x + y) % 2 === 1;
            c.fillStyle = dark ? '#b58863' : '#f0d9b5'; c.fillRect(p[0], p[1], s, s);
            if (last && ((last.from[0] === x && last.from[1] === y) || (last.to[0] === x && last.to[1] === y))) { c.fillStyle = 'rgba(255,235,59,.35)'; c.fillRect(p[0], p[1], s, s); }
            var v = board[y * n + x];
            if (v) piece(c, p[0], p[1], v);
            if (v && movers[x + ',' + y] && !sel && (v > 0) === (playerSide > 0)) { c.strokeStyle = 'rgba(102,187,106,.9)'; c.lineWidth = 3; c.beginPath(); c.arc(p[0] + s / 2, p[1] + s / 2, s * 0.45, 0, 6.2832); c.stroke(); }
            if (sel && sel[0] === x && sel[1] === y) { c.strokeStyle = '#ffd54f'; c.lineWidth = 4; c.beginPath(); c.arc(p[0] + s / 2, p[1] + s / 2, s * 0.45, 0, 6.2832); c.stroke(); }
            if (targets[x + ',' + y]) { c.fillStyle = 'rgba(46,125,50,.85)'; c.beginPath(); c.arc(p[0] + s / 2, p[1] + s / 2, s * 0.16, 0, 6.2832); c.fill(); }
        }
        c.strokeStyle = '#5b4632'; c.lineWidth = 4; c.strokeRect(L.x0 - 2, L.y0 - 2, n * s + 4, n * s + 4);
        var whites = 0, blacks = 0; board.forEach(function (v) { if (v > 0) whites++; else if (v < 0) blacks++; });
        statusEl.innerHTML = msg + '<br><span style="font-size:17px;color:#cdb891">Białe: ' + whites + ' · czarne: ' + blacks + '</span>';
    }

    // ---- input -------------------------------------------------------------------------------------------------------
    canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (over || thinking || turn !== playerSide || !L) return;
        var r = canvas.getBoundingClientRect(), sx = Math.floor((e.clientX - r.left - L.x0) / L.cell), sy = Math.floor((e.clientY - r.top - L.y0) / L.cell), n = L.n;
        if (sx < 0 || sy < 0 || sx >= n || sy >= n) { sel = null; chosen = []; draw(); return; }
        var x = playerSide > 0 ? sx : n - 1 - sx, y = playerSide > 0 ? sy : n - 1 - sy, v = board[y * n + x];
        // continuing or finishing a move for the selected piece?
        if (sel) {
            var cand = legal.filter(function (m) {
                if (m.from[0] !== sel[0] || m.from[1] !== sel[1]) return false;
                for (var i = 0; i < chosen.length; i++) if (m.path[i][0] !== chosen[i][0] || m.path[i][1] !== chosen[i][1]) return false;
                var nx = m.path[chosen.length]; return nx && nx[0] === x && nx[1] === y;
            });
            if (cand.length) {
                chosen.push([x, y]);
                var done = cand.filter(function (m) { return m.path.length === chosen.length; });
                if (done.length) { play(done[0]); return; }
                draw(); return;
            }
            if (chosen.length) { toast('Dokończ bicie: wybierz zaznaczone pole'); return; }
        }
        // pick a piece
        if (v && (v > 0) === (playerSide > 0)) {
            var can = legal.some(function (m) { return m.from[0] === x && m.from[1] === y; });
            if (can) { sel = [x, y]; chosen = []; draw(); return; }
            toast(legal[0].caps.length ? 'Tym pionkiem nie można bić: bicie jest obowiązkowe' : 'Ten pionek nie ma ruchu');
        }
        sel = null; chosen = []; draw();
    });
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); newGame(); });

    KioskBar.addButton('Cofnij', undo);
    KioskBar.addButton('Nowa gra', newGame);
    window.addEventListener('resize', function () { layout(); draw(); });
    window.WARCABY = { state: function () { return { board: board, turn: turn, over: over, thinking: thinking, msg: msg, size: size }; }, legal: function () { return legal; }, play: play, rect: function () { return L; } };
    newGame();
})();
