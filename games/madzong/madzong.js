// Madżong pasjansowy (Mahjong solitaire), layout "żółw" (turtle): 144 tiles in 5 layers. Tap two free, matching tiles.
// Deals are built so that they are always solvable (pairs are assigned to tiles in a valid removal order).
(function () {
    'use strict';
    var params = new URLSearchParams(window.location.search);
    function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    var rng = params.get('seed') ? mulberry32(+params.get('seed')) : Math.random;
    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

    // ---------------------------------------------------------------------------------------------------------------
    // Layout: every tile occupies 2x2 half-units. Positions are [x, y, z].
    // ---------------------------------------------------------------------------------------------------------------
    function turtle() {
        var t = [], i, x, y;
        function row(z, y, x0, x1) { for (x = x0; x <= x1; x += 2) t.push({ x: x, y: y, z: z }); }
        row(0, 0, 2, 24); row(0, 2, 6, 20); row(0, 4, 4, 22); row(0, 6, 2, 24);
        row(0, 8, 2, 24); row(0, 10, 4, 22); row(0, 12, 6, 20); row(0, 14, 2, 24);
        t.push({ x: 0, y: 7, z: 0 }, { x: 26, y: 7, z: 0 }, { x: 28, y: 7, z: 0 });      // side tiles
        for (y = 2; y <= 12; y += 2) row(1, y, 8, 18);
        for (y = 4; y <= 10; y += 2) row(2, y, 10, 16);
        for (y = 6; y <= 8; y += 2) row(3, y, 12, 14);
        t.push({ x: 13, y: 7, z: 4 });
        return t;
    }

    // Face ids: 0-8 dots, 9-17 bamboo, 18-26 characters, 27-30 winds, 31-33 dragons, 34-37 flowers, 38-41 seasons.
    function cls(f) { return f >= 38 ? 'S' : f >= 34 ? 'F' : f; }         // flowers match any flower, seasons any season
    function matches(a, b) { return cls(a) === cls(b); }

    function isFree(t, set) {
        for (var i = 0; i < set.length; i++) {
            var r = set[i];
            if (r === t) continue;
            var dy = Math.abs(r.y - t.y);
            if (r.z === t.z + 1 && Math.abs(r.x - t.x) < 2 && dy < 2) return false;     // covered
        }
        var left = false, right = false;
        for (i = 0; i < set.length; i++) {
            r = set[i];
            if (r === t || r.z !== t.z || Math.abs(r.y - t.y) >= 2) continue;
            if (r.x === t.x - 2) left = true; else if (r.x === t.x + 2) right = true;
        }
        return !(left && right);
    }

    // Build pairs from a multiset of faces and assign them to tiles in a valid removal order.
    function assign(tiles, faces) {
        for (var attempt = 0; attempt < 200; attempt++) {
            var groups = {}, pairs = [];
            faces.forEach(function (f) { (groups[cls(f)] = groups[cls(f)] || []).push(f); });
            Object.keys(groups).forEach(function (k) { var g = shuffle(groups[k].slice()); for (var i = 0; i + 1 < g.length; i += 2) pairs.push([g[i], g[i + 1]]); });
            shuffle(pairs);
            var set = tiles.slice(), order = [], ok = true;
            for (var p = 0; p < pairs.length && ok; p++) {
                var free = set.filter(function (t) { return isFree(t, set); });
                if (free.length < 2) { ok = false; break; }
                var a = free.splice(Math.floor(rng() * free.length), 1)[0];
                var b = free[Math.floor(rng() * free.length)];
                a.face = pairs[p][0]; b.face = pairs[p][1];
                order.push([a, b]);
                set.splice(set.indexOf(a), 1); set.splice(set.indexOf(b), 1);
            }
            if (ok) return order;
        }
        return null;
    }

    function allFaces() {
        var f = [], i, k;
        for (i = 0; i < 34; i++) for (k = 0; k < 4; k++) f.push(i);
        for (i = 34; i < 42; i++) f.push(i);
        return f;
    }

    // ---------------------------------------------------------------------------------------------------------------
    // State
    // ---------------------------------------------------------------------------------------------------------------
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), ov = document.getElementById('ov'), toastEl = document.getElementById('toast');
    var tableEl = document.getElementById('table');
    var tiles = [], removedStack = [], sel = null, hint = null, won = false, solution = [], moves = 0;
    var L = null;

    function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.classList.remove('show'); }, 2200); }

    function alive() { return tiles.filter(function (t) { return !t.removed; }); }
    function free() { var a = alive(); return a.filter(function (t) { return isFree(t, a); }); }
    function findPair() {
        var f = free();
        for (var i = 0; i < f.length; i++) for (var j = i + 1; j < f.length; j++) if (matches(f[i].face, f[j].face)) return [f[i], f[j]];
        return null;
    }

    function newGame() {
        tiles = turtle();
        solution = assign(tiles, allFaces());
        tiles.forEach(function (t) { t.removed = false; });
        removedStack = []; sel = null; hint = null; won = false; moves = 0;
        ov.classList.remove('show');
        layout(); draw(); updateTitle();
    }

    function remove(a, b) {
        a.removed = b.removed = true; removedStack.push([a, b]); sel = null; hint = null; moves++;
        draw(); updateTitle();
        if (!alive().length) {
            won = true;
            setTimeout(function () {
                ov.innerHTML = '<div>Brawo! Wszystkie płytki usunięte<br><span style="font-size:24px;font-weight:normal">Ruchy: ' + moves + ' · dotknij, aby zagrać ponownie</span></div>';
                ov.classList.add('show');
            }, 400);
        } else if (!findPair()) {
            toast('Brak ruchów: użyj „Wymieszaj”');
        }
    }

    function undo() {
        if (!removedStack.length || won) return;
        var p = removedStack.pop(); p[0].removed = p[1].removed = false; sel = null; hint = null; moves = Math.max(0, moves - 1);
        draw(); updateTitle();
    }

    function shuffleRemaining() {
        if (won) return;
        var a = alive(), faces = a.map(function (t) { return t.face; });
        var order = assign(a, faces);
        if (order) { solution = order; sel = null; hint = null; draw(); toast('Płytki przemieszane'); if (!findPair()) toast('Nadal brak ruchów, wymieszaj jeszcze raz'); }
    }

    function showHint() {
        if (won) return;
        var p = findPair();
        if (!p) { toast('Brak ruchów: użyj „Wymieszaj”'); return; }
        hint = p; draw();
        clearTimeout(showHint.t); showHint.t = setTimeout(function () { hint = null; draw(); }, 1600);
    }

    function updateTitle() {
        var t = document.querySelector('#kbar .ktitle');
        if (t) t.textContent = 'Płytek: ' + alive().length;
    }

    // ---------------------------------------------------------------------------------------------------------------
    // Layout & drawing
    // ---------------------------------------------------------------------------------------------------------------
    function layout() {
        var dpr = window.devicePixelRatio || 1, W = tableEl.clientWidth, H = tableEl.clientHeight;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        var depth = 5;
        var uy = Math.floor((H - 16 - depth * 5) / 16), ux = Math.min(Math.floor(uy / 1.16), Math.floor((W - 16 - depth * 5) / 30));
        L = { dpr: dpr, W: W, H: H, ux: ux, uy: uy, depth: depth, x0: Math.round((W - 30 * ux) / 2) + 2 * depth, y0: Math.round((H - 16 * uy) / 2) + 2 * depth };
    }

    function px(t) { return L.x0 + t.x * L.ux - t.z * L.depth; }
    function py(t) { return L.y0 + t.y * L.uy - t.z * L.depth; }

    var COL = { red: '#c62828', green: '#1b7a34', blue: '#1565c0', black: '#222' };

    function circle(c, x, y, r, color) {
        c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
    }
    function dot(c, x, y, r, color) { circle(c, x, y, r, color); circle(c, x, y, r * 0.6, '#fff'); circle(c, x, y, r * 0.32, color); }
    function stick(c, x, y, w, h, color) {
        c.fillStyle = color; c.beginPath();
        var r = w / 2; c.moveTo(x - w / 2, y - h / 2 + r); c.arc(x, y - h / 2 + r, r, 3.1416, 0); c.lineTo(x + w / 2, y + h / 2 - r); c.arc(x, y + h / 2 - r, r, 0, 3.1416); c.closePath(); c.fill();
        c.fillStyle = '#e8f5e9'; c.fillRect(x - w / 2, y - h * 0.08, w, Math.max(1.5, h * 0.06));
    }
    function text(c, s, x, y, size, color) {
        c.fillStyle = color; c.font = 'bold ' + size + 'px "Noto Sans CJK SC","Noto Sans CJK JP","Droid Sans Fallback","Noto Sans SC",sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y);
    }

    var DOTS = {
        1: [[0, 0]], 2: [[0, -0.5], [0, 0.5]], 3: [[-0.5, -0.6], [0, 0], [0.5, 0.6]],
        4: [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]], 5: [[-0.5, -0.5], [0.5, -0.5], [0, 0], [-0.5, 0.5], [0.5, 0.5]],
        6: [[-0.5, -0.66], [0.5, -0.66], [-0.5, 0], [0.5, 0], [-0.5, 0.66], [0.5, 0.66]],
        7: [[-0.5, -0.66], [0.5, -0.66], [-0.5, 0], [0.5, 0], [-0.5, 0.66], [0.5, 0.66], [0, -0.05]],
        8: [[-0.5, -0.78], [0.5, -0.78], [-0.5, -0.26], [0.5, -0.26], [-0.5, 0.26], [0.5, 0.26], [-0.5, 0.78], [0.5, 0.78]],
        9: [[-0.6, -0.66], [0, -0.66], [0.6, -0.66], [-0.6, 0], [0, 0], [0.6, 0], [-0.6, 0.66], [0, 0.66], [0.6, 0.66]]
    };
    var STICKS = {
        1: [[0, 0]], 2: [[0, -0.5], [0, 0.5]], 3: [[0, -0.5], [-0.45, 0.5], [0.45, 0.5]],
        4: [[-0.45, -0.5], [0.45, -0.5], [-0.45, 0.5], [0.45, 0.5]], 5: [[-0.5, -0.5], [0.5, -0.5], [0, 0], [-0.5, 0.5], [0.5, 0.5]],
        6: [[-0.6, -0.5], [0, -0.5], [0.6, -0.5], [-0.6, 0.5], [0, 0.5], [0.6, 0.5]],
        7: [[0, -0.85], [-0.6, -0.1], [0, -0.1], [0.6, -0.1], [-0.6, 0.6], [0, 0.6], [0.6, 0.6]],
        8: [[-0.75, -0.5], [-0.25, -0.5], [0.25, -0.5], [0.75, -0.5], [-0.75, 0.5], [-0.25, 0.5], [0.25, 0.5], [0.75, 0.5]],
        9: [[-0.6, -0.7], [0, -0.7], [0.6, -0.7], [-0.6, 0], [0, 0], [0.6, 0], [-0.6, 0.7], [0, 0.7], [0.6, 0.7]]
    };
    var NUM_CH = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
    var WIND_CH = ['東', '南', '西', '北'], WIND_ASCII = ['E', 'S', 'W', 'N'];

    function drawFace(c, f, cx, cy, w, h) {           // (cx, cy) centre of the face area, w x h available
        var k, n, pts, i;
        if (f < 9) {                                   // dots
            n = f + 1; pts = DOTS[n];
            if (n === 1) { dot(c, cx, cy, Math.min(w, h) * 0.42, COL.red); return; }
            var minD = 1e9, j;
            for (i = 0; i < pts.length; i++) for (j = i + 1; j < pts.length; j++) minD = Math.min(minD, Math.hypot((pts[i][0] - pts[j][0]) * w * 0.42, (pts[i][1] - pts[j][1]) * h * 0.42));
            var r = Math.min(minD * 0.47, Math.min(w, h) * 0.3);
            for (i = 0; i < pts.length; i++) dot(c, cx + pts[i][0] * w * 0.42, cy + pts[i][1] * h * 0.42, r, (n === 5 && i === 2) || (n === 7 && i === 6) ? COL.red : (i % 3 === 0 ? COL.green : COL.blue));
        } else if (f < 18) {                           // bamboo
            n = f - 8; pts = STICKS[n];
            if (n === 1) { stick(c, cx, cy + h * 0.05, w * 0.26, h * 0.7, COL.green); circle(c, cx, cy - h * 0.2, w * 0.1, COL.red); return; }
            var sw = w * (n >= 7 ? 0.15 : 0.18), sh = h * (n >= 6 ? 0.34 : 0.42);
            for (i = 0; i < pts.length; i++) stick(c, cx + pts[i][0] * w * 0.4, cy + pts[i][1] * h * 0.4, sw, sh, (n === 5 && i === 2) || (n === 7 && i === 0) ? COL.red : COL.green);
        } else if (f < 27) {                           // characters
            k = f - 18; text(c, NUM_CH[k], cx, cy - h * 0.2, h * 0.4, k === 0 || k === 8 ? COL.black : COL.blue);
            text(c, '萬', cx, cy + h * 0.22, h * 0.36, COL.red);
        } else if (f < 31) {                           // winds
            k = f - 27; text(c, WIND_CH[k], cx, cy, h * 0.6, COL.black);
            c.font = 'bold ' + Math.round(h * 0.16) + 'px sans-serif'; c.fillStyle = '#777'; c.textAlign = 'right'; c.fillText(WIND_ASCII[k], cx + w * 0.44, cy + h * 0.42);
        } else if (f < 34) {                           // dragons
            k = f - 31;
            if (k === 0) text(c, '中', cx, cy, h * 0.62, COL.red);
            else if (k === 1) text(c, '發', cx, cy, h * 0.6, COL.green);
            else { c.strokeStyle = COL.blue; c.lineWidth = Math.max(2, w * 0.07); c.strokeRect(cx - w * 0.3, cy - h * 0.34, w * 0.6, h * 0.68); c.strokeRect(cx - w * 0.17, cy - h * 0.2, w * 0.34, h * 0.4); }
        } else if (f < 38) {                           // flowers: petals in four colours
            k = f - 34; var cols = ['#e91e63', '#ff7043', '#8e24aa', '#f9a825'];
            for (i = 0; i < 5; i++) { var a = i * 1.2566 - 1.5708; circle(c, cx + Math.cos(a) * w * 0.2, cy - h * 0.06 + Math.sin(a) * w * 0.2, w * 0.15, cols[k]); }
            circle(c, cx, cy - h * 0.06, w * 0.1, '#ffee58');
            text(c, String(k + 1), cx, cy + h * 0.32, h * 0.22, COL.red);
        } else {                                       // seasons: sun-like badge in four colours
            k = f - 38; var sc = ['#43a047', '#e53935', '#fb8c00', '#1e88e5'];
            for (i = 0; i < 8; i++) { a = i * 0.7854; c.strokeStyle = sc[k]; c.lineWidth = Math.max(2, w * 0.06); c.beginPath(); c.moveTo(cx + Math.cos(a) * w * 0.16, cy - h * 0.06 + Math.sin(a) * w * 0.16); c.lineTo(cx + Math.cos(a) * w * 0.34, cy - h * 0.06 + Math.sin(a) * w * 0.34); c.stroke(); }
            circle(c, cx, cy - h * 0.06, w * 0.15, sc[k]);
            text(c, String(k + 1), cx, cy + h * 0.32, h * 0.22, COL.blue);
        }
    }

    function roundRect(c, x, y, w, h, r) {
        c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    }

    function draw() {
        if (!L) return;
        var c = ctx; c.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
        c.clearRect(0, 0, L.W, L.H);
        var a = alive(), freeSet = {};
        a.forEach(function (t) { freeSet[a.indexOf(t)] = isFree(t, a); });
        var order = a.map(function (t, i) { return { t: t, free: freeSet[i] }; })
            .sort(function (p, q) { return (p.t.z - q.t.z) || (p.t.x - q.t.x) || (p.t.y - q.t.y); });
        var w = 2 * L.ux, h = 2 * L.uy, d = L.depth;
        order.forEach(function (o) {
            var t = o.t, x = px(t), y = py(t);
            // side (the tile's thickness) then the face
            c.fillStyle = '#0f6b3c'; roundRect(c, x + d, y + d, w, h, 6); c.fill();
            c.fillStyle = '#d9c9a0'; roundRect(c, x + d * 0.5, y + d * 0.5, w, h, 6); c.fill();
            var isSel = sel === t, isHint = hint && (hint[0] === t || hint[1] === t);
            c.fillStyle = isSel ? '#ffe58a' : isHint ? '#b9f6ca' : (o.free ? '#fbf6e4' : '#e4dcc0');
            roundRect(c, x, y, w, h, 6); c.fill();
            c.lineWidth = 1; c.strokeStyle = 'rgba(0,0,0,.35)'; c.stroke();
            if (isSel || isHint) { c.lineWidth = 3; c.strokeStyle = isSel ? '#f9a825' : '#2e7d32'; roundRect(c, x + 1, y + 1, w - 2, h - 2, 6); c.stroke(); }
            drawFace(c, t.face, x + w / 2, y + h / 2, w - 8, h - 8);
            if (!o.free) { c.fillStyle = 'rgba(40,40,60,.12)'; roundRect(c, x, y, w, h, 6); c.fill(); }
        });
    }

    // ---------------------------------------------------------------------------------------------------------------
    // Input
    // ---------------------------------------------------------------------------------------------------------------
    function tileAt(mx, my) {
        var a = alive().sort(function (p, q) { return (q.z - p.z) || (q.x - p.x) || (q.y - p.y); }), w = 2 * L.ux, h = 2 * L.uy, d = L.depth;
        for (var i = 0; i < a.length; i++) {
            var x = px(a[i]), y = py(a[i]);
            if (mx >= x && mx <= x + w + d && my >= y && my <= y + h + d) return a[i];
        }
        return null;
    }

    canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (won) return;
        var r = canvas.getBoundingClientRect(), t = tileAt(e.clientX - r.left, e.clientY - r.top);
        if (!t) { sel = null; draw(); return; }
        var a = alive();
        if (!isFree(t, a)) { toast('Ta płytka jest zablokowana'); return; }
        if (sel === t) { sel = null; draw(); return; }
        if (sel && matches(sel.face, t.face)) { remove(sel, t); return; }
        sel = t; draw();
    });
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); newGame(); });

    KioskBar.addButton('Cofnij', undo);
    KioskBar.addButton('Podpowiedź', showHint);
    KioskBar.addButton('Wymieszaj', shuffleRemaining);
    KioskBar.addButton('Nowa gra', newGame);
    window.addEventListener('resize', function () { layout(); draw(); });
    window.addEventListener('load', function () { updateTitle(); });

    window.MADZONG = {
        state: function () { return { left: alive().length, free: free().length, hasMove: !!findPair(), total: tiles.length }; },
        solution: function () { return solution; },
        rect: function (t) { return { x: px(t), y: py(t), w: 2 * L.ux, h: 2 * L.uy }; },
        remove: remove, tiles: function () { return tiles; }, isFree: isFree, alive: alive, matches: matches, findPair: findPair
    };
    newGame();
})();
