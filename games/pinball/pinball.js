// Pinball: the table lives in engine.js; this file draws it (neon space theme, all canvas code), reads the touches and plays the sounds.
// Left half of the screen = left flipper, right half = right flipper; hold the right half while the ball sits in the plunger lane to charge
// the spring, let go to launch.
(function () {
    'use strict';
    var PB = window.PINBALL, T = PB.create(), TW = PB.W, TH = PB.H;
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), tableEl = document.getElementById('table'), ov = document.getElementById('ov');
    var view = null, stat = null, state = 'ready', best = 0, last = 0, clock = 0, popups = [], flashMsg = null, pointers = {}, shake = 0;
    try { best = +localStorage.getItem('pinball_best') || 0; } catch (e) { }

    // ---- sound (synthesised) ------------------------------------------------------------------------------------------
    var actx = null, master = null, noiseBuf = null, muted = false, soundLog = [], muteBtn = null;
    try { muted = localStorage.getItem('pinball_muted') === '1'; } catch (e) { }
    function initAudio() {
        if (!actx) {
            var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            try { actx = new AC(); master = actx.createGain(); master.gain.value = 0.6; master.connect(actx.destination); noiseBuf = actx.createBuffer(1, Math.floor(actx.sampleRate * 0.5), actx.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { actx = null; return; }
        }
        if (actx.state === 'suspended' && actx.resume) actx.resume();
    }
    function tone(f0, f1, dur, type, vol, delay) {
        if (!actx || !master) return;
        var t = actx.currentTime + (delay || 0), o = actx.createOscillator(), g = actx.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.03);
    }
    function noise(dur, vol, cutoff, delay, rise) {
        if (!actx || !master || !noiseBuf) return;
        var t = actx.currentTime + (delay || 0), src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
        src.buffer = noiseBuf; f.type = 'lowpass'; if (rise) { f.frequency.setValueAtTime(cutoff / 6, t); f.frequency.exponentialRampToValueAtTime(cutoff, t + dur); } else { f.frequency.setValueAtTime(cutoff, t); f.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff / 6), t + dur); }
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); src.connect(f); f.connect(g); g.connect(master); src.start(t); src.stop(t + dur + 0.02);
    }
    function sfx(name, arg) {
        if (muted) return;
        soundLog.push(name); if (soundLog.length > 300) soundLog.shift();
        if (name === 'flip') { tone(160, 90, 0.05, 'square', 0.1); noise(0.03, 0.12, 3000); }
        else if (name === 'kick') tone(300, 200, 0.04, 'triangle', 0.06);
        else if (name === 'bumper') { tone(360, 900, 0.09, 'square', 0.13); tone(900, 520, 0.12, 'triangle', 0.1, 0.06); }
        else if (name === 'sling') { tone(700, 380, 0.05, 'square', 0.09); noise(0.04, 0.12, 4000); }
        else if (name === 'target') { tone(1100, 1500, 0.08, 'sine', 0.12); tone(1500, 1500, 0.1, 'sine', 0.08, 0.06); }
        else if (name === 'lane') { tone(880, 1180, 0.1, 'sine', 0.1); }
        else if (name === 'mult' || name === 'bank' || name === 'extra') [523, 659, 784, 1046, 1318].forEach(function (f, k) { tone(f, f, 0.12, 'square', 0.07, k * 0.08); });
        else if (name === 'saucer') { tone(200, 110, 0.15, 'sawtooth', 0.12); noise(0.1, 0.16, 1500); }
        else if (name === 'eject') { tone(300, 900, 0.1, 'square', 0.12); noise(0.12, 0.2, 5000); }
        else if (name === 'launch') { noise(0.5, 0.2, 5000, 0, true); tone(120, 400, 0.4, 'sawtooth', 0.08); }
        else if (name === 'drain') { tone(420, 90, 0.7, 'sawtooth', 0.14); }
        else if (name === 'save') { [880, 660, 880, 1100].forEach(function (f, k) { tone(f, f, 0.1, 'square', 0.08, k * 0.09); }); }
        else if (name === 'ready') tone(660, 990, 0.12, 'sine', 0.08);
        else if (name === 'over') [330, 262, 196, 131].forEach(function (f, k) { tone(f, f * 0.98, 0.3, 'triangle', 0.15, k * 0.28); });
        else if (name === 'charge') tone(90 + arg * 260, 100 + arg * 280, 0.05, 'triangle', 0.05);
    }
    function muteLabel() { return muted ? 'Dźwięk wył.' : 'Dźwięk wł.'; }
    function toggleMute() { muted = !muted; try { localStorage.setItem('pinball_muted', muted ? '1' : '0'); } catch (e) { } if (muteBtn) muteBtn.textContent = muteLabel(); if (!muted) { initAudio(); sfx('ready'); } }

    // ---- layout ---------------------------------------------------------------------------------------------------------
    function layout() {
        var W = tableEl.clientWidth, H = tableEl.clientHeight;
        canvas.width = W; canvas.height = H; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        var s = H / TH; view = { W: W, H: H, s: s, tx: Math.round((W - TW * s) / 2), ty: 0 };
        stat = document.createElement('canvas'); stat.width = Math.ceil(TW * s); stat.height = Math.ceil(TH * s);
        var g = stat.getContext('2d'); g.scale(s, s); drawStatic(g);
    }

    // ---- static art -------------------------------------------------------------------------------------------------------
    function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function glow(c, x, y, r, col) { var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    function drawStatic(c) {
        var r = rng(7), i;
        // the play area: everything inside the arch and the outer walls
        c.save(); c.beginPath(); T.arch.forEach(function (p, k) { if (k) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.lineTo(460, 700); c.lineTo(20, 700); c.closePath(); c.clip();
        var bg = c.createRadialGradient(240, 330, 20, 240, 330, 430); bg.addColorStop(0, '#34317f'); bg.addColorStop(0.5, '#1a1750'); bg.addColorStop(1, '#090820'); c.fillStyle = bg; c.fillRect(0, 0, TW, TH);
        for (i = 0; i < 120; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.25 + r() * 0.6) + ')'; c.fillRect(r() * TW, r() * TH, 1.3, 1.3); }
        // planet with a ring behind the action
        var pg = c.createRadialGradient(215, 445, 8, 230, 460, 100); pg.addColorStop(0, '#ff9a5a'); pg.addColorStop(0.6, '#c2456e'); pg.addColorStop(1, '#3a1a5a');
        c.globalAlpha = 0.55; c.fillStyle = pg; c.beginPath(); c.arc(230, 460, 82, 0, 6.2832); c.fill();
        c.strokeStyle = 'rgba(255,220,160,.6)'; c.lineWidth = 9; c.beginPath(); c.ellipse(230, 462, 128, 26, -0.35, 0, 6.2832); c.stroke(); c.globalAlpha = 1;
        // nebula glow behind the bumpers
        glow(c, 224, 250, 150, 'rgba(120,80,255,.28)'); glow(c, 224, 120, 90, 'rgba(60,200,255,.16)');
        // decorative inserts (lights)
        [[130, 190], [110, 230], [110, 270], [318, 190], [338, 230], [338, 270]].forEach(function (p, k) { c.fillStyle = k % 2 ? '#3b2a7a' : '#1f4d7a'; c.beginPath(); c.arc(p[0], p[1], 9, 0, 6.2832); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.stroke(); });
        // chevrons that point the way up the outlane guides
        c.fillStyle = 'rgba(120,230,255,.35)'; [[44, 200], [44, 240]].forEach(function (p) { [0, 1].forEach(function (m) { var x = m ? 448 - p[0] : p[0]; c.beginPath(); c.moveTo(x - 8, p[1] + 8); c.lineTo(x, p[1]); c.lineTo(x + 8, p[1] + 8); c.lineTo(x + 8, p[1] + 13); c.lineTo(x, p[1] + 5); c.lineTo(x - 8, p[1] + 13); c.closePath(); c.fill(); }); });
        c.fillStyle = 'rgba(255,255,255,.75)'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('KOSMOS', 240, 75); c.font = 'bold 15px sans-serif'; c.fillStyle = 'rgba(120,230,255,.8)'; c.fillText('P I N B A L L', 240, 96);
        // plunger lane
        var lg = c.createLinearGradient(428, 0, 460, 0); lg.addColorStop(0, '#0d0d24'); lg.addColorStop(1, '#1a1a3c'); c.fillStyle = lg; c.fillRect(428, 250, 32, 450);
        c.restore();
        // saucer
        var sa = T.saucer; c.fillStyle = '#05050d'; c.beginPath(); c.arc(sa.x, sa.y, sa.r, 0, 6.2832); c.fill(); c.strokeStyle = '#8f96b8'; c.lineWidth = 4; c.stroke(); c.strokeStyle = '#2b2f4d'; c.lineWidth = 2; c.beginPath(); c.arc(sa.x, sa.y, sa.r - 4, 0, 6.2832); c.stroke();
        // rails
        function rail(pts, w) {
            [['rgba(0,0,0,.6)', w + 6], ['#3f9bd6', w], ['#b6ecff', Math.max(1.5, w / 3)]].forEach(function (st) {
                c.strokeStyle = st[0]; c.lineWidth = st[1]; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach(function (p, k) { if (k) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke();
            });
        }
        rail(T.arch, 8); rail([[20, 250], [20, 596]], 8); rail([[460, 250], [460, 700], [428, 700]], 8); rail([[428, 300], [428, 700]], 7);
        [[1, 0], [-1, 0]].forEach(function (sd) { var X = function (x) { return sd[0] === 1 ? x : 448 - x; }; rail([[X(48), 470], [X(48), 548], [X(146), 618]], 7); });
        // slingshots: red rubber triangles with a bright kick edge
        [[1, 0], [-1, 0]].forEach(function (sd) {
            var X = function (x) { return sd[0] === 1 ? x : 448 - x; };
            c.fillStyle = '#c8323a'; c.strokeStyle = '#4a0d12'; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(X(72), 472); c.lineTo(X(72), 530); c.lineTo(X(118), 546); c.closePath(); c.fill(); c.stroke();
            c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(X(76), 484); c.lineTo(X(76), 522); c.lineTo(X(100), 530); c.closePath(); c.fill();
        });
        // posts
        T.posts.forEach(function (p) { c.fillStyle = '#c9ccdc'; c.beginPath(); c.arc(p.x, p.y, p.r + 1.5, 0, 6.2832); c.fill(); c.fillStyle = '#ff9f43'; c.beginPath(); c.arc(p.x, p.y, p.r - 0.5, 0, 6.2832); c.fill(); });
        // drain shadow
        var dg = c.createLinearGradient(0, 640, 0, 700); dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(1, 'rgba(0,0,0,.7)'); c.fillStyle = dg; c.fillRect(20, 640, 408, 60);
    }

    var GL = {};
    function glowSprite(col) { if (!GL[col]) { var cv = document.createElement('canvas'); cv.width = cv.height = 64; var g = cv.getContext('2d'); var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); GL[col] = cv; } return GL[col]; }
    function glowFast(c, x, y, r, col, alpha) { c.globalAlpha = alpha; c.drawImage(glowSprite(col), x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; }
    // ---- dynamic drawing ----------------------------------------------------------------------------------------------------
    function text(c, t, x, y, size, col, align) { c.font = 'bold ' + size + 'px sans-serif'; c.textAlign = align || 'left'; c.fillStyle = col; c.fillText(t, x, y); }
    function draw() {
        if (!view) return;
        var c = ctx, v = view; c.setTransform(1, 0, 0, 1, 0, 0);
        drawPanels(c);
        c.save(); c.translate(v.tx + (shake ? (Math.random() - 0.5) * shake * 6 : 0), v.ty + (shake ? (Math.random() - 0.5) * shake * 6 : 0)); c.drawImage(stat, 0, 0);
        c.scale(v.s, v.s);
        // saucer glow
        if (T.saucer.state === 'held') glowFast(c, T.saucer.x, T.saucer.y, 40, 'rgb(255,220,90)', 0.7);
        // lanes
        T.lanes.forEach(function (l) { c.fillStyle = l.lit ? '#ffe14d' : '#2b2f5a'; c.beginPath(); c.arc(l.x, l.y, 10, 0, 6.2832); c.fill(); c.strokeStyle = l.lit ? '#fff7b0' : '#5b62a0'; c.lineWidth = 2.5; c.stroke(); if (l.lit) glowFast(c, l.x, l.y, 28, 'rgb(255,225,80)', 0.6); });
        // targets
        T.targets.forEach(function (t) {
            var s = t.seg, cx = s.x1, cy = (s.y1 + s.y2) / 2, w = 9, off = s.side === 1 ? 0 : -w;
            c.fillStyle = t.lit ? '#ffd93b' : '#2f6ea8'; c.strokeStyle = t.lit ? '#fff2a3' : '#8fd0ff'; c.lineWidth = 2; c.beginPath(); c.rect(cx + off, s.y1 + 2, w, s.y2 - s.y1 - 4); c.fill(); c.stroke();
            if (t.lit || t.flash) glowFast(c, cx, cy, 30, 'rgb(255,220,80)', t.lit ? 0.5 : 0.7 * t.flash);
        });
        // sling flashes
        T.slings.forEach(function (sl) { if (sl.flash > 0) { var X = function (x) { return sl.m === 1 ? x : 448 - x; }; c.strokeStyle = 'rgba(255,255,255,' + sl.flash + ')'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(72), 472); c.lineTo(X(118), 546); c.stroke(); } });
        // bumpers
        T.bumpers.forEach(function (b) {
            var k = 1 + b.flash * 0.1; c.save(); c.translate(b.x, b.y); c.scale(k, k);
            glowFast(c, 0, 0, 46, 'rgb(255,90,200)', 0.3 + 0.6 * b.flash);
            c.fillStyle = '#0d0b25'; c.beginPath(); c.arc(0, 0, b.r + 3, 0, 6.2832); c.fill();
            c.strokeStyle = b.flash > 0.2 ? '#ffffff' : '#ff4fc3'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, b.r, 0, 6.2832); c.stroke();
            var g = c.createRadialGradient(-6, -8, 2, 0, 0, b.r - 2); g.addColorStop(0, b.flash > 0.2 ? '#ffffff' : '#ff9be3'); g.addColorStop(1, '#a01f7c'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, b.r - 3, 0, 6.2832); c.fill();
            c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(-6, -8, 7, 4, -0.6, 0, 6.2832); c.fill();
            c.restore();
        });
        // plunger + spring
        var pull = T.state === 'plunger' ? T.charge * 26 : 0, by = T.laneRest + 12 + pull;
        c.strokeStyle = '#b8bcd6'; c.lineWidth = 3; c.beginPath(); c.moveTo(444 - 9, 699); for (var z = 0; z < 8; z++) c.lineTo(444 + (z % 2 ? -9 : 9), 699 - (699 - by) * (z + 1) / 8); c.stroke();
        c.fillStyle = '#e3e6f5'; c.fillRect(434, by - 4, 20, 6); c.fillStyle = '#7d84ab'; c.fillRect(434, by + 2, 20, 2);
        // flippers
        T.flippers.forEach(function (f) { drawFlipper(c, f); });
        // ball with a short motion trail
        var b = T.ball, bx = b.x, byy = b.y + (T.state === 'plunger' ? pull : 0);
        if (T.state === 'play') for (var k = 0; k < T.trail.length - 1; k++) { c.fillStyle = 'rgba(190,225,255,' + (0.05 + 0.03 * k) + ')'; c.beginPath(); c.arc(T.trail[k].x, T.trail[k].y, 9 * (0.5 + k * 0.06), 0, 6.2832); c.fill(); }
        if (T.state !== 'saucer') {
            var bg = c.createRadialGradient(bx - 3.5, byy - 4, 1, bx, byy, 10); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.35, '#c8d3e6'); bg.addColorStop(1, '#4b5674');
            c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(bx + 2, byy + 3, 10, 0, 6.2832); c.fill(); c.fillStyle = bg; c.beginPath(); c.arc(bx, byy, 10, 0, 6.2832); c.fill(); c.strokeStyle = '#2a3148'; c.lineWidth = 1.2; c.stroke();
        }
        // popups and messages (table units)
        popups.forEach(function (p) { c.globalAlpha = Math.min(1, p.t * 2); text(c, p.text, p.x, p.y, 20, p.col, 'center'); c.globalAlpha = 1; });
        if (T.msgT > 0 && T.msg) { c.globalAlpha = Math.min(1, T.msgT * 2); c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(60, 190, 340, 40); text(c, T.msg, 230, 219, 26, '#ffe14d', 'center'); c.globalAlpha = 1; }
        if (T.state === 'plunger' && !T.over && state === 'play') { var a = 0.6 + 0.4 * Math.sin(clock * 6); c.globalAlpha = a; text(c, T.charging ? 'Puść, aby wystrzelić' : 'Przytrzymaj prawą stronę', 300, 560, 15, '#ffffff', 'center'); c.globalAlpha = 1; }
        c.restore();
        // power bar next to the table
        if (T.state === 'plunger' && T.charging) { var px = v.tx + TW * v.s + 16, ph = 200 * T.charge; c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(px, v.H - 230, 22, 200); c.fillStyle = 'hsl(' + (120 - 120 * T.charge) + ',90%,55%)'; c.fillRect(px, v.H - 30 - ph, 22, ph); }
    }
    function drawFlipper(c, f) {
        var tp = T.tip(f), ang = Math.atan2(tp.y - f.py, tp.x - f.px), nx = -Math.sin(ang), ny = Math.cos(ang);
        c.save();
        c.fillStyle = '#3a1c05'; c.beginPath(); c.moveTo(f.px + nx * (f.r0 + 2), f.py + ny * (f.r0 + 2)); c.lineTo(tp.x + nx * (f.r1 + 2), tp.y + ny * (f.r1 + 2)); c.arc(tp.x, tp.y, f.r1 + 2, ang + 1.5708, ang - 1.5708, true); c.lineTo(f.px - nx * (f.r0 + 2), f.py - ny * (f.r0 + 2)); c.arc(f.px, f.py, f.r0 + 2, ang - 1.5708, ang + 1.5708, true); c.closePath(); c.fill();
        var g = c.createLinearGradient(f.px - nx * f.r0, f.py - ny * f.r0, f.px + nx * f.r0, f.py + ny * f.r0); g.addColorStop(0, '#ffd08a'); g.addColorStop(0.5, '#ff8f2b'); g.addColorStop(1, '#b84a0f');
        c.fillStyle = g; c.beginPath(); c.moveTo(f.px + nx * f.r0, f.py + ny * f.r0); c.lineTo(tp.x + nx * f.r1, tp.y + ny * f.r1); c.arc(tp.x, tp.y, f.r1, ang + 1.5708, ang - 1.5708, true); c.lineTo(f.px - nx * f.r0, f.py - ny * f.r0); c.arc(f.px, f.py, f.r0, ang - 1.5708, ang + 1.5708, true); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(f.px - nx * 3, f.py - ny * 3, 4, 0, 6.2832); c.fill();
        c.fillStyle = '#cfd3e6'; c.beginPath(); c.arc(f.px, f.py, 5, 0, 6.2832); c.fill(); c.strokeStyle = '#3a1c05'; c.lineWidth = 1.5; c.stroke();
        c.restore();
    }
    var panel = { key: '', left: null, right: null };
    function paintPanels() {
        var v = view, lw = v.tx, rx0 = v.tx + TW * v.s, rw = v.W - rx0;
        var pl = document.createElement('canvas'); pl.width = lw; pl.height = v.H; var c = pl.getContext('2d'); c.fillStyle = '#05060f'; c.fillRect(0, 0, lw, v.H);
        text(c, 'WYNIK', 24, 60, 22, '#8fb4ff'); text(c, String(T.score), 24, 112, 46, '#ffffff');
        text(c, 'KULA', 24, 170, 20, '#8fb4ff');
        for (var i = 0; i < Math.max(3, T.balls); i++) { var used = i >= T.balls; c.fillStyle = used ? 'rgba(255,255,255,.15)' : '#d7e4ff'; c.beginPath(); c.arc(38 + i * 32, 200, 11, 0, 6.2832); c.fill(); }
        text(c, 'Kula nr ' + Math.min(3, T.ballNo) + ' z 3', 24, 240, 18, '#a9b6d8');
        text(c, 'REKORD', 24, 300, 20, '#8fb4ff'); text(c, String(Math.max(best, T.score)), 24, 336, 30, '#ffe14d');
        var lOn = panelOn('l'), rOn = panelOn('r');
        c.fillStyle = lOn ? 'rgba(255,160,60,.45)' : 'rgba(255,255,255,.10)'; c.beginPath(); c.arc(96, v.H - 96, 64, 0, 6.2832); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.stroke(); text(c, 'L', 96, v.H - 84, 34, 'rgba(255,255,255,.75)', 'center');
        var pr = document.createElement('canvas'); pr.width = rw; pr.height = v.H; var d = pr.getContext('2d'); d.fillStyle = '#05060f'; d.fillRect(0, 0, rw, v.H);
        text(d, 'MNOŻNIK', 12, 60, 22, '#8fb4ff'); text(d, '×' + T.mult, 12, 112, 52, T.mult > 1 ? '#ff9f43' : '#ffffff');
        text(d, 'Tory: przejedź kulą\nprzez wszystkie 3', 12, 170, 16, '#7f8cb8'); text(d, 'Cele: 3 na jednej\nścianie = 3000', 12, 214, 16, '#7f8cb8');
        d.fillStyle = rOn ? 'rgba(255,160,60,.45)' : 'rgba(255,255,255,.10)'; d.beginPath(); d.arc(rw - 96, v.H - 96, 64, 0, 6.2832); d.fill(); d.strokeStyle = 'rgba(255,255,255,.35)'; d.lineWidth = 3; d.stroke(); text(d, 'P', rw - 96, v.H - 84, 34, 'rgba(255,255,255,.75)', 'center');
        panel.left = pl; panel.right = pr;
    }
    function panelOn(side) { return Object.keys(pointers).some(function (k) { return pointers[k] === side; }); }
    function drawPanels(c) {
        var v = view, key = [T.score, T.balls, T.ballNo, T.mult, best, panelOn('l'), panelOn('r'), v.W].join('|');
        if (key !== panel.key || !panel.left) { panel.key = key; paintPanels(); }
        c.drawImage(panel.left, 0, 0); c.drawImage(panel.right, v.tx + TW * v.s, 0);
    }
    // multi-line helper: text() draws "\n" as one line, so split here
    var _text = text; text = function (c, t, x, y, size, col, align) { String(t).split('\n').forEach(function (line, i) { _text(c, line, x, y + i * (size + 3), size, col, align); }); };

    // ---- events, game flow ------------------------------------------------------------------------------------------------
    function popup(x, y, t, col) { popups.push({ x: x, y: y, text: t, col: col, t: 1 }); }
    function handleEvents() {
        T.events.forEach(function (e) {
            var n = e.name;
            if (n === 'flip') sfx('flip'); else if (n === 'flipperhit') sfx('kick'); else if (n === 'bumper') { sfx('bumper'); } else if (n === 'sling') sfx('sling');
            else if (n === 'target') sfx('target'); else if (n === 'lane') sfx('lane'); else if (n === 'mult') sfx('mult'); else if (n === 'bank') sfx('bank'); else if (n === 'extra') { sfx('extra'); T.msg = 'Dodatkowa kula!'; T.msgT = 1.6; }
            else if (n === 'saucer') { sfx('saucer'); shake = 0.3; } else if (n === 'eject') sfx('eject'); else if (n === 'launch') sfx('launch');
            else if (n === 'drain') { sfx('drain'); shake = 0.4; var bi = T.bonusInfo; if (bi) { T.msg = 'Premia: ' + bi.bonus; T.msgT = 1.6; } } else if (n === 'save') sfx('save'); else if (n === 'nextball') sfx('ready');
            else if (n === 'over') finish();
        });
        T.events.length = 0;
    }
    function finish() {
        state = 'over'; sfx('over'); if (T.score > best) { best = T.score; try { localStorage.setItem('pinball_best', String(best)); } catch (e) { } }
        setTimeout(function () { ov.innerHTML = '<div>Koniec gry<br><span style="font-size:24px;font-weight:normal">Wynik: ' + T.score + (T.score >= best ? ' (nowy rekord!)' : ' (rekord: ' + best + ')') + '<br>Dotknij, aby zagrać ponownie</span></div>'; ov.classList.add('show'); }, 900);
    }
    function newGame() { T.reset(); state = 'play'; ov.classList.remove('show'); popups = []; pointers = {}; syncInput(); }
    function prepare() { state = 'ready'; ov.innerHTML = '<div>Pinball<br><span style="font-size:24px;font-weight:normal">Lewa połowa ekranu: lewa płetwa · prawa połowa: prawa płetwa<br>Przytrzymaj prawą stronę, aby naciągnąć sprężynę, puść, aby wystrzelić kulę<br>Dotknij, aby zacząć</span></div>'; ov.classList.add('show'); }

    // ---- input ------------------------------------------------------------------------------------------------------------------
    function syncInput() {
        var l = false, r = false, chargeR = false;
        Object.keys(pointers).forEach(function (k) { if (pointers[k] === 'l') l = true; else r = true; });
        if (state !== 'play') { l = r = false; }
        T.setFlipper('l', l);
        if (T.state === 'plunger') { T.setFlipper('r', false); if (r) T.setCharge(true); else T.setCharge(false); } else T.setFlipper('r', r);
        if (T.state !== 'plunger') T.charging = false;
    }
    canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault(); initAudio(); if (state !== 'play') return;
        var rect = canvas.getBoundingClientRect(); pointers[e.pointerId] = (e.clientX - rect.left) < view.W / 2 ? 'l' : 'r'; syncInput();
    });
    function up(e) { if (pointers[e.pointerId]) { delete pointers[e.pointerId]; syncInput(); } }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    var keys = {};
    window.addEventListener('keydown', function (e) {
        initAudio(); if (e.repeat) return;
        var m = { ArrowLeft: 'l', z: 'l', Z: 'l', ArrowRight: 'r', '/': 'r', ' ': 'r', ArrowDown: 'r' }[e.key]; if (!m) return; e.preventDefault(); pointers['k' + e.key] = m; syncInput();
    });
    window.addEventListener('keyup', function (e) { if (pointers['k' + e.key]) { delete pointers['k' + e.key]; syncInput(); } });
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); initAudio(); if (state === 'ready' || state === 'over') newGame(); });

    var lastPlunger = false;
    function frame(t) {
        var dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; clock += dt;
        if (state === 'play' || state === 'over') { T.step(dt); handleEvents(); if (T.state === 'plunger' !== lastPlunger) { lastPlunger = T.state === 'plunger'; syncInput(); } if (T.charging && Math.floor(T.charge * 12) !== frame.cs) { frame.cs = Math.floor(T.charge * 12); sfx('charge', T.charge); } }
        popups.forEach(function (p) { p.t -= dt; p.y -= 30 * dt; }); popups = popups.filter(function (p) { return p.t > 0; }); shake = Math.max(0, shake - dt * 2);
        draw(); requestAnimationFrame(frame);
    }
    KioskBar.addButton(muteLabel(), toggleMute, function (b) { muteBtn = b; });
    KioskBar.addButton('Nowa gra', function () { initAudio(); newGame(); });
    window.addEventListener('resize', layout);
    window.PIN = { T: T, state: function () { return { state: state, score: T.score, balls: T.balls, tstate: T.state, mult: T.mult, best: best, ball: { x: T.ball.x, y: T.ball.y, vx: T.ball.vx, vy: T.ball.vy } }; }, newGame: newGame,
        flip: function (s, on) { pointers['t' + s] = s; if (!on) delete pointers['t' + s]; syncInput(); }, step: function (dt) { T.step(dt); handleEvents(); }, view: function () { return view; }, sounds: function () { return { muted: muted, log: soundLog.slice(), ctx: actx ? actx.state : null }; }, toggleMute: toggleMute, draw: draw };
    layout(); prepare(); requestAnimationFrame(frame);
})();
