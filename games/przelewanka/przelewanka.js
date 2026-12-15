// Przelewanka (water sort): pour the top colour between tubes until every tube holds a single colour.
(function () {
    'use strict';
    var CAP = 4;                                   // layers per tube
    var COLORS = ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#fb8c00', '#8e24aa', '#00acc1', '#ec407a', '#8d6e63', '#c0ca33'];
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), ov = document.getElementById('ov');
    var W, H, tubes, selected = -1, undoStack = [], level = loadLevel(), won = false, layout = null;

    function loadLevel() {
        var q = /[?&]level=(\d+)/.exec(window.location.search);   // handy for testing
        if (q) return Math.max(1, +q[1]);
        try { return Math.max(1, +localStorage.getItem('przelewanka_level') || 1); } catch (e) { return 1; } }
    function saveLevel() { try { localStorage.setItem('przelewanka_level', String(level)); } catch (e) { /* ignore */ } }

    function colorsFor(l) { return Math.min(3 + Math.floor((l - 1) / 2), COLORS.length); }

    // ---- level generation (random fill, kept only if a quick search proves it solvable) -------------------------
    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function uniformFull(t) { return t.length === CAP && t.every(function (c) { return c === t[0]; }); }

    function canPour(t, a, b) {
        if (a === b || !t[a].length || t[b].length >= CAP) return false;
        return !t[b].length || t[b][t[b].length - 1] === t[a][t[a].length - 1];
    }
    function pourCount(t, a, b) {
        var top = t[a][t[a].length - 1], n = 0, i = t[a].length - 1;
        while (i >= 0 && t[a][i] === top) { n++; i--; }
        return Math.min(n, CAP - t[b].length);
    }
    function doPour(t, a, b) {
        var n = pourCount(t, a, b), c = t[a][t[a].length - 1];
        for (var i = 0; i < n; i++) { t[a].pop(); t[b].push(c); }
        return n;
    }
    function solved(t) { return t.every(function (x) { return !x.length || uniformFull(x); }); }

    function solvable(start) {
        var seen = {}, nodes = 0, LIMIT = 40000;
        function key(t) { return t.map(function (x) { return x.join(''); }).sort().join('|'); }
        function dfs(t) {
            if (solved(t)) return true;
            if (++nodes > LIMIT) return false;
            var k = key(t); if (seen[k]) return false; seen[k] = 1;
            for (var a = 0; a < t.length; a++) {
                if (!t[a].length || uniformFull(t[a])) continue;
                for (var b = 0; b < t.length; b++) {
                    if (!canPour(t, a, b)) continue;
                    // pointless: moving a uniform tube's content into an empty tube
                    if (!t[b].length && t[a].every(function (c) { return c === t[a][0]; })) continue;
                    var nt = t.map(function (x) { return x.slice(); });
                    doPour(nt, a, b);
                    if (dfs(nt)) return true;
                    if (nodes > LIMIT) return false;
                }
            }
            return false;
        }
        return dfs(start.map(function (x) { return x.slice(); }));
    }

    function generate(l) {
        var n = colorsFor(l), tries = 0, t;
        do {
            var pool = [];
            for (var c = 0; c < n; c++) for (var i = 0; i < CAP; i++) pool.push(c);
            shuffle(pool);
            t = [];
            for (var k = 0; k < n; k++) t.push(pool.slice(k * CAP, (k + 1) * CAP));
            t.push([], []);
            tries++;
        } while ((t.some(uniformFull) || !solvable(t)) && tries < 60);
        return t;
    }

    // ---- game flow ----------------------------------------------------------------------------------------------
    var startTubes = null;
    function newLevel(sameBoard) {
        if (!sameBoard || !startTubes) startTubes = generate(level);
        tubes = startTubes.map(function (x) { return x.slice(); });
        selected = -1; undoStack = []; won = false;
        ov.classList.remove('show');
        fit();
    }

    function tap(i) {
        if (won) return;
        if (selected < 0) { if (tubes[i].length) selected = i; }
        else if (selected === i) selected = -1;
        else if (canPour(tubes, selected, i)) {
            undoStack.push(tubes.map(function (x) { return x.slice(); }));
            doPour(tubes, selected, i);
            selected = -1;
            if (solved(tubes)) win();
        } else if (tubes[i].length) selected = i;    // switch selection
        else selected = -1;
        draw();
    }

    function win() {
        won = true;
        setTimeout(function () {
            ov.innerHTML = '<div>Brawo! Poziom ' + level + ' ukończony<br><span style="font-size:24px;font-weight:normal">Dotknij, aby zagrać dalej</span></div>';
            ov.classList.add('show');
        }, 500);
    }

    function undo() {
        if (!undoStack.length || won) return;
        tubes = undoStack.pop(); selected = -1; draw();
    }

    // ---- drawing ------------------------------------------------------------------------------------------------
    function fit() {
        W = canvas.width = window.innerWidth;
        H = canvas.height = window.innerHeight - 64;
        var n = tubes.length;
        var tw = Math.max(34, Math.min(84, Math.floor((W - 60) / n) - 14));
        var th = Math.max(150, Math.min(340, H - 150));
        var gap = Math.min(28, Math.floor((W - 40 - n * tw) / Math.max(1, n - 1)));
        var total = n * tw + (n - 1) * gap;
        layout = { tw: tw, th: th, gap: gap, x0: Math.round((W - total) / 2), y0: Math.round((H - th) / 2) + 20 };
        draw();
    }

    function tubeRect(i) { return { x: layout.x0 + i * (layout.tw + layout.gap), y: layout.y0 - (i === selected ? 28 : 0), w: layout.tw, h: layout.th }; }

    function roundBottom(x, y, w, h, r) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h - r); ctx.quadraticCurveTo(x, y + h, x + r, y + h);
        ctx.lineTo(x + w - r, y + h); ctx.quadraticCurveTo(x + w, y + h, x + w, y + h - r); ctx.lineTo(x + w, y); ctx.closePath();
    }

    function draw() {
        if (!layout) return;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = '#1d2229'; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#9bb0c8'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('Poziom ' + level, W / 2, 30);
        tubes.forEach(function (t, i) {
            var r = tubeRect(i), pad = 4, lh = (r.h - pad * 2) / CAP;
            ctx.save(); roundBottom(r.x, r.y, r.w, r.h, r.w / 2); ctx.clip();
            ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(r.x, r.y, r.w, r.h);
            t.forEach(function (c, k) {
                ctx.fillStyle = COLORS[c];
                ctx.fillRect(r.x + pad, r.y + r.h - pad - (k + 1) * lh, r.w - pad * 2, lh + 0.5);
            });
            ctx.restore();
            roundBottom(r.x, r.y, r.w, r.h, r.w / 2);
            ctx.lineWidth = i === selected ? 4 : 3; ctx.strokeStyle = i === selected ? '#ffd54f' : 'rgba(255,255,255,.55)'; ctx.stroke();
        });
    }

    function tubeAt(x, y) {
        for (var i = 0; i < tubes.length; i++) {
            var r = tubeRect(i), pad = 14;
            if (x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - 20 && y <= r.y + r.h + 20) return i;
        }
        return -1;
    }

    canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        var rect = canvas.getBoundingClientRect();
        var i = tubeAt(e.clientX - rect.left, e.clientY - rect.top);
        if (i >= 0) tap(i);
    });
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); level++; saveLevel(); startTubes = null; newLevel(false); });

    KioskBar.addButton('Cofnij', undo);
    KioskBar.addButton('Od nowa', function () { newLevel(true); });
    KioskBar.addButton('Nowa plansza', function () { newLevel(false); });
    window.addEventListener('resize', fit);
    newLevel(false);
})();
