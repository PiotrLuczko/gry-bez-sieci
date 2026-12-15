// Puzzle: jigsaw puzzles from pictures drawn in pictures.js, with 6 to 96 pieces. Pieces float freely on the table; pieces that fit snap together.
// The unfinished puzzle is kept in localStorage, so it survives leaving the game.
(function () {
    'use strict';
    var PICS = window.PUZZLE_PICTURES, JG = window.JIGSAW;
    var LEVELS = [
        { n: 6, cols: 3, rows: 2, pw: 160, ph: 160, label: 'dla maluchów' },
        { n: 12, cols: 4, rows: 3, pw: 124, ph: 110, label: 'łatwe' },
        { n: 24, cols: 6, rows: 4, pw: 88, ph: 88, label: 'średnie' },
        { n: 54, cols: 9, rows: 6, pw: 66, ph: 66, label: 'trudne' },
        { n: 96, cols: 12, rows: 8, pw: 55, ph: 55, label: 'dla mistrzów' }
    ];
    var TB = 56;                                                                       // height of the tool strip under the table
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), tableEl = document.getElementById('table'), picker = document.getElementById('picker');
    var infoEl = document.getElementById('info'), winEl = document.getElementById('win'), previewEl = document.getElementById('preview'), pv = document.getElementById('pv');
    var hitCtx = document.createElement('canvas').getContext('2d');
    var AW = 960, AH = 480, bg = null, game = null, drag = null, dirty = true, sel = 0, best = {}, muted = false, drawCount = 0;
    var actx = null, master = null, soundLog = [], muteBtn = null;
    try { muted = localStorage.getItem('puzzle_muted') === '1'; best = JSON.parse(localStorage.getItem('puzzle_best') || '{}') || {}; sel = Math.min(PICS.length - 1, parseInt(localStorage.getItem('puzzle_sel') || '0', 10) || 0); } catch (e) { }

    // ---------- sound ----------
    function initAudio() {
        if (!actx) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { actx = new AC(); master = actx.createGain(); master.gain.value = 0.6; master.connect(actx.destination); } catch (e) { actx = null; return; } }
        if (actx.state === 'suspended' && actx.resume) actx.resume();
    }
    function tone(f0, f1, dur, type, vol, delay) {
        if (!actx || !master) return; var t = actx.currentTime + (delay || 0), o = actx.createOscillator(), g = actx.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.03);
    }
    function sfx(n) {
        if (muted) return; soundLog.push(n); if (soundLog.length > 300) soundLog.shift();
        if (n === 'grab') tone(520, 640, 0.05, 'sine', 0.07);
        else if (n === 'drop') { tone(240, 130, 0.09, 'triangle', 0.14); }
        else if (n === 'snap') { tone(700, 1000, 0.06, 'square', 0.05); tone(1400, 1400, 0.1, 'sine', 0.11, 0.05); }
        else if (n === 'hint') { tone(880, 1320, 0.12, 'sine', 0.1); tone(1320, 1760, 0.12, 'sine', 0.08, 0.12); }
        else if (n === 'mix') { for (var i = 0; i < 6; i++) tone(300 + Math.random() * 500, 200, 0.06, 'triangle', 0.07, i * 0.04); }
        else if (n === 'ui') tone(800, 800, 0.04, 'sine', 0.08);
        else if (n === 'win') [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, f, i < 6 ? 0.16 : 0.5, 'triangle', 0.14, i * 0.14); });
    }
    function muteLabel() { return muted ? 'Dźwięk wył.' : 'Dźwięk wł.'; }
    function toggleMute() { muted = !muted; try { localStorage.setItem('puzzle_muted', muted ? '1' : '0'); } catch (e) { } if (muteBtn) muteBtn.textContent = muteLabel(); if (!muted) { initAudio(); sfx('ui'); } }

    // ---------- helpers ----------
    function fmt(sec) { sec = Math.floor(sec); var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; }
    function now() { return Date.now(); }
    function elapsed() { return game ? game.acc + (game.running ? (now() - game.since) / 1000 : 0) : 0; }
    function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function bbox(g) {
        var J = game.J, b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
        J.groups[g].forEach(function (id) { var p = J.pieces[id]; b.x0 = Math.min(b.x0, p.x); b.y0 = Math.min(b.y0, p.y); b.x1 = Math.max(b.x1, p.x + J.pw); b.y1 = Math.max(b.y1, p.y + J.ph); });
        return b;
    }
    function clampGroup(g) {                                                           // keep the group inside the table
        var b = bbox(g), dx = 0, dy = 0;
        if (b.x1 - b.x0 <= AW) dx = Math.max(0 - b.x0, 0) - Math.max(b.x1 - AW, 0);
        if (b.y1 - b.y0 <= AH) dy = Math.max(0 - b.y0, 0) - Math.max(b.y1 - AH, 0);
        if (dx || dy) game.J.moveGroup(g, dx, dy);
    }

    // ---------- layout and drawing ----------
    function layout() {
        AW = tableEl.clientWidth; AH = tableEl.clientHeight - TB;
        canvas.width = AW; canvas.height = AH; canvas.style.width = AW + 'px'; canvas.style.height = AH + 'px';
        bg = document.createElement('canvas'); bg.width = AW; bg.height = AH; var c = bg.getContext('2d');
        var g = c.createRadialGradient(AW / 2, AH / 2, 40, AW / 2, AH / 2, Math.max(AW, AH) * 0.7); g.addColorStop(0, '#2f6a49'); g.addColorStop(1, '#173a29'); c.fillStyle = g; c.fillRect(0, 0, AW, AH);
        c.strokeStyle = 'rgba(255,255,255,.035)'; c.lineWidth = 2; for (var x = -AH; x < AW; x += 26) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + AH, AH); c.stroke(); }
        if (game) { game.J.order.forEach(clampGroup); }
        dirty = true;
    }
    function draw() {
        drawCount++;
        var c = ctx; c.drawImage(bg, 0, 0);
        if (!game) return;
        var J = game.J, pad = game.pad, t = now();
        if (game.done) {                                                               // finished: show the whole picture without the seams
            var p0 = J.pieces[0]; c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(Math.round(p0.x) + 6, Math.round(p0.y) + 8, game.pic.width, game.pic.height);
            c.drawImage(game.pic, Math.round(p0.x), Math.round(p0.y)); c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(Math.round(p0.x) - 2, Math.round(p0.y) - 2, game.pic.width + 4, game.pic.height + 4); return;
        }
        J.order.forEach(function (g) { J.groups[g].forEach(function (id) { var p = J.pieces[id]; c.drawImage(game.bmp[id], Math.round(p.x) - pad, Math.round(p.y) - pad); }); });
        if (game.hint && t < game.hint.until) {
            c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = 'rgba(255,224,60,' + (0.55 + 0.45 * Math.sin(t / 90)) + ')';
            game.hint.ids.forEach(function (id) { var p = J.pieces[id]; J.path(c, p.r, p.c, Math.round(p.x), Math.round(p.y)); c.stroke(); });
        } else if (game.hint) game.hint = null;
    }
    function frame() { requestAnimationFrame(frame); if (game && game.hint) dirty = true; if (!dirty) return; dirty = false; draw(); }

    // ---------- pieces ----------
    function renderPicture(pic, W, H) { var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d'); c.scale(W / 1200, H / 800); pic.draw(c); return cv; }
    function buildBitmaps(G) {
        var J = G.J, pad = Math.round(0.26 * Math.max(J.pw, J.ph)) + 3; G.pad = pad; G.bmp = [];
        J.pieces.forEach(function (p) {
            var cv = document.createElement('canvas'); cv.width = J.pw + 2 * pad; cv.height = J.ph + 2 * pad; var g = cv.getContext('2d');
            g.lineJoin = 'round'; g.save(); J.path(g, p.r, p.c, pad, pad); g.clip(); g.drawImage(G.pic, pad - p.c * J.pw, pad - p.r * J.ph);
            g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.4)'; g.save(); g.translate(1.5, 1.5); J.path(g, p.r, p.c, pad, pad); g.stroke(); g.restore();
            g.strokeStyle = 'rgba(0,0,0,.28)'; g.save(); g.translate(-1.5, -1.5); J.path(g, p.r, p.c, pad, pad); g.stroke(); g.restore();
            g.restore(); J.path(g, p.r, p.c, pad, pad); g.lineWidth = 1.6; g.strokeStyle = 'rgba(25,15,5,.75)'; g.stroke();
            G.bmp.push(cv);
        });
    }
    function scatterAll() {
        var J = game.J, rnd = Math.random;
        J.scatter(6, 6, AW - 6, AH - 6, rnd); shuffle(J.order, rnd);
    }
    function startGame(pi, lv, seed, restore) {
        var L = LEVELS[lv], pic = PICS[pi];
        var G = { pi: pi, lv: lv, pic: null, seed: seed || (1 + Math.floor(Math.random() * 1e9)), acc: 0, since: now(), running: false, done: false, hint: null, J: null, bmp: null, pad: 0 };
        G.pic = renderPicture(pic, L.cols * L.pw, L.rows * L.ph);
        G.J = JG.create({ cols: L.cols, rows: L.rows, pw: L.pw, ph: L.ph, seed: G.seed });
        game = G; drag = null;
        if (restore && restore.p && restore.p.length === L.n) {
            var J = G.J; J.groups = {}; restore.p.forEach(function (q, i) { var p = J.pieces[i]; p.x = q[0]; p.y = q[1]; p.g = q[2]; (J.groups[q[2]] = J.groups[q[2]] || []).push(i); });
            J.order = (restore.order || []).filter(function (g) { return J.groups[g]; }); Object.keys(J.groups).forEach(function (g) { g = +g; if (J.order.indexOf(g) < 0) J.order.push(g); });
            G.acc = restore.el || 0;
        } else scatterAll();
        buildBitmaps(G);
        G.J.order.forEach(clampGroup);
        G.running = true; G.since = now();
        picker.classList.remove('show'); winEl.classList.remove('show'); previewEl.classList.remove('show');
        try { localStorage.setItem('puzzle_sel', String(pi)); } catch (e) { }
        save(); refreshInfo(); dirty = true;
    }
    function save() {
        if (!game) return; var J = game.J;
        try {
            if (game.done) { localStorage.removeItem('puzzle_game'); return; }
            localStorage.setItem('puzzle_game', JSON.stringify({ pi: game.pi, lv: game.lv, seed: game.seed, el: elapsed(), p: J.pieces.map(function (p) { return [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, p.g]; }), order: J.order }));
        } catch (e) { }
    }
    function savedGame() { try { var o = JSON.parse(localStorage.getItem('puzzle_game') || 'null'); if (o && PICS[o.pi] && LEVELS[o.lv]) return o; } catch (e) { } return null; }

    // ---------- play ----------
    function pt(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault(); initAudio(); if (!game || game.done || drag) return;
        var p = pt(e), id = game.J.hit(hitCtx, p.x, p.y); if (id < 0) return;
        var g = game.J.pieces[id].g; game.J.bringToFront(g); drag = { id: e.pointerId, g: g, x: p.x, y: p.y };
        try { canvas.setPointerCapture(e.pointerId); } catch (x) { }
        game.hint = null; sfx('grab'); dirty = true;
    });
    canvas.addEventListener('pointermove', function (e) {
        if (!drag || e.pointerId !== drag.id) return; e.preventDefault();
        var p = pt(e); game.J.moveGroup(drag.g, p.x - drag.x, p.y - drag.y); drag.x = p.x; drag.y = p.y; clampGroup(drag.g); dirty = true;
    });
    function release(e) {
        if (!drag || e.pointerId !== drag.id) return; var g = drag.g; drag = null; drop(g);
    }
    canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
    function drop(g) {
        var J = game.J, r = J.settle(g);
        if (r.merged) { J.bringToFront(r.group); clampGroup(r.group); sfx('snap'); } else sfx('drop');
        dirty = true; refreshInfo();
        if (J.solved()) finish(); else save();
    }
    function finish() {
        game.acc = elapsed(); game.done = true; game.running = false; var J = game.J;
        var pic = game.pic, p0 = J.pieces[0];                                          // centre the finished picture on the table
        p0.x = Math.round((AW - pic.width) / 2); p0.y = Math.round((AH - pic.height) / 2); dirty = true;
        var key = PICS[game.pi].id + ':' + LEVELS[game.lv].n, t = Math.round(game.acc), rec = !best[key] || t < best[key];
        if (rec) { best[key] = t; try { localStorage.setItem('puzzle_best', JSON.stringify(best)); } catch (e) { } }
        document.getElementById('winText').textContent = 'Brawo! Ułożone w ' + fmt(t) + (rec ? ' – nowy rekord!' : ' (rekord ' + fmt(best[key]) + ')');
        winEl.classList.add('show'); sfx('win'); save(); refreshInfo();
    }
    function refreshInfo() {
        if (!game) { infoEl.textContent = ''; return; }
        var left = Object.keys(game.J.groups).length - 1;
        infoEl.textContent = PICS[game.pi].name + ' · ' + LEVELS[game.lv].n + ' el. · zostało połączeń: ' + left + ' · ' + fmt(elapsed());
    }
    setInterval(function () { if (game && game.running) refreshInfo(); }, 500);
    setInterval(function () { if (game && game.running && !drag) save(); }, 10000);

    function hint() {
        if (!game || game.done) return; var J = game.J, cand = [];
        J.pieces.forEach(function (p) { [[0, 1], [1, 0]].forEach(function (d) { var rr = p.r + d[0], cc = p.c + d[1]; if (rr >= J.rows || cc >= J.cols) return; var q = J.pieces[rr * J.cols + cc]; if (q.g !== p.g) cand.push([p.id, q.id]); }); });
        if (!cand.length) return; var h = cand[Math.floor(Math.random() * cand.length)];
        J.bringToFront(J.pieces[h[0]].g); J.bringToFront(J.pieces[h[1]].g); game.hint = { ids: h, until: now() + 2500 }; sfx('hint'); dirty = true;
    }
    function mix() {                                                                   // scatter all groups again
        if (!game || game.done) return; var J = game.J;
        shuffle(J.order.slice(), Math.random).forEach(function (g) { var b = bbox(g), w = b.x1 - b.x0, h = b.y1 - b.y0; J.moveGroup(g, 6 + Math.random() * Math.max(0, AW - 12 - w) - b.x0, 6 + Math.random() * Math.max(0, AH - 12 - h) - b.y0); });
        shuffle(J.order, Math.random); sfx('mix'); dirty = true; save();
    }
    function showPreview() {
        if (!game) return; var w = 480, h = 320; pv.width = w; pv.height = h; pv.getContext('2d').drawImage(game.pic, 0, 0, w, h); previewEl.classList.add('show'); sfx('ui');
    }
    previewEl.addEventListener('click', function () { previewEl.classList.remove('show'); });

    // ---------- picture and level chooser ----------
    var thumbs = [];
    function buildPicker() {
        var sg = savedGame(), h = '<div class="head"><h3>Puzzle – wybierz obrazek</h3>';
        if (game && !game.done) h += '<button id="pBack">Wróć do układanki</button>'; else if (sg) h += '<button id="pCont">Kontynuuj: ' + PICS[sg.pi].name + ' (' + LEVELS[sg.lv].n + ')</button>';
        h += '</div><div class="grid"></div><h4>Ile kawałków?</h4><div class="lv"></div>';
        picker.innerHTML = h; var grid = picker.querySelector('.grid'), lv = picker.querySelector('.lv');
        PICS.forEach(function (p, i) {
            var b = document.createElement('button'); b.className = 'pic' + (i === sel ? ' cur' : ''); var cv = thumbs[i]; if (!cv) { cv = thumbs[i] = document.createElement('canvas'); cv.width = 180; cv.height = 120; }         // the picture stays drawn when the chooser is rebuilt
            b.appendChild(cv); b.appendChild(document.createTextNode(p.name));
            b.addEventListener('click', function () { initAudio(); sel = i; sfx('ui'); Array.prototype.forEach.call(grid.children, function (x, k) { x.className = 'pic' + (k === sel ? ' cur' : ''); }); refreshLevels(); });
            grid.appendChild(b);
        });
        LEVELS.forEach(function (L, i) { var b = document.createElement('button'); b.addEventListener('click', function () { initAudio(); startGame(sel, i); }); lv.appendChild(b); });
        function refreshLevels() { Array.prototype.forEach.call(lv.children, function (b, i) { var t = best[PICS[sel].id + ':' + LEVELS[i].n]; b.innerHTML = '<b>' + LEVELS[i].n + '</b>' + LEVELS[i].label + (t ? '<small>rekord ' + fmt(t) + '</small>' : '<small>&nbsp;</small>'); }); }
        refreshLevels();
        var bb = document.getElementById('pBack'); if (bb) bb.addEventListener('click', function () { initAudio(); picker.classList.remove('show'); if (game) { game.running = true; game.since = now(); } });
        var bc = document.getElementById('pCont'); if (bc) bc.addEventListener('click', function () { initAudio(); startGame(sg.pi, sg.lv, sg.seed, sg); });
    }
    function drawThumbs() {                                                            // pictures are drawn one after another so the chooser opens at once
        var i = 0; (function next() { if (i >= PICS.length || !picker.classList.contains('show')) return; var cv = thumbs[i]; if (!cv.drawn) { var g = cv.getContext('2d'); g.save(); g.scale(cv.width / 1200, cv.height / 800); PICS[i].draw(g); g.restore(); cv.drawn = true; } i++; setTimeout(next, 0); })();
    }
    function openPicker() {
        if (game && game.running) { game.acc = elapsed(); game.running = false; save(); }
        previewEl.classList.remove('show'); buildPicker(); picker.classList.add('show'); drawThumbs();
    }
    document.getElementById('bPick').addEventListener('click', function () { initAudio(); sfx('ui'); openPicker(); });
    document.getElementById('bPrev').addEventListener('click', function () { initAudio(); showPreview(); });
    document.getElementById('bHint').addEventListener('click', function () { initAudio(); hint(); });
    document.getElementById('bMix').addEventListener('click', function () { initAudio(); mix(); });
    document.getElementById('bAgain').addEventListener('click', function () { initAudio(); startGame(game.pi, game.lv); });
    document.getElementById('bNext').addEventListener('click', function () { initAudio(); openPicker(); });

    KioskBar.addButton(muteLabel(), toggleMute, function (b) { muteBtn = b; });
    window.addEventListener('resize', layout);
    document.addEventListener('visibilitychange', function () { if (document.hidden) { if (game && game.running) { game.acc = elapsed(); game.since = now(); } save(); } else if (game) game.since = now(); });
    window.addEventListener('pagehide', save);
    layout(); requestAnimationFrame(frame);
    var sg0 = savedGame();
    if (sg0) startGame(sg0.pi, sg0.lv, sg0.seed, sg0); openPicker();

    window.PUZ = {
        start: startGame, pictures: function () { return PICS.map(function (p) { return p.name; }); }, levels: function () { return LEVELS; }, game: function () { return game; }, J: function () { return game && game.J; },
        state: function () { var J = game && game.J; return { has: !!game, pi: game && game.pi, lv: game && game.lv, n: J && J.pieces.length, groups: J && Object.keys(J.groups).length, done: game && game.done, area: { w: AW, h: AH }, elapsed: elapsed(), drawCount: drawCount, picker: picker.classList.contains('show'), win: winEl.classList.contains('show'), running: game && game.running, hint: !!(game && game.hint) }; },
        piece: function (id) { var p = game.J.pieces[id]; return { x: p.x, y: p.y, g: p.g, r: p.r, c: p.c }; }, hint: hint, mix: mix, sounds: function () { return { muted: muted, log: soundLog.slice() }; }, toggleMute: toggleMute,
        best: function () { return best; }, clearSaved: function () { try { localStorage.removeItem('puzzle_game'); localStorage.removeItem('puzzle_best'); } catch (e) { } best = {}; }, openPicker: openPicker, box: function () { return canvas.getBoundingClientRect(); }, save: save
    };
})();
