// Sokoban: push every crate onto a target. Touch: tap a floor tile to walk there; tap a crate to see where it can be pushed,
// then tap the tile; swipe = one step. Undo has no limit. All art is drawn with canvas code, sounds are synthesised.
(function () {
    'use strict';
    var LEVELS = window.SOKOBAN_LEVELS, DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }, ORDER = ['u', 'l', 'd', 'r'];
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), tableEl = document.getElementById('table'), ov = document.getElementById('ov'), picker = document.getElementById('picker'), toastEl = document.getElementById('toast');
    var lvlEl = document.getElementById('lvl'), statsEl = document.getElementById('stats'), bUndo = document.getElementById('bUndo'), bSol = document.getElementById('bSol');
    var PANEL_W = 224;

    // ---- sound (synthesised) ------------------------------------------------------------------------------------------
    var actx = null, master = null, noiseBuf = null, muted = false, soundLog = [], muteBtn = null;
    try { muted = localStorage.getItem('sokoban_muted') === '1'; } catch (e) { }
    function initAudio() {
        if (!actx) {
            var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            try { actx = new AC(); master = actx.createGain(); master.gain.value = 0.6; master.connect(actx.destination); noiseBuf = actx.createBuffer(1, Math.floor(actx.sampleRate * 0.4), actx.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { actx = null; return; }
        }
        if (actx.state === 'suspended' && actx.resume) actx.resume();
    }
    function tone(f0, f1, dur, type, vol, delay) {
        if (!actx || !master) return;
        var t = actx.currentTime + (delay || 0), o = actx.createOscillator(), g = actx.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.03);
    }
    function noise(dur, vol, cutoff) {
        if (!actx || !master || !noiseBuf) return;
        var t = actx.currentTime, src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
        src.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t); f.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff / 6), t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); src.connect(f); f.connect(g); g.connect(master); src.start(t); src.stop(t + dur + 0.02);
    }
    function sfx(name) {
        if (muted) return;
        soundLog.push(name); if (soundLog.length > 300) soundLog.shift();
        if (name === 'step') tone(200, 150, 0.04, 'triangle', 0.05);
        else if (name === 'push') { noise(0.1, 0.22, 900); tone(130, 80, 0.12, 'triangle', 0.14); }
        else if (name === 'goal') { tone(660, 990, 0.12, 'square', 0.07); tone(990, 1320, 0.16, 'square', 0.06, 0.1); }
        else if (name === 'undo') tone(520, 360, 0.06, 'square', 0.06);
        else if (name === 'bump') tone(100, 70, 0.09, 'triangle', 0.1);
        else if (name === 'select') tone(880, 880, 0.03, 'sine', 0.06);
        else if (name === 'win') [392, 523, 659, 784, 1046].forEach(function (f, k) { tone(f, f, 0.16, 'square', 0.08, k * 0.12); });
    }
    function muteLabel() { return muted ? 'Dźwięk wył.' : 'Dźwięk wł.'; }
    function toggleMute() { muted = !muted; try { localStorage.setItem('sokoban_muted', muted ? '1' : '0'); } catch (e) { } if (muteBtn) muteBtn.textContent = muteLabel(); if (!muted) { initAudio(); sfx('select'); } }

    // ---- progress -------------------------------------------------------------------------------------------------------
    var progress = {};
    try { progress = JSON.parse(localStorage.getItem('sokoban_progress') || '{}') || {}; } catch (e) { progress = {}; }
    function saveProgress() { try { localStorage.setItem('sokoban_progress', JSON.stringify(progress)); } catch (e) { } }
    function toast(m) { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.classList.remove('show'); }, 1600); }

    // ---- level state ----------------------------------------------------------------------------------------------------
    var li = 0, W = 0, H = 0, wall = [], goal = [], floor = [], boxes = [], player = 0, face = 'd', hist = [], moves = 0, pushes = 0, won = false, solving = false;
    var anim = null, queue = [], sel = -1, targets = null, view = null, layer = null, sprites = {}, dirty = true, clock = 0, last = 0, T = 48, stepFlip = 0;

    function load(i) {
        li = Math.max(0, Math.min(LEVELS.length - 1, i)); var rows = LEVELS[li].map;
        H = rows.length; W = 0; rows.forEach(function (r) { W = Math.max(W, r.length); });
        wall = []; goal = []; floor = []; boxes = []; player = 0; hist = []; moves = 0; pushes = 0; won = false; solving = false; anim = null; queue = []; sel = -1; targets = null; face = 'd';
        for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
            var ch = rows[y][x] || ' ', c = y * W + x;
            wall[c] = ch === '#'; goal[c] = ch === '.' || ch === '*' || ch === '+'; floor[c] = false;
            if (ch === '$' || ch === '*') boxes.push(c);
            if (ch === '@' || ch === '+') player = c;
        }
        var q = [player]; floor[player] = true;                                       // the room = everything the player can reach without crossing walls
        while (q.length) { var cc = q.pop(), cx = cc % W, cy = (cc / W) | 0; ORDER.forEach(function (d) { var n = (cy + DIRS[d][1]) * W + cx + DIRS[d][0]; if (cx + DIRS[d][0] >= 0 && cx + DIRS[d][0] < W && cy + DIRS[d][1] >= 0 && cy + DIRS[d][1] < H && !wall[n] && !floor[n]) { floor[n] = true; q.push(n); } }); }
        ov.classList.remove('show'); picker.classList.remove('show'); lvlEl.textContent = 'Poziom ' + (li + 1) + ' / ' + LEVELS.length + (LEVELS[li].hard ? ' (trudny)' : '');
        layoutBoard(); refreshPanel(); dirty = true; updateTitle();
        try { localStorage.setItem('sokoban_level', String(li)); } catch (e) { }
    }
    function updateTitle() { var t = document.querySelector('#kbar .ktitle'); if (t) t.textContent = 'Sokoban · poziom ' + (li + 1); }
    function refreshPanel() {
        var best = progress[li];
        statsEl.innerHTML = 'Ruchy: <b>' + moves + '</b><br>Pchnięcia: <b>' + pushes + '</b><br>Minimum: ' + LEVELS[li].pushes + ' pchnięć' + (best ? '<br>Rekord: ' + best.m + ' ruchów' : '');
        bUndo.disabled = !hist.length || solving;
    }
    function allDone() { return boxes.every(function (b) { return goal[b]; }); }
    function inRoom(x, y) { return x >= 0 && y >= 0 && x < W && y < H && floor[y * W + x]; }

    function step(d) {                                                                  // one move (or push); returns the record or null if blocked
        var v = DIRS[d], px = player % W, py = (player / W) | 0, x = px + v[0], y = py + v[1];
        if (!inRoom(x, y)) return null;
        var n = y * W + x, bi = boxes.indexOf(n), rec;
        if (bi >= 0) {
            var x2 = x + v[0], y2 = y + v[1]; if (!inRoom(x2, y2) || boxes.indexOf(y2 * W + x2) >= 0) return null;
            rec = { d: d, from: player, box: bi, boxFrom: n, boxTo: y2 * W + x2 }; boxes[bi] = rec.boxTo; pushes++;
        } else rec = { d: d, from: player, box: -1 };
        player = n; face = d; moves++; hist.push(rec); return rec;
    }
    function undo() {
        if (solving || !hist.length) return;
        anim = null; queue = []; sel = -1; targets = null;
        var rec = hist.pop(); player = rec.from; face = rec.d; moves--; if (rec.box >= 0) { boxes[rec.box] = rec.boxFrom; pushes--; }
        won = false; ov.classList.remove('show'); sfx('undo'); refreshPanel(); dirty = true;
    }
    function reset() { load(li); }

    // ---- moving with animation ------------------------------------------------------------------------------------------
    function startMove(d) {
        var from = player, rec = step(d); if (!rec) { sfx('bump'); queue = []; return false; }
        anim = { t: 0, dur: queue.length > 6 ? 0.07 : 0.11, rec: rec, from: from };
        if (rec.box >= 0) { sfx('push'); if (goal[rec.boxTo]) sfx('goal'); } else sfx('step');
        stepFlip ^= 1; refreshPanel(); return true;
    }
    function tick(dt) {
        clock += dt;
        if (anim) { anim.t += dt / anim.dur; dirty = true; if (anim.t >= 1) anim = null; }
        while (!anim && queue.length) { if (startMove(queue.shift())) break; }
        if (!anim && !queue.length && !won && boxes.length && allDone() && hist.length) finishLevel();
    }
    function finishLevel() {
        won = true; sfx('win'); refreshPanel();
        if (solving) { solving = false; ov.innerHTML = '<div>To było rozwiązanie<br><span style="font-size:24px;font-weight:normal">Spróbuj sam! Dotknij, aby zacząć poziom od nowa</span></div>'; ov.classList.add('show'); ov.dataset.next = 'reset'; return; }
        var best = progress[li];
        if (!best || moves < best.m) progress[li] = { m: moves, p: pushes }; saveProgress();
        var last = li >= LEVELS.length - 1;
        ov.innerHTML = '<div>' + (last ? 'To był ostatni poziom!' : 'Poziom ukończony!') + '<br><span style="font-size:24px;font-weight:normal">Ruchy: ' + moves + ' · pchnięcia: ' + pushes + ' (minimum: ' + LEVELS[li].pushes + ')<br>' +
            (last ? 'Dotknij, aby wybrać poziom' : 'Dotknij, aby przejść dalej') + '</span></div>'; ov.classList.add('show'); ov.dataset.next = last ? 'picker' : 'next';
    }

    // ---- paths ------------------------------------------------------------------------------------------------------------
    function walkPath(from, to, blocked) {                                             // shortest walk as letters, or null
        if (from === to) return '';
        var prev = {}, q = [from]; prev[from] = -1;
        for (var i = 0; i < q.length; i++) {
            var c = q[i], cx = c % W, cy = (c / W) | 0;
            for (var k = 0; k < 4; k++) {
                var d = ORDER[k], nx = cx + DIRS[d][0], ny = cy + DIRS[d][1]; if (!inRoom(nx, ny)) continue; var n = ny * W + nx;
                if (prev[n] !== undefined || blocked[n]) continue;
                prev[n] = c; prev[n + 'd'] = d;
                if (n === to) { var s = '', cur = n; while (prev[cur] !== -1) { s = prev[cur + 'd'] + s; cur = prev[cur]; } return s; }
                q.push(n);
            }
        }
        return null;
    }
    function regionMark(p, blocked) {
        var mark = {}, q = [p]; mark[p] = 1; var rep = p;
        while (q.length) { var c = q.pop(); if (c < rep) rep = c; var cx = c % W, cy = (c / W) | 0; for (var k = 0; k < 4; k++) { var nx = cx + DIRS[ORDER[k]][0], ny = cy + DIRS[ORDER[k]][1]; if (!inRoom(nx, ny)) continue; var n = ny * W + nx; if (!mark[n] && !blocked[n]) { mark[n] = 1; q.push(n); } } }
        return { mark: mark, rep: rep };
    }
    function pushMap(b0) {                                                             // where can this crate be pushed (with everything else standing still)?
        var others = {}; boxes.forEach(function (b) { if (b !== b0) others[b] = true; });
        var start = { b: b0, p: player, path: '' }, seen = {}, out = {}, q = [start];
        var blk0 = Object.assign({}, others); blk0[b0] = true; seen[b0 + ':' + regionMark(player, blk0).rep] = 1;
        for (var i = 0; i < q.length; i++) {
            var s = q[i], blk = Object.assign({}, others); blk[s.b] = true; var reg = regionMark(s.p, blk), bx = s.b % W, by = (s.b / W) | 0;
            for (var k = 0; k < 4; k++) {
                var d = ORDER[k], v = DIRS[d], stand = (by - v[1]) * W + bx - v[0], to = (by + v[1]) * W + bx + v[0];
                if (!inRoom(bx - v[0], by - v[1]) || !reg.mark[stand] || !inRoom(bx + v[0], by + v[1]) || others[to]) continue;
                var nb = Object.assign({}, others); nb[to] = true; var reg2 = regionMark(s.b, nb), key = to + ':' + reg2.rep;
                if (seen[key]) continue; seen[key] = 1;
                var walk = walkPath(s.p, stand, blk); if (walk === null) continue;
                var node = { b: to, p: s.b, path: s.path + walk + d }; q.push(node); if (out[to] === undefined) out[to] = node.path;
            }
        }
        return out;
    }

    // ---- input ------------------------------------------------------------------------------------------------------------
    function busy() { return anim || queue.length; }
    function handleTap(cx, cy) {
        if (won || solving) return;
        if (!inRoom(cx, cy)) { sel = -1; targets = null; dirty = true; return; }
        var c = cy * W + cx, bi = boxes.indexOf(c);
        if (busy()) return;
        if (sel >= 0 && targets && targets[c] !== undefined) { queue = targets[c].split(''); sel = -1; targets = null; return; }
        if (bi >= 0) {
            if (sel === c) { sel = -1; targets = null; dirty = true; return; }
            var m = pushMap(c); if (!Object.keys(m).length) { sel = -1; targets = null; sfx('bump'); toast('Tej skrzyni nie da się teraz ruszyć'); dirty = true; return; }
            sel = c; targets = m; sfx('select'); dirty = true; return;
        }
        sel = -1; targets = null; dirty = true;
        var blocked = {}; boxes.forEach(function (b) { blocked[b] = true; });
        var path = walkPath(player, c, blocked); if (path === null) { sfx('bump'); return; } queue = path.split('');
    }
    var pt = null;
    canvas.addEventListener('pointerdown', function (e) { e.preventDefault(); initAudio(); pt = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    canvas.addEventListener('pointerup', function (e) {
        e.preventDefault(); if (!pt || pt.id !== e.pointerId || !view) return;
        var dx = e.clientX - pt.x, dy = e.clientY - pt.y; pt = null;
        if (Math.abs(dx) > 30 || Math.abs(dy) > 30) {                                     // swipe: one step
            if (won || solving || busy()) return; sel = -1; targets = null; queue = [Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u')]; return;
        }
        var r = canvas.getBoundingClientRect(); handleTap(Math.floor((e.clientX - r.left - view.ox) / T), Math.floor((e.clientY - r.top - view.oy) / T));
    });
    window.addEventListener('keydown', function (e) {
        initAudio(); var m = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' }[e.key];
        if (m) { e.preventDefault(); if (!won && !solving && !busy()) queue = [m]; } else if (e.key === 'z' || e.key === 'Z') undo();
    });
    ov.addEventListener('pointerdown', function (e) {
        e.preventDefault(); initAudio(); var n = ov.dataset.next;
        if (n === 'next') load(li + 1); else if (n === 'picker') openPicker(); else if (n === 'reset') reset();
    });
    document.getElementById('bUndo').addEventListener('click', function () { initAudio(); undo(); });
    document.getElementById('bReset').addEventListener('click', function () { initAudio(); reset(); });
    document.getElementById('bLevels').addEventListener('click', function () { initAudio(); openPicker(); });
    document.getElementById('bSol').addEventListener('click', function () { initAudio(); showSolution(); });
    function showSolution() {
        load(li); solving = true; queue = LEVELS[li].sol.toLowerCase().split(''); toast('Pokaz rozwiązania'); refreshPanel();
    }
    function openPicker() {
        var html = '<h3>Wybierz poziom</h3>', open = false, i;
        for (i = 0; i < LEVELS.length; i++) {
            if (i === 0 || !!LEVELS[i].hard !== !!LEVELS[i - 1].hard) { if (open) html += '</div>'; html += (i ? '<h3 class="sub">Trudne poziomy</h3>' : '') + '<div class="grid">'; open = true; }
            html += '<button data-i="' + i + '" class="' + (progress[i] ? 'done' : '') + (i === li ? ' cur' : '') + '">' + (i + 1) + (progress[i] ? '<small>✓ ' + progress[i].m + '</small>' : '') + '</button>';
        }
        picker.innerHTML = html + '</div><button class="close">Zamknij</button>'; picker.classList.add('show'); ov.classList.remove('show');
        Array.prototype.forEach.call(picker.querySelectorAll('.grid button'), function (b) { b.addEventListener('click', function () { load(+b.getAttribute('data-i')); }); });
        picker.querySelector('.close').addEventListener('click', function () { picker.classList.remove('show'); if (won) ov.classList.add('show'); });
    }

    // ---- art (drawn with canvas code and cached as small bitmaps) ---------------------------------------------------------
    function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    function bmp(name, w, h, fn) { var s = sprites[name]; if (!s) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g = cv.getContext('2d'); fn(g); s = sprites[name] = cv; } return s; }
    function tileFloor(c, v) {
        var u = T / 64, y;
        c.fillStyle = '#c9a36c'; c.fillRect(0, 0, T, T);
        for (y = 0; y < 4; y++) {
            var off = ((y + v) % 2) * 20 * u; c.fillStyle = (y + v) % 2 ? '#c29b63' : '#d0aa74'; c.fillRect(0, y * 16 * u, T, 16 * u);
            c.fillStyle = 'rgba(70,40,15,.45)'; c.fillRect(0, y * 16 * u, T, Math.max(1, 1.6 * u)); c.fillRect(off + 24 * u, y * 16 * u, Math.max(1, 1.6 * u), 16 * u);
            c.fillStyle = 'rgba(255,240,200,.18)'; c.fillRect(0, y * 16 * u + 1.6 * u, T, Math.max(1, u));
            c.fillStyle = 'rgba(70,40,15,.35)'; c.beginPath(); c.arc(off + 6 * u, y * 16 * u + 8 * u, 1.3 * u, 0, 6.2832); c.fill(); c.beginPath(); c.arc(off + 50 * u, y * 16 * u + 8 * u, 1.3 * u, 0, 6.2832); c.fill();
        }
        c.strokeStyle = 'rgba(90,55,20,.22)'; c.lineWidth = Math.max(1, u); for (var i = 0; i < 3; i++) { c.beginPath(); c.moveTo(8 * u + i * 20 * u, (5 + i * 17) * u); c.quadraticCurveTo(24 * u + i * 12 * u, (9 + i * 17) * u, 44 * u + i * 4 * u, (6 + i * 17) * u); c.stroke(); }
    }
    function tileWall(c) {
        var u = T / 64, y, x;
        c.fillStyle = '#a4462f'; c.fillRect(0, 0, T, T);
        for (y = 0; y < 4; y++) {
            c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(0, y * 16 * u, T, 16 * u * (y % 2 ? 0.5 : 0.35));
            c.fillStyle = '#5b2418'; c.fillRect(0, y * 16 * u + 14 * u, T, 2 * u);
            var off = (y % 2) * 16 * u; for (x = -1; x < 3; x++) { c.fillRect(x * 32 * u + off + 14 * u, y * 16 * u, 2 * u, 16 * u); }
            for (x = -1; x < 3; x++) { c.fillStyle = 'rgba(255,200,170,.22)'; c.fillRect(x * 32 * u + off + 2 * u, y * 16 * u + 2 * u, 26 * u, 3 * u); }
        }
        c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(0, 0, T, 5 * u);
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, T - 7 * u, T, 7 * u);
        c.strokeStyle = 'rgba(30,8,4,.6)'; c.lineWidth = Math.max(1, 1.5 * u); c.strokeRect(0.5, 0.5, T - 1, T - 1);
    }
    function tileGoal(c) {
        var u = T / 64, cx = T / 2, cy = T / 2;
        var g = c.createRadialGradient(cx, cy, 2 * u, cx, cy, 30 * u); g.addColorStop(0, 'rgba(255,214,90,.55)'); g.addColorStop(1, 'rgba(255,214,90,0)'); c.fillStyle = g; c.fillRect(0, 0, T, T);
        c.strokeStyle = '#d62839'; c.lineWidth = 5 * u; c.beginPath(); c.arc(cx, cy, 17 * u, 0, 6.2832); c.stroke();
        c.strokeStyle = '#fff3c4'; c.lineWidth = 2 * u; c.beginPath(); c.arc(cx, cy, 17 * u, 0, 6.2832); c.stroke();
        c.strokeStyle = '#d62839'; c.lineWidth = 4 * u; c.beginPath(); c.moveTo(cx - 9 * u, cy - 9 * u); c.lineTo(cx + 9 * u, cy + 9 * u); c.moveTo(cx + 9 * u, cy - 9 * u); c.lineTo(cx - 9 * u, cy + 9 * u); c.stroke();
    }
    function crate(c, on) {
        var u = T / 64, x0 = 5 * u, y0 = 3 * u, w = 54 * u, h = 54 * u;
        c.fillStyle = 'rgba(0,0,0,.32)'; c.beginPath(); c.ellipse(T / 2, 59 * u, 26 * u, 5 * u, 0, 0, 6.2832); c.fill();
        var g = c.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, on ? '#9fd48a' : '#e0aa63'); g.addColorStop(1, on ? '#4e9a4a' : '#a4692f');
        c.fillStyle = g; rr(c, x0, y0, w, h, 4 * u); c.fill(); c.strokeStyle = on ? '#1f4a1c' : '#4d2a0d'; c.lineWidth = 2.4 * u; c.stroke();
        c.strokeStyle = on ? '#2d6a2a' : '#6b3d14'; c.lineWidth = 5 * u; rr(c, x0 + 5 * u, y0 + 5 * u, w - 10 * u, h - 10 * u, 2 * u); c.stroke();
        c.lineWidth = 4 * u; c.beginPath(); c.moveTo(x0 + 7 * u, y0 + 7 * u); c.lineTo(x0 + w - 7 * u, y0 + h - 7 * u); c.moveTo(x0 + w - 7 * u, y0 + 7 * u); c.lineTo(x0 + 7 * u, y0 + h - 7 * u); c.stroke();
        c.strokeStyle = 'rgba(255,240,200,.35)'; c.lineWidth = 1.6 * u; c.beginPath(); c.moveTo(x0 + 3 * u, y0 + 2 * u); c.lineTo(x0 + w - 3 * u, y0 + 2 * u); c.stroke();
        [[x0 + 5 * u, y0 + 5 * u], [x0 + w - 5 * u, y0 + 5 * u], [x0 + 5 * u, y0 + h - 5 * u], [x0 + w - 5 * u, y0 + h - 5 * u]].forEach(function (p) { c.fillStyle = '#b9bcc4'; c.beginPath(); c.arc(p[0], p[1], 3.2 * u, 0, 6.2832); c.fill(); c.strokeStyle = '#4b4e56'; c.lineWidth = u; c.stroke(); });
        if (on) { c.strokeStyle = '#eaffdf'; c.lineWidth = 6 * u; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(T / 2 - 10 * u, T / 2 + 1 * u); c.lineTo(T / 2 - 2 * u, T / 2 + 9 * u); c.lineTo(T / 2 + 12 * u, T / 2 - 8 * u); c.stroke(); }
    }
    function worker(c, d, frame, push) {                                               // hi-vis vest, yellow hard hat; d = facing
        var u = T / 64, bob = frame ? -1.6 * u : 0, side = d === 'l' || d === 'r', sx = d === 'l' ? -1 : 1;
        function outline() { c.strokeStyle = '#2a1a10'; c.lineWidth = Math.max(1.2, 1.7 * u); c.lineJoin = 'round'; }
        c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(32 * u, 58 * u, 19 * u, 5 * u, 0, 0, 6.2832); c.fill();
        c.save(); c.translate(0, bob);
        // legs
        var l1 = frame ? 3 : -3;
        if (side) { [[l1, '#2b4a7a'], [-l1, '#355b91']].forEach(function (l) { c.fillStyle = l[1]; outline(); rr(c, 32 * u + l[0] * u - 5 * u, 40 * u, 10 * u, 16 * u, 3 * u); c.fill(); c.stroke(); c.fillStyle = '#1b1b1f'; rr(c, 32 * u + l[0] * u - 5 * u + (sx > 0 ? 1 : -3) * u, 52 * u, 13 * u, 6 * u, 3 * u); c.fill(); }); }
        else { [[-8, l1], [8, -l1]].forEach(function (l) { c.fillStyle = '#2b4a7a'; outline(); rr(c, 32 * u + l[0] * u - 6 * u, 40 * u + Math.max(0, l[1]) * 0.3 * u, 12 * u, 16 * u, 3 * u); c.fill(); c.stroke(); c.fillStyle = '#1b1b1f'; rr(c, 32 * u + l[0] * u - 7 * u, 52 * u, 14 * u, 6 * u, 3 * u); c.fill(); }); }
        // arms behind the body when facing up
        function arm(ax, ay, bx, by) { c.strokeStyle = '#2a1a10'; c.lineWidth = 8.4 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.strokeStyle = '#f28c28'; c.lineWidth = 6 * u; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.fillStyle = '#f5cfa0'; c.strokeStyle = '#2a1a10'; c.lineWidth = 1.5 * u; c.beginPath(); c.arc(bx, by, 4 * u, 0, 6.2832); c.fill(); c.stroke(); }
        if (d === 'u') { if (push) { arm(24 * u, 30 * u, 26 * u, 14 * u); arm(40 * u, 30 * u, 38 * u, 14 * u); } else { arm(23 * u, 28 * u, 21 * u, 40 * u); arm(41 * u, 28 * u, 43 * u, 40 * u); } }
        // torso: orange vest with reflective stripes
        var g = c.createLinearGradient(22 * u, 0, 42 * u, 0); g.addColorStop(0, '#f6a03f'); g.addColorStop(0.5, '#ffb45a'); g.addColorStop(1, '#e07a1c');
        c.fillStyle = g; outline(); rr(c, 20 * u, 24 * u, 24 * u, 22 * u, 5 * u); c.fill(); c.stroke();
        c.fillStyle = '#fff3a8'; c.fillRect(20.8 * u, 33 * u, 22.4 * u, 3 * u); c.fillRect(20.8 * u, 40 * u, 22.4 * u, 2.4 * u);
        if (d === 'd') { c.fillStyle = '#d9d9df'; c.fillRect(31 * u, 25 * u, 2 * u, 20 * u); }
        // arms in front
        if (d === 'd') { if (push) { arm(23 * u, 30 * u, 26 * u, 46 * u); arm(41 * u, 30 * u, 38 * u, 46 * u); } else { arm(21 * u, 28 * u, 19 * u, 42 * u); arm(43 * u, 28 * u, 45 * u, 42 * u); } }
        else if (side) { if (push) arm(32 * u, 32 * u, 32 * u + sx * 20 * u, 34 * u); else arm(32 * u, 29 * u, 32 * u + sx * 3 * u, 43 * u); }
        // head + hard hat
        c.fillStyle = '#f5cfa0'; outline(); c.beginPath(); c.arc(32 * u, 15 * u, 10.5 * u, 0, 6.2832); c.fill(); c.stroke();
        if (d === 'd') { c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(28 * u, 17 * u, 1.6 * u, 0, 6.2832); c.arc(36 * u, 17 * u, 1.6 * u, 0, 6.2832); c.fill(); c.strokeStyle = '#a15b3a'; c.lineWidth = 1.5 * u; c.beginPath(); c.arc(32 * u, 20 * u, 3.4 * u, 0.2, 2.9); c.stroke(); }
        else if (side) { c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(32 * u + sx * 5 * u, 16 * u, 1.6 * u, 0, 6.2832); c.fill(); c.fillStyle = '#e9b98a'; c.beginPath(); c.arc(32 * u + sx * 10 * u, 18 * u, 2 * u, 0, 6.2832); c.fill(); }
        else { c.fillStyle = '#5a3a20'; c.beginPath(); c.arc(32 * u, 17 * u, 9.5 * u, 0, 3.14159); c.fill(); }
        var hg = c.createLinearGradient(0, 3 * u, 0, 14 * u); hg.addColorStop(0, '#ffe066'); hg.addColorStop(1, '#f2b705');
        c.fillStyle = hg; outline(); c.beginPath(); c.arc(32 * u, 13 * u, 11.5 * u, 3.14159, 6.2832); c.closePath(); c.fill(); c.stroke();
        c.beginPath(); c.ellipse(32 * u + (side ? sx * 4 * u : 0), 13.5 * u, side ? 14 * u : 13.5 * u, 3.2 * u, 0, 0, 6.2832); c.fillStyle = '#f2b705'; c.fill(); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(27 * u, 4.5 * u, 4 * u, 3 * u);
        c.restore();
    }

    // ---- layout and drawing ---------------------------------------------------------------------------------------------
    function layoutBoard() {
        var Wt = tableEl.clientWidth, Ht = tableEl.clientHeight, aw = Wt - PANEL_W, ah = Ht - 8;
        canvas.width = Wt; canvas.height = Ht; canvas.style.width = Wt + 'px'; canvas.style.height = Ht + 'px';
        var t = Math.max(28, Math.min(72, Math.floor(Math.min(aw / Math.max(W, 1), ah / Math.max(H, 1)))));
        if (t !== T) { T = t; sprites = {}; }
        view = { ox: Math.round((aw - W * T) / 2), oy: Math.round((Ht - H * T) / 2) };
        layer = document.createElement('canvas'); layer.width = W * T; layer.height = H * T;
        var g = layer.getContext('2d');
        for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
            var c = y * W + x;
            if (floor[c]) { g.drawImage(bmp('f' + ((x + y) % 2), T, T, function (s) { tileFloor(s, (x + y) % 2); }), x * T, y * T); if (goal[c]) g.drawImage(bmp('goal', T, T, tileGoal), x * T, y * T); }
            else if (wall[c] && nearFloor(x, y)) g.drawImage(bmp('wall', T, T, tileWall), x * T, y * T);
        }
        for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (floor[y * W + x] && wall[(y - 1) * W + x]) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x * T, y * T, T, Math.max(3, T * 0.12)); }   // soft shadow under walls
        dirty = true;
    }
    function nearFloor(x, y) { for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && floor[ny * W + nx]) return true; } return false; }
    function ease(t) { return t * t * (3 - 2 * t); }
    function draw() {
        if (!view || !layer) return;
        var c = ctx; c.fillStyle = '#1b1512'; c.fillRect(0, 0, canvas.width, canvas.height);
        c.drawImage(layer, view.ox, view.oy);
        var ox = view.ox, oy = view.oy, pulse = 0.5 + 0.5 * Math.sin(clock * 7);
        // reachable push targets
        if (targets) Object.keys(targets).forEach(function (k) { var cx = k % W, cy = (k / W) | 0; c.fillStyle = 'rgba(80,220,110,' + (0.35 + 0.25 * pulse) + ')'; c.beginPath(); c.arc(ox + cx * T + T / 2, oy + cy * T + T / 2, T * 0.2 + pulse * 2, 0, 6.2832); c.fill(); c.strokeStyle = 'rgba(200,255,210,.9)'; c.lineWidth = 2; c.stroke(); });
        // boxes (the one being pushed slides)
        var pushed = anim && anim.rec.box >= 0 ? anim.rec.box : -1;
        boxes.forEach(function (b, i) {
            var x = b % W, y = (b / W) | 0, px = x * T, py = y * T;
            if (i === pushed) { var t = ease(Math.min(1, anim.t)), f = anim.rec.boxFrom, fx = f % W, fy = (f / W) | 0; px = (fx + (x - fx) * t) * T; py = (fy + (y - fy) * t) * T; }
            c.drawImage(bmp(goal[b] ? 'boxOn' : 'box', T, T, function (s) { crate(s, goal[b]); }), ox + px, oy + py);
            if (b === sel) { c.strokeStyle = 'rgba(255,224,130,' + (0.6 + 0.4 * pulse) + ')'; c.lineWidth = 3; rr(c, ox + px + 2, oy + py + 2, T - 4, T - 4, 6); c.stroke(); }
        });
        // worker
        var pxp = player % W, pyp = (player / W) | 0, wx = pxp * T, wy = pyp * T;
        if (anim) { var tt = ease(Math.min(1, anim.t)), f2 = anim.from, ffx = f2 % W, ffy = (f2 / W) | 0; wx = (ffx + (pxp - ffx) * tt) * T; wy = (ffy + (pyp - ffy) * tt) * T; }
        var frame = anim ? (anim.t < 0.5 ? 1 : 0) ^ stepFlip : 0, pushing = anim && anim.rec.box >= 0;
        c.drawImage(bmp('w' + face + frame + (pushing ? 'p' : ''), T, T, function (s) { worker(s, face, frame, pushing); }), ox + wx, oy + wy - T * 0.06);
        dirty = false;
    }
    function frameLoop(t) { var dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; tick(dt); if (dirty || targets || sel >= 0 || anim) draw(); requestAnimationFrame(frameLoop); }

    KioskBar.addButton(muteLabel(), toggleMute, function (b) { muteBtn = b; });
    window.addEventListener('resize', function () { layoutBoard(); });
    window.SOKOBAN = {
        count: LEVELS.length, load: load, state: function () { return { li: li, W: W, H: H, player: player, boxes: boxes.slice(), moves: moves, pushes: pushes, won: won, solving: solving, sel: sel, targets: targets ? Object.keys(targets).map(Number) : null, queue: queue.length, busy: !!busy(), hist: hist.length, progress: progress }; },
        move: function (d) { return step(d) ? true : false; },
        apply: function (str) { for (var i = 0; i < str.length; i++) if (!step(str[i].toLowerCase())) return false; won = allDone() && boxes.length > 0; return won; },
        undo: undo, tick: tick, draw: draw, tapCell: handleTap, level: function (i) { return LEVELS[i]; }, sounds: function () { return { muted: muted, log: soundLog.slice(), ctx: actx ? actx.state : null }; },
        showSolution: showSolution, view: function () { return { ox: view.ox, oy: view.oy, T: T }; }, toggleMute: toggleMute, pushMap: pushMap, clear: function () { progress = {}; saveProgress(); }
    };
    var start = 0; try { start = +localStorage.getItem('sokoban_level') || 0; } catch (e) { }
    load(start); requestAnimationFrame(frameLoop);
})();
