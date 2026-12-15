// Szachy: you against the computer. Tap a piece, then a highlighted square. Pieces are drawn as vector shapes (no font glyphs).
(function () {
    'use strict';
    var C = window.CHESS;
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), tableEl = document.getElementById('table');
    var statusEl = document.getElementById('status'), ctl = document.getElementById('controls'), ov = document.getElementById('ov'), toastEl = document.getElementById('toast'), promoEl = document.getElementById('promo');
    var LEVELS = ['łatwy', 'średni', 'trudny'];
    var CFG = [{ depth: 2, ms: 500, noise: 70 }, { depth: 4, ms: 1500, noise: 8 }, { depth: 7, ms: 3500, noise: 0 }];
    var level = 1, playerSide = 1;
    var st, sel, targets, last, moveList, over, thinking, pendingPromo, L = null, msg = '', gameId = 0;

    function toast(m) { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.classList.remove('show'); }, 1600); }

    function newGame(fen) {
        gameId++;
        st = fen ? C.fromFEN(fen) : C.startState(); sel = -1; targets = []; last = null; moveList = []; over = false; thinking = false; pendingPromo = null;
        ov.classList.remove('show'); promoEl.classList.remove('show'); buildControls(); layout(); beginTurn();
    }

    function beginTurn() {
        var s = C.status(st);
        if (s.over) { finish(s); return; }
        var chk = C.inCheck(st, st.side);
        if (st.side === playerSide) { msg = chk ? 'Szach! Twoja kolej.' : 'Twoja kolej.'; draw(); }
        else { msg = chk ? 'Szach! Komputer myśli…' : 'Komputer myśli…'; draw(); thinking = true; var id = gameId; setTimeout(function () { if (id === gameId) aiMove(); }, 350); }
    }

    function aiMove() {
        var cfg = CFG[level], m = C.bestMove(st, cfg.depth, cfg.ms, cfg.noise);
        thinking = false;
        if (m) doMove(m);
    }

    function doMove(m) {
        C.playMove(st, m); moveList.push(m); last = { f: m.f, t: m.t }; sel = -1; targets = [];
        beginTurn();
    }

    function finish(s) {
        over = true; var text;
        if (s.result === 'mat') text = s.winner === playerSide ? 'Szach-mat! Wygrałeś!' : 'Szach-mat. Komputer wygrał';
        else if (s.result === 'pat') text = 'Pat: remis';
        else if (s.result === 'materiał') text = 'Remis: za mało figur do mata';
        else if (s.result === '50 ruchów') text = 'Remis: zasada 50 posunięć';
        else text = 'Remis: trzykrotne powtórzenie';
        msg = text; draw();
        var id = gameId;
        setTimeout(function () {
            if (id !== gameId) return;
            ov.innerHTML = '<div>' + text + '<br><span style="font-size:24px;font-weight:normal">Dotknij, aby zagrać ponownie</span></div>'; ov.classList.add('show');
        }, 600);
    }

    function undo() {
        if (thinking || !moveList.length) return;
        gameId++;
        // take back until it is the player's turn again (one or two plies)
        do { C.undoMove(st); moveList.pop(); } while (moveList.length && st.side !== playerSide);
        if (st.side !== playerSide) { C.undoMove(st); }             // player is black and only the computer's opening move was left
        last = null; over = false; sel = -1; targets = []; ov.classList.remove('show'); promoEl.classList.remove('show'); pendingPromo = null;
        if (moveList.length) { var m = moveList[moveList.length - 1]; last = { f: m.f, t: m.t }; }
        beginTurn();
    }

    function buildControls() {
        ctl.innerHTML = '';
        function b(label, fn) { var e = document.createElement('button'); e.textContent = label; e.addEventListener('click', fn); ctl.appendChild(e); }
        b('Poziom: ' + LEVELS[level], function () { level = (level + 1) % 3; buildControls(); });
        b('Grasz: ' + (playerSide > 0 ? 'białymi' : 'czarnymi'), function () { playerSide = -playerSide; newGame(); });
    }

    // ---- layout & drawing --------------------------------------------------------------------------------------------
    function layout() {
        var dpr = window.devicePixelRatio || 1, W = tableEl.clientWidth, H = tableEl.clientHeight;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        var cell = Math.floor(Math.min((H - 24) / 8, (W - 290) / 8));
        L = { dpr: dpr, W: W, H: H, cell: cell, x0: Math.max(10, Math.round((W - 260 - 8 * cell) / 2)), y0: Math.round((H - 8 * cell) / 2) };
    }
    function screenPos(file, rank) { var sx = playerSide > 0 ? file : 7 - file, sy = playerSide > 0 ? rank : 7 - rank; return [L.x0 + sx * L.cell, L.y0 + sy * L.cell]; }

    // Draw one piece into a square of size s at (x, y). kind 1..6 = pawn, knight, bishop, rook, queen, king.
    function drawPiece(c, kind, white, x, y, s) {
        var fill = white ? '#f7f3ea' : '#2a2a2e', line = white ? '#3a3226' : '#000', shine = white ? '#fff' : '#6d6d76';
        function P(u, v) { return [x + u * s, y + v * s]; }
        function poly(pts, close) { c.beginPath(); pts.forEach(function (p, i) { var q = P(p[0], p[1]); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); if (close !== false) c.closePath(); }
        function paint() { c.fillStyle = fill; c.fill(); c.lineWidth = Math.max(1.5, s * 0.03); c.strokeStyle = line; c.lineJoin = 'round'; c.stroke(); }
        function circle(u, v, r) { var q = P(u, v); c.beginPath(); c.arc(q[0], q[1], r * s, 0, 6.2832); paint(); }
        function stroke(pts, w) { poly(pts, false); c.strokeStyle = shine; c.lineWidth = w * s; c.lineCap = 'round'; c.stroke(); }
        // shadow under the base
        c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = s * 0.05; c.shadowOffsetY = s * 0.03;
        poly([[0.2, 0.86], [0.8, 0.86], [0.8, 0.79], [0.2, 0.79]]); paint(); c.restore();
        if (kind === 1) {
            poly([[0.4, 0.44], [0.6, 0.44], [0.7, 0.79], [0.3, 0.79]]); paint();
            poly([[0.36, 0.44], [0.64, 0.44], [0.62, 0.5], [0.38, 0.5]]); paint();
            circle(0.5, 0.31, 0.13);
        } else if (kind === 4) {
            poly([[0.32, 0.34], [0.68, 0.34], [0.7, 0.79], [0.3, 0.79]]); paint();
            poly([[0.26, 0.16], [0.35, 0.16], [0.35, 0.22], [0.44, 0.22], [0.44, 0.16], [0.56, 0.16], [0.56, 0.22], [0.65, 0.22], [0.65, 0.16], [0.74, 0.16], [0.74, 0.34], [0.26, 0.34]]); paint();
            stroke([[0.4, 0.42], [0.4, 0.72]], 0.03);
        } else if (kind === 2) {
            poly([[0.27, 0.79], [0.32, 0.56], [0.2, 0.5], [0.21, 0.4], [0.4, 0.2], [0.41, 0.12], [0.5, 0.18], [0.58, 0.16], [0.6, 0.26], [0.72, 0.46], [0.76, 0.79]]); paint();
            circle(0.42, 0.33, 0.03); c.fillStyle = line; c.fill();
            stroke([[0.5, 0.3], [0.62, 0.5], [0.66, 0.74]], 0.03);
        } else if (kind === 3) {
            poly([[0.42, 0.5], [0.58, 0.5], [0.7, 0.79], [0.3, 0.79]]); paint();
            var q = P(0.5, 0.36); c.beginPath(); c.ellipse(q[0], q[1], 0.15 * s, 0.22 * s, 0, 0, 6.2832); paint();
            circle(0.5, 0.11, 0.055);
            poly([[0.5, 0.28], [0.56, 0.36]], false); c.strokeStyle = line; c.lineWidth = s * 0.035; c.stroke();
            poly([[0.32, 0.53], [0.68, 0.53], [0.66, 0.6], [0.34, 0.6]]); paint();
        } else if (kind === 5) {
            poly([[0.36, 0.34], [0.64, 0.34], [0.72, 0.79], [0.28, 0.79]]); paint();
            poly([[0.22, 0.2], [0.34, 0.36], [0.4, 0.16], [0.5, 0.34], [0.6, 0.16], [0.66, 0.36], [0.78, 0.2], [0.7, 0.5], [0.3, 0.5]]); paint();
            circle(0.22, 0.17, 0.045); circle(0.4, 0.13, 0.045); circle(0.6, 0.13, 0.045); circle(0.78, 0.17, 0.045);
            poly([[0.3, 0.56], [0.7, 0.56], [0.68, 0.63], [0.32, 0.63]]); paint();
        } else if (kind === 6) {
            poly([[0.34, 0.36], [0.66, 0.36], [0.74, 0.79], [0.26, 0.79]]); paint();
            poly([[0.28, 0.3], [0.72, 0.3], [0.72, 0.46], [0.28, 0.46]]); paint();
            poly([[0.46, 0.06], [0.54, 0.06], [0.54, 0.12], [0.6, 0.12], [0.6, 0.19], [0.54, 0.19], [0.54, 0.3], [0.46, 0.3], [0.46, 0.19], [0.4, 0.19], [0.4, 0.12], [0.46, 0.12]]); paint();
            poly([[0.3, 0.58], [0.7, 0.58], [0.69, 0.65], [0.31, 0.65]]); paint();
        }
    }

    function draw() {
        if (!L || !st) return;
        var c = ctx; c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
        c.fillStyle = '#262421'; c.fillRect(0, 0, L.W, L.H);
        var s = L.cell, f, r, tset = {};
        targets.forEach(function (m) { tset[m.t] = m; });
        var checkSq = C.inCheck(st, st.side) ? st.king[st.side > 0 ? 0 : 1] : -1;
        for (r = 0; r < 8; r++) for (f = 0; f < 8; f++) {
            var sq = r * 16 + f, p = screenPos(f, r), x = p[0], y = p[1];
            c.fillStyle = (f + r) % 2 ? '#b58863' : '#f0d9b5'; c.fillRect(x, y, s, s);
            if (last && (last.f === sq || last.t === sq)) { c.fillStyle = 'rgba(255,235,59,.4)'; c.fillRect(x, y, s, s); }
            if (sq === checkSq) { var g = c.createRadialGradient(x + s / 2, y + s / 2, s * 0.1, x + s / 2, y + s / 2, s * 0.6); g.addColorStop(0, 'rgba(255,0,0,.85)'); g.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = g; c.fillRect(x, y, s, s); }
            if (sq === sel) { c.fillStyle = 'rgba(102,187,106,.55)'; c.fillRect(x, y, s, s); }
            var v = st.b[sq];
            if (v) drawPiece(c, Math.abs(v), v > 0, x, y, s);
            if (tset[sq]) {
                if (st.b[sq] || tset[sq].fl & 1) { c.strokeStyle = 'rgba(46,125,50,.9)'; c.lineWidth = 5; c.beginPath(); c.arc(x + s / 2, y + s / 2, s * 0.44, 0, 6.2832); c.stroke(); }
                else { c.fillStyle = 'rgba(46,125,50,.85)'; c.beginPath(); c.arc(x + s / 2, y + s / 2, s * 0.15, 0, 6.2832); c.fill(); }
            }
            // coordinates
            c.font = 'bold ' + Math.round(s * 0.17) + 'px sans-serif'; c.fillStyle = (f + r) % 2 ? '#f0d9b5' : '#b58863'; c.textBaseline = 'top'; c.textAlign = 'left';
            var sx = playerSide > 0 ? f : 7 - f, sy = playerSide > 0 ? r : 7 - r;
            if (sx === 0) c.fillText(String(8 - r), x + 3, y + 2);
            c.textBaseline = 'bottom'; c.textAlign = 'right';
            if (sy === 7) c.fillText(String.fromCharCode(97 + f), x + s - 3, y + s - 2);
        }
        c.strokeStyle = '#5b4632'; c.lineWidth = 4; c.strokeRect(L.x0 - 2, L.y0 - 2, 8 * s + 4, 8 * s + 4);
        var lastTxt = '';
        if (moveList.length) { var lm = moveList[moveList.length - 1]; lastTxt = 'Ostatni ruch: ' + C.toAlg(lm.f) + '–' + C.toAlg(lm.t); }
        statusEl.innerHTML = msg + '<br><span style="font-size:17px;color:#cdb891">' + lastTxt + '</span>';
    }

    // ---- promotion chooser -------------------------------------------------------------------------------------------
    function askPromotion(cands) {
        pendingPromo = cands; promoEl.innerHTML = '';
        [5, 4, 3, 2].forEach(function (k) {
            var m = cands.filter(function (x) { return Math.abs(x.pr) === k; })[0]; if (!m) return;
            var cv = document.createElement('canvas'); cv.width = 84; cv.height = 84;
            drawPiece(cv.getContext('2d'), k, playerSide > 0, 0, 0, 84);
            cv.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); promoEl.classList.remove('show'); pendingPromo = null; doMove(m); });
            promoEl.appendChild(cv);
        });
        var p = screenPos(cands[0].t & 7, cands[0].t >> 4), w = 4 * 94 + 26, left = Math.min(Math.max(6, p[0] + L.cell / 2 - w / 2), L.W - w - 6);
        promoEl.style.left = left + 'px'; promoEl.style.top = Math.max(6, Math.min(L.H - 130, p[1] + (p[1] < L.H / 2 ? L.cell : -122))) + 'px';
        promoEl.classList.add('show');
    }

    // ---- input -------------------------------------------------------------------------------------------------------
    function tapSquare(sq) {
        if (over || thinking || st.side !== playerSide || pendingPromo) return;
        var v = st.b[sq];
        if (sel >= 0) {
            var cands = targets.filter(function (m) { return m.t === sq; });
            if (cands.length) { if (cands[0].pr) askPromotion(cands); else doMove(cands[0]); return; }
        }
        if (v && (v > 0) === (playerSide > 0)) {
            var moves = C.legalMoves(st).filter(function (m) { return m.f === sq; });
            if (moves.length) { sel = sq; targets = moves; draw(); return; }
            toast('Ta figura nie ma ruchu');
        }
        sel = -1; targets = []; draw();
    }
    canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (!L) return;
        var r = canvas.getBoundingClientRect(), sx = Math.floor((e.clientX - r.left - L.x0) / L.cell), sy = Math.floor((e.clientY - r.top - L.y0) / L.cell);
        if (sx < 0 || sy < 0 || sx > 7 || sy > 7) { if (!pendingPromo) { sel = -1; targets = []; draw(); } return; }
        tapSquare((playerSide > 0 ? sy : 7 - sy) * 16 + (playerSide > 0 ? sx : 7 - sx));
    });
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); newGame(); });

    KioskBar.addButton('Cofnij', undo);
    KioskBar.addButton('Nowa gra', function () { newGame(); });
    window.addEventListener('resize', function () { layout(); draw(); });
    window.SZACHY = {
        state: function () { return { fen: moveList.length, side: st.side, over: over, thinking: thinking, msg: msg, moves: moveList.map(function (m) { return C.toAlg(m.f) + C.toAlg(m.t); }) }; },
        rect: function () { return L; }, newGame: newGame, setLevel: function (l) { level = l; buildControls(); }, playerSide: function () { return playerSide; },
        tapAlg: function (a) { tapSquare((8 - +a[1]) * 16 + (a.charCodeAt(0) - 97)); }
    };
    newGame();
})();
