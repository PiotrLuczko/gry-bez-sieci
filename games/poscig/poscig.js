// Pościg: a rail shooter in the spirit of Virtua Cop 2. Bank robbery -> car chase -> (you choose) airport or port.
// Touch = shoot where you touch. Bandits show a red ring before they fire; do not hit hostages and civilians.
(function () {
    'use strict';
    var A = window.PO_ART, P = window.PC_ART;
    var params = new URLSearchParams(window.location.search);
    function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    var rng = params.get('seed') ? mulberry32(+params.get('seed')) : Math.random;
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), tableEl = document.getElementById('table'), ov = document.getElementById('ov');
    var VW = 800, VH = 450, MAG = 6, RELOAD_BTN = { x: 636, y: 396, w: 152, h: 48 }, HUD_Y = 388, MAX_LIVES = 5, VS = 1.5, VAN_X = 640;

    // ---- sound: everything is synthesised (no sample files); voices use a sawtooth through vowel formants ---------------
    var actx = null, master = null, noiseBuf = null, muted = false, soundLog = [], muteBtn = null, beatT = 0, beatN = 0, sirenT = 0, sirenN = 0;
    try { muted = localStorage.getItem('poscig_muted') === '1'; } catch (e) { }
    function initAudio() {
        if (!actx) {
            var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            try {
                actx = new AC(); master = actx.createGain(); master.gain.value = 0.6; master.connect(actx.destination);
                noiseBuf = actx.createBuffer(1, Math.floor(actx.sampleRate * 1.2), actx.sampleRate);
                var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
            } catch (e) { actx = null; return; }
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
    function noise(dur, vol, cutoff, delay, type, q) {
        if (!actx || !master || !noiseBuf) return;
        var t = actx.currentTime + (delay || 0), src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
        src.buffer = noiseBuf; f.type = type || 'lowpass'; f.Q.value = q || 1; f.frequency.setValueAtTime(cutoff, t); if (!type) f.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff / 8), t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(master); src.start(t); src.stop(t + dur + 0.02);
    }
    // a voice: pitch path [[time 0..1, Hz]...], vowel formants, vibrato (Hz depth), so "aaaa" screams and grunts come out funny
    function voice(path, dur, vol, form, vibDepth, delay) {
        if (!actx || !master) return;
        var t0 = actx.currentTime + (delay || 0), g = actx.createGain(), i;
        g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.04); g.gain.setValueAtTime(vol, t0 + dur * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        g.connect(master);
        [0, 1].forEach(function (k) {
            var o = actx.createOscillator(); o.type = 'sawtooth'; o.detune.value = k ? 9 : -9;
            o.frequency.setValueAtTime(path[0][1], t0); for (i = 1; i < path.length; i++) o.frequency.linearRampToValueAtTime(path[i][1], t0 + path[i][0] * dur);
            if (vibDepth) { var l = actx.createOscillator(), lg = actx.createGain(); l.frequency.value = 7.5; lg.gain.value = vibDepth; l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur + 0.05); }
            form.forEach(function (fr, n) { var f = actx.createBiquadFilter(), fg = actx.createGain(); f.type = 'bandpass'; f.frequency.value = fr; f.Q.value = 5; fg.gain.value = n ? 0.7 : 1; o.connect(f); f.connect(fg); fg.connect(g); });
            o.start(t0); o.stop(t0 + dur + 0.05);
        });
    }
    var VOICE_A = [850, 1250], VOICE_O = [520, 900], VOICE_I = [330, 2200];
    function sfx(name) {
        if (muted) return;
        soundLog.push(name); if (soundLog.length > 500) soundLog.shift();
        if (name === 'shoot') { noise(0.11, 0.35, 5000); tone(900, 140, 0.11, 'square', 0.12); }
        else if (name === 'dry') tone(260, 140, 0.04, 'square', 0.1);
        else if (name === 'reload') { tone(700, 420, 0.05, 'square', 0.1); tone(500, 800, 0.06, 'square', 0.1, 0.5); tone(1000, 600, 0.05, 'square', 0.1, 0.85); }
        else if (name === 'kill') { tone(320, 80, 0.16, 'square', 0.1); noise(0.12, 0.16, 2500); }
        else if (name === 'head') { tone(320, 80, 0.16, 'square', 0.1); noise(0.12, 0.16, 2500); tone(1800, 2600, 0.2, 'sine', 0.1, 0.05); }
        else if (name === 'hit') tone(240, 150, 0.08, 'square', 0.1);
        else if (name === 'spark') { tone(1800, 900, 0.05, 'square', 0.06); noise(0.05, 0.12, 6000); }
        else if (name === 'aim') tone(1300, 1300, 0.05, 'sine', 0.05);
        else if (name === 'efire') { noise(0.2, 0.3, 3000); tone(300, 90, 0.18, 'sawtooth', 0.1); }
        else if (name === 'hurt') { tone(200, 45, 0.45, 'sawtooth', 0.16); noise(0.35, 0.3, 1500); }
        else if (name === 'scream') { voice([[0, 420], [0.12, 980], [0.5, 900], [1, 620]], 1.35, 0.26, VOICE_A, 45); voice([[0, 430], [0.12, 1000], [0.5, 920], [1, 640]], 1.35, 0.1, VOICE_A, 60, 0.03); }
        else if (name === 'yelp') voice([[0, 600], [0.4, 1000], [1, 800]], 0.35, 0.2, VOICE_I, 30);
        else if (name === 'oj') voice([[0, 300], [1, 190]], 0.3, 0.2, VOICE_O, 12);
        else if (name === 'argh') { voice([[0, 210], [0.3, 230], [1, 70]], 0.7, 0.24, [700, 1100], 22); noise(0.5, 0.12, 1800); }
        else if (name === 'saved') [523, 659, 784, 1046].forEach(function (f, k) { tone(f, f, 0.12, 'square', 0.08, k * 0.09); });
        else if (name === 'boom') { noise(0.7, 0.5, 2200); tone(150, 35, 0.6, 'sawtooth', 0.2); }
        else if (name === 'screech') { noise(0.6, 0.16, 2600, 0, 'bandpass', 6); tone(1100, 1500, 0.5, 'sawtooth', 0.03); }
        else if (name === 'van') { tone(90, 180, 0.9, 'sawtooth', 0.1); noise(0.9, 0.14, 1800); }
        else if (name === 'plane') { noise(1.2, 0.25, 900); tone(80, 260, 1.2, 'sawtooth', 0.09); }
        else if (name === 'horn') { tone(110, 108, 1.3, 'sawtooth', 0.16); tone(138, 136, 1.3, 'sawtooth', 0.1); }
        else if (name === 'boss') { tone(110, 100, 0.6, 'sawtooth', 0.14); tone(82, 76, 0.8, 'sawtooth', 0.12, 0.3); }
        else if (name === 'clear') [392, 523, 659, 784, 1046].forEach(function (f, k) { tone(f, f, 0.16, 'square', 0.09, k * 0.13); });
        else if (name === 'over') [330, 262, 196, 131].forEach(function (f, k) { tone(f, f * 0.98, 0.32, 'triangle', 0.16, k * 0.3); });
    }
    function ambience(dt, road) {                                            // beat in slot scenes; engine hum and siren on the road
        if (muted) return;
        if (road) {
            beatT += dt; if (beatT >= 0.14) { beatT = 0; tone(64, 58, 0.16, 'sawtooth', 0.035); }
            sirenT += dt; if (sirenT >= 0.55) { sirenT = 0; sirenN++; tone(sirenN % 2 ? 660 : 880, sirenN % 2 ? 700 : 840, 0.5, 'sine', 0.035); }
        } else { beatT += dt; if (beatT >= 0.5) { beatT = 0; beatN++; tone(beatN % 2 ? 110 : 98, beatN % 2 ? 105 : 94, 0.22, 'triangle', 0.045); } }
    }
    function muteLabel() { return muted ? 'Dźwięk wył.' : 'Dźwięk wł.'; }
    function toggleMute() {
        muted = !muted; try { localStorage.setItem('poscig_muted', muted ? '1' : '0'); } catch (e) { }
        if (muteBtn) muteBtn.textContent = muteLabel();
        if (!muted) { initAudio(); sfx('dry'); }
    }

    // ---- definitions ------------------------------------------------------------------------------------------------
    var SL = [];
    [100, 300, 500].forEach(function (x) { SL.push({ type: 'window', x: x, y: 52, w: 110, h: 128 }); });            // 0-2
    [200, 400].forEach(function (x) { SL.push({ type: 'door', x: x, y: 180, w: 90, h: 200 }); });                    // 3-4
    [100, 300, 500].forEach(function (x) { SL.push({ type: 'crate', x: x, y: 300, w: 110, h: 80 }); });             // 5-7
    var SEGS = {
        bank: { kind: 'slots', theme: 'bankfront', name: 'Napad na bank', aim: 1.25, escape: 'van', boardX: 640 },
        chase: { kind: 'road', name: 'Pościg', aim: 1.1 },
        airport: { kind: 'slots', theme: 'hangar', name: 'Lotnisko', aim: 0.95, escape: 'plane', boardX: 690, bossHp: 14, perch: { type: 'window', x: 718, y: 204, w: 70, h: 128, noframe: true, dx: 0 }, escapeT: 22 },
        port: { kind: 'slots', theme: 'port', name: 'Port', aim: 0.9, escape: 'ship', boardX: 664, bossHp: 16, perch: { type: 'window', x: 730, y: 184, w: 70, h: 128, noframe: true, dx: 0 }, escapeT: 26 }
    };
    var KIND = { b: { hp: 1, mul: 1, rise: 0.28, pts: 100 }, s: { hp: 2, mul: 1.06, rise: 0.3, pts: 150 }, c: { hp: 1, mul: 1, rise: 0.35, pts: 0 }, B: { hp: 14, mul: 1.15, rise: 0.3, pts: 1000 }, h: { hp: 1, mul: 1, rise: 0.3, pts: 0 },
        H: { hp: 1, mul: 1, rise: 0.32, pts: 300 }, r: { hp: 1, mul: 1, rise: 0, pts: 150 } };
    var SLOT_SCALE = { window: 0.82, door: 1.0, crate: 1.12 };

    // ---- state --------------------------------------------------------------------------------------------------------
    var state = 'ready', seg = null, segId = 'bank', hold = false, clock = 0, wt = 0, script = [], scriptIdx = 0, introT = 0, trans = null;
    var slots = SL, ents = [], nid = 1, lives = 3, ammo = MAG, reloadT = 0, score = 0, best = loadBest(), combo = 0, lastFire = -9, escaped = 0, saved = 0, shotsAll = 0, hitsAll = 0;
    var holes = [], popups = [], sparks = [], reticle = null, damage = 0, recoil = 0, banner = null, view = null, bg = null, bgKey = '', last = 0, shake = 0;
    var vehDx = 0, bossT0 = -1, bossSeen = false, vanBounce = 0, vanGone = 0, choice = null;
    var road = null;

    function loadBest() { try { return +localStorage.getItem('poscig_best') || 0; } catch (e) { return 0; } }
    function saveBest() { try { localStorage.setItem('poscig_best', String(best)); } catch (e) { } }
    function mult() { return Math.min(5, 1 + Math.floor(combo / 3)); }
    function addScore(n) { score += n; if (score > best) { best = score; saveBest(); } updateTitle(); }
    function updateTitle() { var t = document.querySelector('#kbar .ktitle'); if (t) t.textContent = (seg ? seg.name : 'Pościg') + ' · wynik: ' + score; }
    function popup(x, y, text, color) { popups.push({ x: x, y: y, text: text, color: color, t: 1 }); }
    function pick(list, avoid) { var c = list.filter(function (x) { return avoid.indexOf(x) < 0; }); if (!c.length) c = list; return c[Math.floor(rng() * c.length)]; }

    // ---- flow ---------------------------------------------------------------------------------------------------------
    function newGame() {
        score = 0; lives = 3; combo = 0; escaped = 0; saved = 0; shotsAll = 0; hitsAll = 0; choice = null; ov.classList.remove('show'); hold = false;
        startSeg('bank');
    }
    function startSeg(id) {
        segId = id; seg = SEGS[id]; ents = []; holes = []; popups = []; sparks = []; vehDx = 0; bossT0 = -1; bossSeen = false; vanBounce = 0; vanGone = 0; trans = null; wt = 0; scriptIdx = 0;
        ammo = MAG; reloadT = 0; banner = null; updateTitle();
        if (seg.kind === 'slots') {
            slots = SL.concat(seg.perch ? [seg.perch] : []); if (seg.perch) seg.perch.dx = 0;
            script = buildScript(id); buildBackdrop(true);
        } else { road = newRoad(); buildBackdrop(true); }
        state = 'intro'; introT = 2.0;
    }
    function segmentDone() {
        if (segId === 'bank') { state = 'trans'; trans = { type: 'van', t: 0, dur: 2.6, next: 'chase' }; sfx('van'); }
        else if (segId === 'chase') { state = 'trans'; trans = { type: 'turn', t: 0, dur: 1.8, next: choice || 'airport' }; }
        else won();
    }
    function won() {
        state = 'won'; sfx('clear'); var acc = shotsAll ? hitsAll / shotsAll : 0, bonus = Math.round(acc * 2000) + saved * 200 - escaped * 50; if (bonus < 0) bonus = 0; addScore(bonus); saveBest();
        ov.innerHTML = '<div>Bandyci aresztowani!<br><span style="font-size:24px;font-weight:normal">Uratowani zakładnicy: ' + saved + ' · uciekło do vana: ' + escaped + '<br>Celność: ' + Math.round(acc * 100) + '% · bonus: +' + bonus +
            '<br>Wynik: ' + score + ' (rekord: ' + best + ')<br>Dotknij, aby zagrać ponownie</span></div>'; ov.classList.add('show');
    }
    function gameOver(why) {
        state = 'over'; sfx('over'); if (score > best) { best = score; saveBest(); }
        ov.innerHTML = '<div>' + (why || 'Koniec gry') + '<br><span style="font-size:24px;font-weight:normal">Wynik: ' + score + ' (rekord: ' + best + ')<br>Dotknij, aby zagrać ponownie</span></div>'; ov.classList.add('show');
    }
    function playerHit(snd) { lives--; combo = 0; damage = 0.7; shake = 0.5; sfx(snd || 'hurt'); if (lives <= 0) gameOver(); }

    // ---- scripts (what appears when) ----------------------------------------------------------------------------------
    function buildScript(id) {
        var s = SEGS[id], out = [], t = 0.9, recent = [], i, n = id === 'bank' ? 22 : 18;
        var wins = [0, 1, 2], doors = [3, 4], crates = [5, 6, 7], any = [0, 1, 2, 3, 4, 5, 6, 7];
        for (i = 0; i < n; i++) {
            var r = rng(), kind, slot;
            if (i === 1 || (i % 7 === 3)) kind = 'H'; else if (i % 5 === 4) kind = 'r'; else if (i === 8 && id === 'bank') kind = 'c'; else if (i === 11) kind = 'h'; else kind = r < (id === 'bank' ? 0 : 0.28) ? 's' : 'b';
            if (id === 'bank' && i % 6 === 2) kind = 's' === kind ? 'b' : kind;
            slot = kind === 'H' ? pick(wins.concat(doors), recent) : kind === 'r' ? pick(doors, []) : kind === 'h' ? pick(crates, recent) : pick(any, recent);
            recent.push(slot); if (recent.length > 3) recent.shift();
            out.push({ t: t, slot: slot, kind: kind, aim: s.aim * (0.92 + rng() * 0.16) * (kind === 'H' ? 1.5 : 1) });
            t += (kind === 'c' || kind === 'h') ? 0.8 : (id === 'bank' ? 1.7 : 1.45) * (0.75 + rng() * 0.5);
            if (i % 3 === 2) t -= 0.7;
        }
        if (s.perch) out.push({ t: 11, slot: 8, kind: 'B', aim: s.aim * 0.9, hp: s.bossHp });
        out.sort(function (a, b) { return a.t - b.t; });
        return out;
    }

    // ---- slot-scene entities --------------------------------------------------------------------------------------------
    function slotBusy(i) { return ents.some(function (e) { return e.slot === i && e.state !== 'gone' && e.kind !== 'r'; }); }
    function spawn(slot, kind, aim, hp) {
        var k = KIND[kind], e = { id: nid++, slot: slot, kind: kind, state: 'in', t: 0, pop: 0, hp: hp || k.hp, aimDur: aim || 1, look: { aim: 0, flash: 0, hit: 0, dead: 0, variant: Math.floor(rng() * 2), t: 0 }, stay: kind === 'h' ? 2.4 : 2.0 };
        if (kind === 'r') { var sl = slots[slot]; e.x = sl.x; e.vx = 130 + rng() * 60; e.state = 'run'; e.pop = 1; e.look.phase = 0; e.aimDur = 0; sfx('yelp'); }
        if (kind === 'H') sfx('yelp');
        ents.push(e); return e;
    }
    function geom(e) {
        var sl = slots[e.slot], s = SLOT_SCALE[sl.type] * KIND[e.kind].mul, base, clip = null, coverTop = null, sx = sl.x + (sl.dx || 0);
        if (sl.type === 'window') { base = sl.y + sl.h + 4; clip = { x: sx - sl.w / 2, y: sl.y, w: sl.w, h: sl.h }; }
        else if (sl.type === 'door') { base = sl.y + sl.h - 42; clip = { x: sx - sl.w / 2, y: sl.y, w: sl.w, h: sl.h - 62 }; }
        else { base = sl.y + 22; coverTop = sl.y; clip = { x: sx - 220, y: -200, w: 440, h: sl.y + 200 }; }
        return { x: sx, yb: base + (1 - e.pop) * 150 * s, s: s, clip: clip, coverTop: coverTop };
    }
    function runnerGeom(e) { var s = 0.95; return { x: e.x, yb: 330, s: s }; }
    function visible(e) { if (e.kind === 'r') return e.state === 'run'; return (e.state === 'in' || e.state === 'aim' || e.state === 'fire' || e.state === 'out' || e.state === 'stay') && e.pop >= 0.3; }
    function fire(e) {
        e.state = 'fire'; e.t = 0; lastFire = clock; e.look.aim = 0; sfx('efire');
        if (state === 'play') playerHit('hurt');
    }
    function updateEnts(dt) {
        ents.forEach(function (e) {
            var k = KIND[e.kind]; e.look.t += dt;
            if (e.look.hit > 0) e.look.hit = Math.max(0, e.look.hit - dt * 3);
            if (e.kind === 'r') {
                if (e.state === 'run') { e.x += e.vx * dt; e.look.phase += dt * 15; if (e.x >= seg.boardX) { e.state = 'board'; e.t = 0; escaped++; vanBounce = 1; sfx('kill'); popup(seg.boardX, 300, 'Uciekł!', '#ff9f43'); } }
                else if (e.state === 'board') { e.t += dt; if (e.t > 0.2) e.state = 'gone'; }
                else if (e.state === 'dead') { e.look.dead += dt / 0.55; if (e.look.dead >= 1) e.state = 'gone'; }
                return;
            }
            if (e.state === 'in') {
                e.pop += dt / k.rise;
                if (e.pop >= 1) { e.pop = 1; e.t = 0; if (e.kind === 'c' || e.kind === 'h') e.state = 'stay'; else { e.state = 'aim'; sfx('aim'); } }
            } else if (e.state === 'aim') {
                e.t += dt; e.look.aim = Math.max(0.001, e.t / e.aimDur);
                if (e.t >= e.aimDur) { if (clock - lastFire < 0.5) e.aimDur += 0.4; else fire(e); }
            } else if (e.state === 'fire') {
                e.t += dt; e.look.flash = Math.max(0, 1 - e.t / 0.2); if (e.t >= 0.2) { e.state = 'out'; e.look.flash = 0; }
            } else if (e.state === 'stay') {
                e.t += dt; if (e.t >= e.stay) e.state = 'out';
            } else if (e.state === 'out') {
                e.pop -= dt / 0.25;
                if (e.pop <= 0) { e.pop = 0; if (e.kind === 'B') { e.state = 'wait'; e.t = 0; } else e.state = 'gone'; }
            } else if (e.state === 'wait') {
                e.t += dt; if (e.t >= 0.7) { e.state = 'in'; e.t = 0; }
            } else if (e.state === 'dead') {
                e.look.dead += dt / 0.55; if (e.look.dead >= 1) e.state = 'gone';
            }
        });
        ents = ents.filter(function (e) { return e.state !== 'gone'; });
    }

    // ---- hit tests: slot scenes ---------------------------------------------------------------------------------------
    function inCircle(x, y, cx, cy, r) { return (x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r; }
    function hitSlots(x, y) {
        for (var i = ents.length - 1; i >= 0; i--) {
            var e = ents[i]; if (!visible(e)) continue;
            if (e.kind === 'r') {
                var rg = runnerGeom(e), u = rg.s;
                if (inCircle(x, y, rg.x, rg.yb - 92 * u, 24 * u) || (Math.abs(x - rg.x) < 27 * u && y > rg.yb - 132 * u && y < rg.yb - 106 * u)) return { e: e, head: true };
                if (Math.abs(x - rg.x) < 36 * u && y > rg.yb - 80 * u && y < rg.yb + 46 * u) return { e: e, head: false };
                continue;
            }
            var g = geom(e), s = g.s;
            if (g.coverTop !== null && y >= g.coverTop) continue;
            if (x < g.clip.x || x > g.clip.x + g.clip.w || y < g.clip.y || y > g.clip.y + g.clip.h) continue;
            if (e.kind === 'h') { if (inCircle(x, y, g.x, g.yb - 46 * s, 34 * s)) return { e: e, head: false }; continue; }
            if (e.kind === 'H') {                                                          // hostage in front, bandit behind
                var hx = g.x - 22 * s, hyb = g.yb + 8 * s, hu = 0.9 * s, bx = g.x + 10 * s, byb = g.yb - 6 * s, bu = 0.98 * s;
                if (inCircle(x, y, hx, hyb - 92 * hu, 21 * hu) || (Math.abs(x - hx) < 33 * hu && y > hyb - 76 * hu && y < hyb + 4)) return { e: e, hostage: true };
                if (inCircle(x, y, bx, byb - 92 * bu, 22 * bu) || (Math.abs(x - bx) < 27 * bu && y > byb - 130 * bu && y < byb - 108 * bu)) return { e: e, head: true };
                if (Math.abs(x - bx) < 36 * bu && y > byb - 80 * bu && y < byb + 4) return { e: e, head: false };
                continue;
            }
            if (inCircle(x, y, g.x, g.yb - 92 * s, 22 * s) || (Math.abs(x - g.x) < 27 * s && y > g.yb - 130 * s && y < g.yb - 108 * s)) return { e: e, head: true };
            if (Math.abs(x - g.x) < 36 * s && y > g.yb - 80 * s && y < g.yb + 4) return { e: e, head: false };
            if (e.kind === 'c' && Math.abs(x - g.x) < 44 * s && y > g.yb - 118 * s && y < g.yb - 60 * s) return { e: e, head: false };
        }
        return null;
    }
    function killEnt(e, head, x, y) {
        var pts = (KIND[e.kind].pts + (head ? 100 : 0)) * mult(); combo++; addScore(pts);
        e.state = 'dead'; e.look.dead = 0.001; e.look.flash = 0; sfx(head ? 'head' : 'kill');
        sfx(e.kind === 'B' ? 'argh' : 'oj'); popup(x, y, '+' + pts + (head ? ' w głowę!' : ''), head ? '#ffe14d' : '#ffffff');
        if (e.kind === 'H') { saved++; sfx('saved'); popup(x, y + 26, 'Zakładnik uratowany!', '#7cfc7c'); }
    }
    function shootSlots(x, y) {
        var r = hitSlots(x, y); if (!r) { holes.push({ x: x, y: y, t: 3 }); return; }
        var e = r.e, g = e.kind === 'r' ? runnerGeom(e) : geom(e);
        if (r.hostage) { e.state = 'out'; popup(g.x, g.yb - 130 * g.s, 'Zakładnik!', '#ff5a5a'); playerHit('scream'); return; }
        if (e.kind === 'c') { e.state = 'dead'; e.look.dead = 0.001; popup(g.x, g.yb - 130 * g.s, 'Cywil!', '#ff5a5a'); playerHit('scream'); return; }
        if (e.kind === 'h') { e.state = 'dead'; e.look.dead = 0.001; lives = Math.min(MAX_LIVES, lives + 1); sfx('saved'); popup(g.x, g.yb - 100 * g.s, '+1 życie', '#ff8fa0'); return; }
        e.hp -= r.head ? 2 : 1; e.look.hit = 1; hitsAll++;
        if (e.hp <= 0) killEnt(e, r.head, g.x, g.yb - 140 * g.s); else { sfx('hit'); sfx('oj'); }
    }

    // ---- the road ---------------------------------------------------------------------------------------------------
    function newRoad() {
        var r = { t: 0, scroll: 0, sway: 0, scen: [], rents: [], sc: [], si: 0, phase: 'chase', forkT: 0, truckDead: false, choice: null, nextScen: 0 };
        for (var z = 12; z < 130; z += 9) addScenery(r, z);
        r.sc = [{ t: 1.0, k: 'civ', lane: 1 }, { t: 2.2, k: 'sedan', lane: 0, hp: 5 }, { t: 7.5, k: 'bike', side: -1 }, { t: 9.5, k: 'civ', lane: -1 }, { t: 10.5, k: 'sedan', lane: 1, hp: 5 },
            { t: 15.5, k: 'bike', side: 1 }, { t: 17.5, k: 'bike', side: -1 }, { t: 21, k: 'civ', lane: 0 }, { t: 23, k: 'truck', lane: 0, hp: 22 }];
        return r;
    }
    function addScenery(r, z) {
        var side = r.nextScen % 2 ? 1 : -1, type = ['building', 'tree', 'lamp', 'building', 'tree'][r.nextScen % 5];
        r.scen.push({ z: z, side: side, type: type, hue: 200 + (r.nextScen * 37) % 80 }); r.nextScen++;
    }
    function moveScenery(r, dt) {
        r.scen.forEach(function (s) { s.z -= 30 * dt; }); r.scen = r.scen.filter(function (s) { return s.z > 4.7; });
        var far = 0; r.scen.forEach(function (s) { far = Math.max(far, s.z); }); while (far < 128) { far += 9; addScenery(r, far); }
    }
    function rp(z, lane) { return P.proj(z, lane); }
    function rspawn(k, o) {
        var e = { id: nid++, kind: k, lane: o.lane || 0, z: o.z || 60, state: 'come', t: 0, hp: o.hp || 1, hp0: o.hp || 1, zt: o.zt || 12, life: 13, gun: { state: 'wait', t: 0, pop: 0, aimDur: SEGS.chase.aim, n: 0, side: 1 }, open: 0, tRel: 0, look: { aim: 0, flash: 0, variant: Math.floor(rng() * 2), t: 0, hit: 0 }, barrelT: 3, side: o.side || 0, dead: false };
        if (k === 'sedan') { e.zt = 10.6 + rng() * 1.2; e.col = ['#c83a3a', '#6e1414']; e.gun.t = -0.6; }
        if (k === 'civ') { e.z = 46; e.col = [['#2f6fd0', '#173c7a'], ['#e0b12a', '#8a6410'], ['#2a9d6a', '#14563a']][Math.floor(rng() * 3)]; }
        if (k === 'bike') { e.z = 26; e.lane = o.side * 3.2; e.laneT = o.side * 0.95; e.hp = 2; e.hp0 = 2; e.zt = 10; }
        if (k === 'truck') { e.zt = 12.5; e.hp = 22; e.hp0 = 22; e.z = 40; }
        if (k === 'barrel') { e.state = 'roll'; e.rot = 0; }
        if (k === 'sign') { e.state = 'roll'; }
        if (k === 'fvan') { e.zt = 24; e.z = 60; }
        road.rents.push(e); return e;
    }
    function gunCycle(e, dt, allowed) {                                       // gunman pops out, aims (ring), fires, hides
        var g = e.gun; g.t += dt;
        if (g.state === 'wait') { if (allowed && g.t >= 1.5) { g.state = 'in'; g.t = 0; g.side = rng() < 0.5 ? -1 : 1; } }
        else if (g.state === 'in') { g.pop = Math.min(1, g.t / 0.25); if (g.t >= 0.25) { g.state = 'aim'; g.t = 0; sfx('aim'); } }
        else if (g.state === 'aim') {
            e.look.aim = Math.max(0.001, g.t / g.aimDur);
            if (g.t >= g.aimDur) { if (clock - lastFire < 0.5) g.aimDur += 0.4; else { g.state = 'fire'; g.t = 0; lastFire = clock; e.look.aim = 0; sfx('efire'); if (state === 'play') playerHit('hurt'); } }
        } else if (g.state === 'fire') { e.look.flash = Math.max(0, 1 - g.t / 0.2); if (g.t >= 0.2) { g.state = 'out'; g.t = 0; e.look.flash = 0; } }
        else if (g.state === 'out') { g.pop = Math.max(0, 1 - g.t / 0.25); if (g.t >= 0.25) { g.state = 'wait'; g.t = 0; g.pop = 0; } }
    }
    function boom(e) { e.state = 'boom'; e.t = 0; sfx('boom'); shake = 0.5; }
    function updateRoad(dt) {
        var r = road, vp = 30; r.t += dt; r.scroll += vp * dt; r.sway = 0;
        moveScenery(r, dt);
        if (state === 'play' && r.phase === 'chase') { while (r.si < r.sc.length && r.sc[r.si].t <= r.t) { var q = r.sc[r.si++]; if (q.k === 'civ') rspawn('civ', { lane: q.lane }); else if (q.k === 'sedan') rspawn('sedan', { lane: q.lane, hp: q.hp }); else if (q.k === 'bike') { rspawn('bike', { side: q.side }); sfx('screech'); } else if (q.k === 'truck') { rspawn('truck', { lane: q.lane }); banner = { text: 'CIĘŻARÓWKA!', t: 1.6 }; sfx('boss'); } } }
        ambience(dt, true);
        r.rents.forEach(function (e) {
            e.t += dt; e.look.t += dt; if (e.look.hit > 0) e.look.hit = Math.max(0, e.look.hit - dt * 3);
            if (e.kind === 'civ') { e.z -= 11 * dt; if (e.z < 4.6) e.state = 'gone'; }
            else if (e.kind === 'barrel') { e.z -= 4.6 * dt; e.rot += dt * 5; if (e.z <= 6.3 && e.state === 'roll') { e.state = 'gone'; if (state === 'play') { playerHit('hurt'); popup(400, 250, 'Beczka!', '#ff5a5a'); } sfx('boom'); } }
            else if (e.kind === 'sign') { e.z -= 9 * dt; if (e.z < 6.5 && e.state === 'roll') { if (!r.choice) chooseDest(rng() < 0.5 ? 'airport' : 'port', true); e.state = 'gone'; } }
            else if (e.kind === 'fvan') {
                if (e.state === 'come') { e.z += (e.zt - e.z) * Math.min(1, dt * 1.5); if (r.choice) { e.state = 'away'; e.t = 0; } }
                else if (e.state === 'away') { e.lane += (r.choice === 'airport' ? -1 : 1) * dt * 1.4; e.z += dt * 9; if (e.t > 3) e.state = 'gone'; }
            } else if (e.kind === 'sedan') {
                if (e.state === 'come') { e.z += (e.zt - e.z) * Math.min(1, dt * 2.2); if (Math.abs(e.z - e.zt) < 0.6) { e.state = 'cruise'; e.t = 0; } }
                else if (e.state === 'cruise') { e.life -= dt; if (e.gun.state !== 'dead') gunCycle(e, dt, true); if (e.life <= 0 && e.gun.state === 'wait') { e.state = 'leave'; e.t = 0; } }
                else if (e.state === 'leave') { e.z += 16 * dt; if (e.z > 110) e.state = 'gone'; }
                else if (e.state === 'boom') { if (e.t > 0.9) e.state = 'gone'; }
                if (e.state === 'come' || e.state === 'cruise') e.zHover = Math.sin(e.t * 1.7) * 0.5;
            } else if (e.kind === 'bike') {
                if (e.state === 'come') { e.z += (e.zt - e.z) * Math.min(1, dt * 2.6); e.lane += (e.laneT - e.lane) * Math.min(1, dt * 2.6); if (e.t > 1.6) { e.state = 'aim'; e.t = 0; e.gun.aimDur = SEGS.chase.aim * 0.85; e.gun.state = 'aim'; e.gun.t = 0; e.gun.pop = 1; sfx('aim'); } }
                else if (e.state === 'aim') { gunCycle(e, dt, false); if (e.gun.state === 'out' || e.gun.state === 'wait') { e.state = 'pass'; e.t = 0; } }
                else if (e.state === 'pass') { e.z -= 15 * dt; if (e.z < 4.6) e.state = 'gone'; }
                else if (e.state === 'boom') { if (e.t > 0.9) e.state = 'gone'; }
            } else if (e.kind === 'truck') {
                if (e.state === 'come') { e.z += (e.zt - e.z) * Math.min(1, dt * 1.6); if (Math.abs(e.z - e.zt) < 0.7) { e.state = 'cruise'; e.t = 0; } }
                else if (e.state === 'cruise') {
                    e.zHover = Math.sin(e.t * 1.3) * 0.4;
                    if (e.t > 1.2) e.open = Math.min(1, e.open + dt / 0.8);
                    if (e.open >= 1) { gunCycle(e, dt, true); e.barrelT -= dt; if (e.barrelT <= 0) { e.barrelT = 3.4; rspawn('barrel', { lane: e.lane + (rng() - 0.5) * 1.2, z: e.z - 1, hp: 1 }); sfx('spark'); } }
                } else if (e.state === 'boom') { if (e.t > 1.1) { e.state = 'gone'; r.truckDead = true; } }
            }
            if (e.state === 'boom' && e.kind !== 'truck' && e.t > 0.9) e.state = 'gone';
        });
        r.rents = r.rents.filter(function (e) { return e.state !== 'gone'; });
        // after the truck is destroyed: a quiet stretch, then the fork with the getaway van ahead
        if (r.phase === 'chase' && r.truckDead) { r.phase = 'fork'; r.forkT = 0; banner = { text: 'Rozwidlenie!', t: 1.4 }; rspawn('fvan', { z: 60, lane: 0 }); }
        if (r.phase === 'fork') {
            r.forkT += dt;
            if (r.forkT > 2.5 && !r.signs) { r.signs = true; rspawn('sign', { lane: -1.5, z: 70, hp: 1 }).dest = 'airport'; rspawn('sign', { lane: 1.5, z: 70, hp: 1 }).dest = 'port'; banner = { text: 'Strzel w tablicę: dokąd?', t: 2.4 }; }
            if (r.choice && r.forkT > 0.5) { r.exitT = (r.exitT || 0) + dt; if (r.exitT > 1.6 && state === 'play') segmentDone(); }
        }
    }
    function chooseDest(d, random) {
        road.choice = d; choice = d; sfx('clear'); popup(400, 190, (d === 'airport' ? 'LOTNISKO' : 'PORT') + (random ? ' (wylosowane)' : '!'), '#7cfc7c'); road.exitT = 0;
    }
    function rgeom(e) {
        var z = Math.max(4.6, e.z + (e.zHover || 0)), p = rp(z, e.lane), sc = p.q * VS;
        if (e.kind === 'sign') sc = p.q * 1.25;
        return { x: p.x, y: p.y, sc: sc, q: p.q };
    }

    // ---- hit tests: road ---------------------------------------------------------------------------------------------
    // where the leaning gunman is, in the vehicle's own units (x to the side, y up is negative), and how he is tilted
    function gunPose(e) {
        var pop = e.gun.pop, side = e.gun.side || 1;
        return e.kind === 'truck' ? { x: side * 128, y: -96 + (1 - pop) * 90, rot: side * 0.32, s: 0.9, floor: -96 } : { x: side * 84, y: -70 + (1 - pop) * 80, rot: side * 0.26, s: 0.66, floor: -66 };
    }
    function gunPoints(e, g) {                                                 // head and torso centres on the screen
        var p = gunPose(e), sn = Math.sin(p.rot), cs = Math.cos(p.rot), sc = g.sc;
        return { hx: g.x + (p.x + 92 * p.s * sn) * sc, hy: g.y + (p.y - 92 * p.s * cs) * sc, bx: g.x + (p.x + 44 * p.s * sn) * sc, by: g.y + (p.y - 44 * p.s * cs) * sc, r: 26 * p.s * sc, rb: 36 * p.s * sc, p: p };
    }
    function gunZone(e, g, x, y) {                                             // 'head' | 'body' | null
        if (!e.gun || e.gun.state === 'wait' || e.gun.state === 'dead' || e.gun.pop < 0.5) return null;
        var q = gunPoints(e, g); if ((y - g.y) / g.sc > q.p.floor) return null;
        if (inCircle(x, y, q.hx, q.hy, q.r)) return 'head';
        if (inCircle(x, y, q.bx, q.by, q.rb)) return 'body';
        return null;
    }
    function hitRoad(x, y) {
        var list = road.rents.filter(function (e) { return e.state !== 'gone' && e.state !== 'boom'; }).sort(function (a, b) { return a.z - b.z; });
        for (var i = 0; i < list.length; i++) {
            var e = list[i], g = rgeom(e), sc = g.sc, dx = x - g.x, dy = y - g.y;
            if (e.kind === 'barrel') { if (inCircle(x, y, g.x, g.y - 34 * sc, Math.max(20, 36 * sc))) return { e: e, part: 'body' }; continue; }
            if (e.kind === 'sign') { if (Math.abs(dx) < 135 * sc && dy > -238 * sc && dy < -112 * sc) return { e: e, part: 'body' }; continue; }
            if (e.kind === 'fvan') { if (Math.abs(dx) < 132 * sc * 0.9 && dy > -214 * sc * 0.9 && dy < 0) return { e: e, part: 'body' }; continue; }
            if (e.kind === 'civ') { if (Math.abs(dx) < 102 * sc && dy > -128 * sc && dy < 0) return { e: e, part: 'body' }; continue; }
            if (e.kind === 'sedan') {
                var gz = gunZone(e, g, x, y); if (gz) return { e: e, part: 'gun', head: gz === 'head' };
                if (Math.abs(dx) < 102 * sc && dy > -128 * sc && dy < 0) return { e: e, part: 'body' };
                continue;
            }
            if (e.kind === 'bike') {
                var rider = Math.abs(dx) < 27 * sc && dy > -70 * sc - 76 * 0.6 * sc && dy < -66 * sc - 2 * sc;
                if (inCircle(x, y, g.x, g.y + (-70 - 92 * 0.6) * sc, 24 * sc) || rider) return { e: e, part: 'rider', head: inCircle(x, y, g.x, g.y + (-70 - 92 * 0.6) * sc, 24 * sc) };
                if (Math.abs(dx) < 40 * sc && dy > -90 * sc && dy < 0) return { e: e, part: 'body' };
                continue;
            }
            if (e.kind === 'truck') {
                var tz = gunZone(e, g, x, y); if (tz) return { e: e, part: 'gun', head: tz === 'head' };
                if (Math.abs(dx) < 134 * sc && dy > -216 * sc && dy < 0) return { e: e, part: 'body' };
            }
        }
        return null;
    }
    function shootRoad(x, y) {
        var r = hitRoad(x, y); if (!r) return;
        var e = r.e, g = rgeom(e);
        if (e.kind === 'sign') { if (!road.choice) { chooseDest(e.dest, false); e.look.hit = 1; hitsAll++; } return; }
        if (e.kind === 'fvan') { sparks.push({ x: x, y: y, t: 0.3 }); sfx('spark'); return; }
        if (e.kind === 'barrel') { e.state = 'gone'; hitsAll++; addScore(50 * mult()); combo++; popup(g.x, g.y - 60 * g.sc, '+' + 50 * mult(), '#fff'); sfx('boom'); shake = 0.25; road.fx = road.fx || []; road.fx.push({ x: g.x, y: g.y - 34 * g.sc, s: g.sc * 0.9, t: 0 }); return; }
        if (e.kind === 'civ') { if (!e.hit) { e.hit = true; popup(g.x, g.y - 130 * g.sc, 'Cywil!', '#ff5a5a'); playerHit('scream'); } return; }
        sparks.push({ x: x, y: y, t: 0.3 });
        if (r.part === 'gun' && e.kind === 'sedan') {
            e.gun.state = 'dead'; e.gun.pop = 0; e.look.aim = 0; hitsAll++; combo++; addScore((100 + (r.head ? 100 : 0)) * mult()); sfx(r.head ? 'head' : 'kill'); sfx('oj');
            popup(g.x, g.y - 130 * g.sc, '+' + (100 + (r.head ? 100 : 0)) * mult(), '#ffe14d'); return;
        }
        if (r.part === 'gun' && e.kind === 'truck') { e.gun.state = 'out'; e.gun.t = 0; e.look.aim = 0; e.look.hit = 1; e.hp -= 2; hitsAll++; sfx('hit'); sfx('argh'); }
        else if (r.part === 'rider') { e.hp -= r.head ? 2 : 1; e.look.hit = 1; hitsAll++; sfx(r.head ? 'head' : 'hit'); sfx('oj'); if (r.head) combo++; }
        else { e.hp -= 1; e.look.hit = 1; hitsAll++; sfx('spark'); }
        if (e.hp <= 0) {
            var pts = ({ sedan: 400, bike: 250, truck: 1500 }[e.kind] || 100) * mult(); combo++; addScore(pts); boom(e);
            popup(g.x, g.y - 140 * g.sc, '+' + pts, '#ffe14d'); road.fx = road.fx || []; road.fx.push({ x: g.x, y: g.y - 60 * g.sc, s: g.sc * (e.kind === 'truck' ? 1.4 : 1), t: 0 });
            if (e.kind === 'bike') sfx('scream');
        }
    }

    // ---- shooting -----------------------------------------------------------------------------------------------------
    function reload() {
        if (state !== 'play' || reloadT > 0 || ammo >= MAG) return;
        reloadT = 0.9; sfx('reload');
    }
    function shoot(lx, ly) {
        if (state !== 'play') return;
        if (lx >= RELOAD_BTN.x && lx <= RELOAD_BTN.x + RELOAD_BTN.w && ly >= RELOAD_BTN.y && ly <= RELOAD_BTN.y + RELOAD_BTN.h) { reload(); return; }
        if (ly >= HUD_Y) return;
        if (reloadT > 0) { sfx('dry'); return; }
        if (ammo <= 0) { sfx('dry'); banner = { text: 'PRZEŁADUJ!', t: 0.8 }; return; }
        ammo--; shotsAll++; recoil = 1; reticle = { x: lx, y: ly, t: 0.2 }; sfx('shoot');
        if (seg.kind === 'slots') shootSlots(lx, ly); else shootRoad(lx, ly);
    }

    // ---- update -------------------------------------------------------------------------------------------------------
    function update(dt) {
        clock += dt; recoil = Math.max(0, recoil - dt * 8); damage = Math.max(0, damage - dt * 1.2); shake = Math.max(0, shake - dt * 2); vanBounce = Math.max(0, vanBounce - dt * 3);
        if (reticle) { reticle.t -= dt; if (reticle.t <= 0) reticle = null; }
        if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
        holes.forEach(function (h) { h.t -= dt; }); holes = holes.filter(function (h) { return h.t > 0; });
        popups.forEach(function (p) { p.t -= dt; p.y -= 26 * dt; }); popups = popups.filter(function (p) { return p.t > 0; });
        sparks.forEach(function (s) { s.t -= dt; }); sparks = sparks.filter(function (s) { return s.t > 0; });
        if (road && road.fx) { road.fx.forEach(function (f) { f.t += dt / 0.9; }); road.fx = road.fx.filter(function (f) { return f.t < 1; }); }
        if (!seg) return;
        if (state === 'intro') {
            introT -= dt; if (seg.kind === 'road') { road.scroll += 30 * dt; road.t += dt; moveScenery(road, dt); }
            if (introT <= 0) { state = 'play'; wt = 0; if (segId === 'chase') banner = { text: 'Ścigaj ich!', t: 1.4 }; }
        } else if (state === 'trans') {
            trans.t += dt; if (trans.type === 'turn' && road) { road.scroll += 30 * dt; moveScenery(road, dt); }
            if (trans.t >= trans.dur) { var nx = trans.next; startSeg(nx); }
        } else if (state === 'play') {
            if (seg.kind === 'slots') updateSlots(dt); else updateRoad(dt);
            if (reloadT > 0) { reloadT -= dt; if (reloadT <= 0) { reloadT = 0; ammo = MAG; } }
        } else if (seg.kind === 'slots') updateEnts(dt);
    }
    function updateSlots(dt) {
        wt += dt; ambience(dt, false);
        while (scriptIdx < script.length && script[scriptIdx].t <= wt) {
            var sp = script[scriptIdx], slot = sp.slot;
            if (sp.kind !== 'r' && slotBusy(slot)) { if (sp.kind === 'B') break; var free = [0, 1, 2, 3, 4, 5, 6, 7].filter(function (i) { return !slotBusy(i); }); if (!free.length) break; slot = free[Math.floor(rng() * free.length)]; }
            if (sp.kind === 'B') { bossT0 = wt; bossSeen = true; banner = { text: 'BOSS!', t: 1.8 }; sfx('boss'); }
            var e = spawn(slot, sp.kind, sp.aim, sp.hp); scriptIdx++;
        }
        // the escape vehicle (finale): starts to move a few seconds after the boss shows up
        if (seg.perch && bossSeen) {
            var tt = Math.max(0, wt - bossT0 - 4);
            if (tt > 0 && vehDx === 0) sfx(seg.escape === 'plane' ? 'plane' : 'horn');
            var T = seg.escapeT, kk = (800 - (seg.perch.x - seg.perch.w / 2)) / (T * T * T); vehDx = kk * tt * tt * tt; seg.perch.dx = vehDx;
            if (seg.perch.x + vehDx - seg.perch.w / 2 > 800 && ents.some(function (q) { return q.kind === 'B' && q.state !== 'dead'; })) { gameOver('Boss uciekł!'); return; }
        }
        updateEnts(dt);
        var bossAlive = ents.some(function (q) { return q.kind === 'B' && q.state !== 'dead'; }) || (seg.perch && !bossSeen);
        if (state === 'play' && !hold && scriptIdx >= script.length && !bossAlive && !ents.some(function (q) { return q.kind !== 'h' && q.state !== 'dead'; })) segmentDone();
    }

    // ---- drawing ------------------------------------------------------------------------------------------------------
    function layout() {
        var dpr = Math.min(1, window.devicePixelRatio || 1), W = tableEl.clientWidth, H = tableEl.clientHeight;        // 1 canvas pixel per CSS pixel: the old tablet cannot fill 1280x800 fast enough
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        var s = Math.min(W / VW, H / VH); view = { dpr: dpr, W: W, H: H, s: s, ox: (W - VW * s) / 2, oy: (H - VH * s) / 2 };
        RS = Math.max(1, Math.round(s * dpr * 1.3 * 10) / 10); A.setSpriteScale(RS); SPR = {}; covers = {};
        buildBackdrop(true);
    }
    function buildBackdrop(force) {
        if (!view || !seg) return;
        var k = view.s * view.dpr, key = (seg.theme || 'road') + '|' + k.toFixed(3);
        if (!force && key === bgKey) return;
        bgKey = key; bg = document.createElement('canvas'); bg.width = Math.round(VW * k); bg.height = Math.round(VH * k); bg.k = k;
        var c = bg.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0);
        if (seg.kind === 'slots') P.backdrop(c, seg.theme, slots); else { P.roadSky(c, 'day'); P.drawRoadStatic(c, false); }
    }
    var RS = 1.5, SPR = {}, covers = {};
    function sprite(key, w, h, ox, oy, fn, res) {                              // draw something once into a bitmap: (ox, oy) is the anchor inside it
        var sp = SPR[key];
        if (!sp) {
            var k = res || RS, cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
            var g = cv.getContext('2d'); g.scale(k, k); g.translate(ox, oy); fn(g); sp = SPR[key] = { cv: cv, w: w, h: h, ox: ox, oy: oy };
        }
        return sp;
    }
    function blit(c, sp, x, y, s) { c.drawImage(sp.cv, x - sp.ox * s, y - sp.oy * s, sp.w * s, sp.h * s); }
    function coverSprite(i) {                                                  // the foreground part of a hiding place, drawn once
        var sl = slots[i], key = seg.theme + i, cs = covers[key];
        if (cs === undefined) {
            if (sl.noframe) cs = null;
            else {
                var x0, y0, w, h;
                if (sl.type === 'window') { x0 = sl.x - sl.w / 2 - 16; y0 = sl.y - 14; w = sl.w + 32; h = sl.h + 40; }
                else if (sl.type === 'door') { x0 = sl.x - sl.w / 2 - 16; y0 = sl.y + sl.h - 70; w = sl.w + 32; h = 78; }
                else { x0 = sl.x - sl.w / 2 - 10; y0 = sl.y - 16; w = sl.w + 20; h = sl.h + 26; }
                var cv = document.createElement('canvas'); cv.width = Math.round(w * RS); cv.height = Math.round(h * RS); var g = cv.getContext('2d'); g.scale(RS, RS); g.translate(-x0, -y0); P.cover(g, sl, seg.theme);
                cs = { cv: cv, x: x0, y: y0, w: w, h: h };
            }
            covers[key] = cs;
        }
        return cs;
    }
    function rr2(c, x, y, w, h, r) { A.rr(c, x, y, w, h, r); }
    function heartIcon(c, x, y, r, on) {
        c.fillStyle = on ? '#e11d3a' : 'rgba(255,255,255,.18)'; c.strokeStyle = on ? '#4a0510' : 'rgba(255,255,255,.3)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x, y + r * 0.9); c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.9, y - r * 1.3, x, y - r * 0.5); c.bezierCurveTo(x + r * 0.9, y - r * 1.3, x + r * 1.5, y - r * 0.1, x, y + r * 0.9); c.closePath(); c.fill(); c.stroke();
        if (on) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(x - r * 0.45, y - r * 0.35, r * 0.25, r * 0.15, -0.6, 0, 6.2832); c.fill(); }
    }
    function drawHud(c) {
        c.fillStyle = 'rgba(8,10,14,.82)'; c.fillRect(0, HUD_Y, VW, VH - HUD_Y); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, HUD_Y, VW, 2);
        for (var i = 0; i < MAX_LIVES; i++) heartIcon(c, 28 + i * 34, HUD_Y + 30, 11, i < lives);
        for (var b = 0; b < MAG; b++) {
            var on = b < ammo, bx = 218 + b * 24;
            c.fillStyle = on ? '#e9c46a' : 'rgba(255,255,255,.15)'; rr2(c, bx, HUD_Y + 12, 12, 30, 3); c.fill(); c.fillStyle = on ? '#b5651d' : 'rgba(255,255,255,.1)'; c.fillRect(bx, HUD_Y + 30, 12, 12);
            if (on) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(bx + 2, HUD_Y + 14, 2, 14); }
        }
        c.fillStyle = '#fff'; c.font = 'bold 22px sans-serif'; c.textAlign = 'left'; c.fillText('Wynik ' + score, 380, HUD_Y + 26);
        c.fillStyle = mult() > 1 ? '#ffe14d' : '#9bb0c8'; c.font = 'bold 16px sans-serif'; c.fillText('seria ×' + mult() + (combo ? ' (' + combo + ')' : ''), 380, HUD_Y + 48);
        var rb = RELOAD_BTN, empty = ammo === 0 && reloadT === 0, pl = 0.5 + 0.5 * Math.sin(clock * 9);
        c.fillStyle = reloadT > 0 ? '#3a4658' : empty ? 'rgb(' + Math.round(200 + 40 * pl) + ',' + Math.round(110 + 30 * pl) + ',20)' : ammo < MAG ? '#2f6fb0' : '#2a3442';
        rr2(c, rb.x, rb.y, rb.w, rb.h, 10); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.stroke();
        if (reloadT > 0) { c.fillStyle = '#7fb8ff'; rr2(c, rb.x, rb.y, rb.w * (1 - reloadT / 0.9), rb.h, 10); c.fill(); }
        c.fillStyle = '#fff'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText(reloadT > 0 ? 'ŁADOWANIE…' : 'PRZEŁADUJ', rb.x + rb.w / 2, rb.y + 31);
    }
    function text(c, t, y, size, color) { c.font = 'bold ' + size + 'px sans-serif'; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(t, VW / 2, y); c.fillStyle = color; c.fillText(t, VW / 2, y); }

    function drawRing(c, cx, cy, r, p) {
        var a = 0.55 + 0.45 * Math.sin(clock * 22);
        c.strokeStyle = 'rgba(255,40,40,' + a + ')'; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, r, 0, 6.2832); c.stroke();
        c.lineWidth = 3; c.beginPath(); [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { c.moveTo(cx + d[0] * (r - 9), cy + d[1] * (r - 9)); c.lineTo(cx + d[0] * (r + 9), cy + d[1] * (r + 9)); }); c.stroke();
        c.fillStyle = 'rgba(255,40,40,' + (0.10 + 0.12 * p) + ')'; c.beginPath(); c.arc(cx, cy, r, 0, 6.2832); c.fill();
    }
    var GLOW_R = null, GLOW_B = null;
    function drawSlotsScene(c) {
        c.drawImage(bg, 0, 0, VW * bg.k, VH * bg.k, 0, 0, VW, VH);
        if (seg.escape === 'van') {
            var away = trans && trans.type === 'van' ? Math.min(1, trans.t / trans.dur) : 0, bounce = Math.sin(clock * 40) * 2.5 * vanBounce, openDoor = vanBounce > 0.05 || (trans && trans.t < 0.5);
            var sc = 1 - 0.55 * away, vx = 704 + 420 * away * away, vy = 372 - 40 * away;
            blit(c, sprite('van' + (openDoor ? 1 : 0), 200, 110, 100, 100, function (g) { P.vanSide(g, 0, 0, 1, openDoor); }), vx, vy + bounce, sc);
        } else if (seg.escape === 'plane') blit(c, sprite('plane', 700, 310, 0, -90, function (g) { P.plane(g, 0, 1); }, 1), 600 + vehDx, 0, 1);
        else {
            blit(c, sprite('ship', 720, 300, 0, -96, function (g) { P.ship(g, 0, 1); }, 1), 600 + vehDx, 0, 1);
            if (vehDx < 40) P.gangway(c, 590, 392, 690 - vehDx * 0.1, 318);
        }
        if (seg.theme === 'bankfront' && state !== 'trans') {                                              // flashing police lights
            var ph = Math.floor(clock * 3) % 2;
            if (!GLOW_R) { GLOW_R = sprite('glowR', 100, 100, 50, 50, function (g) { A.glow(g, 0, 0, 46, 'rgba(255,40,40,.75)'); }); GLOW_B = sprite('glowB', 100, 100, 50, 50, function (g) { A.glow(g, 0, 0, 46, 'rgba(40,90,255,.75)'); }); }
            [5, 6, 7].forEach(function (i) { var sl = SL[i]; blit(c, ph ? GLOW_B : GLOW_R, sl.x - 12 + (ph ? 24 : 0), sl.y + 2, 1); });
        }
        holes.forEach(function (h) { c.globalAlpha = Math.min(1, h.t); c.fillStyle = 'rgba(0,0,0,.75)'; c.beginPath(); c.arc(h.x, h.y, 3.2, 0, 6.2832); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.2; c.beginPath(); c.arc(h.x, h.y, 5, 0, 6.2832); c.stroke(); c.globalAlpha = 1; });
        slots.forEach(function (sl, i) {
            ents.forEach(function (e) {
                if (e.slot !== i || e.kind === 'r' || e.state === 'wait' || e.state === 'gone' || (e.pop <= 0 && e.state !== 'dead')) return;
                var g = geom(e); c.save(); c.beginPath(); c.rect(g.clip.x, g.clip.y, g.clip.w, g.clip.h); c.clip();
                if (e.kind === 'H') P.hostageGroup(c, g.x, g.yb, g.s, e.look); else A.figure(c, e.kind, g.x, g.yb, g.s, e.look);
                c.restore();
            });
            var cs = coverSprite(i); if (cs) c.drawImage(cs.cv, cs.x, cs.y, cs.w, cs.h);
        });
        ents.forEach(function (e) {                                                                          // runners are in front of everything
            if (e.kind !== 'r' || e.state === 'gone') return;
            var g = runnerGeom(e); c.save(); if (e.state === 'board') c.globalAlpha = Math.max(0, 1 - e.t / 0.2);
            if (e.look.dead > 0) { c.globalAlpha = Math.max(0, 1 - e.look.dead); c.translate(g.x, g.yb); c.rotate(e.look.dead * 1.2); c.translate(-g.x, -g.yb); }
            P.runnerBody(c, g.x, g.yb, g.s, e.look.phase, 1); A.figure(c, 'b', g.x + 2, g.yb - 2 + Math.abs(Math.sin(e.look.phase)) * -3, g.s, { aim: 0, flash: 0, hit: e.look.hit, dead: 0, variant: e.look.variant, t: e.look.t }); P.moneyBag(c, g.x - 24, g.yb - 10, 0.9);
            c.restore();
        });
        ents.forEach(function (e) {
            if (e.kind === 'r') { if (e.look.hit > 0.4) { var rg = runnerGeom(e); A.star(c, rg.x, rg.yb - 70, 22, 8, 'rgba(255,255,255,.85)'); } return; }
            if (!visible(e) && e.state !== 'dead') return;
            var g = geom(e);
            if (e.state === 'aim') drawRing(c, g.x, g.yb - 62 * g.s, (86 - 46 * Math.min(1, e.t / e.aimDur)) * g.s, Math.min(1, e.t / e.aimDur));
            if (e.kind === 'B' && e.state !== 'dead') { var bx = g.x - 40; c.fillStyle = 'rgba(0,0,0,.65)'; rr2(c, bx - 2, g.yb - 156, 84, 12, 4); c.fill(); c.fillStyle = '#e63946'; rr2(c, bx, g.yb - 154, 80 * Math.max(0, e.hp) / seg.bossHp, 8, 3); c.fill(); }
            if (e.look.hit > 0.4) A.star(c, g.x, g.yb - 70 * g.s, 22 * g.s, 8, 'rgba(255,255,255,.85)');
        });
    }
    function drawRoadScene(c) {
        var r = road; c.drawImage(bg, 0, 0, VW * bg.k, VH * bg.k, 0, 0, VW, VH);
        P.drawDashes(c, r.scroll);
        var items = [];
        r.scen.forEach(function (s) { items.push({ z: s.z, s: s, kind: 'scen' }); });
        r.rents.forEach(function (e) { items.push({ z: e.z + (e.zHover || 0), e: e, kind: 'ent' }); });
        items.sort(function (a, b) { return b.z - a.z; });
        items.forEach(function (it) {
            if (it.kind === 'scen') {
                if (it.z < 4.7) return;
                var s = it.s, p = rp(it.z, s.side * (s.type === 'building' ? 3.1 : s.type === 'tree' ? 2.55 : 1.85)), q = p.q * 1.7;
                if (s.type === 'building') { var hq = 200 + Math.round((s.hue - 200) / 27) * 27; c.save(); c.translate(p.x, p.y); c.scale(s.side * q, q); blit(c, sprite('bld' + hq, 232, 262, 6, 256, function (g) { P.building(g, 0, 0, 1, 1, hq); }), 0, 0, 1); c.restore(); }
                else if (s.type === 'tree') blit(c, sprite('tree', 130, 150, 65, 148, function (g) { P.tree(g, 0, 0, 1); }), p.x, p.y, q);
                else P.lamp(c, p.x, p.y, q, s.side);
                return;
            }
            var e = it.e, g = rgeom(e), sc = g.sc;
            if (g.q > 1.6 || e.state === 'gone' || e.state === 'boom') return;
            if (e.kind === 'civ' || e.kind === 'sedan') {
                var col = e.col; blit(c, sprite('sedan' + col[0], 240, 160, 120, 146, function (gg) { P.sedan(gg, 0, 0, 1, col, {}); }), g.x, g.y, sc);
                if (e.kind === 'sedan' && e.gun.pop > 0 && e.gun.state !== 'dead') P.sedanGun(c, g.x, g.y, sc, { pop: e.gun.pop, side: e.gun.side, fig: { aim: e.look.aim, flash: e.look.flash, variant: e.look.variant, t: e.look.t } });
            } else if (e.kind === 'bike') {
                blit(c, sprite('bike', 110, 120, 55, 104, function (gg) { P.bike(gg, 0, 0, 1, {}); }), g.x, g.y, sc);
                P.bikeRider(c, g.x, g.y, sc, { fig: { aim: e.look.aim, flash: e.look.flash, variant: e.look.variant, t: e.look.t } });
            } else if (e.kind === 'truck' || e.kind === 'fvan') {
                var step = Math.round((e.kind === 'truck' ? e.open : 0) * 4), ts = e.kind === 'fvan' ? sc * 0.8 : sc;
                blit(c, sprite('truck' + step, 300, 250, 150, 234, function (gg) { P.truck(gg, 0, 0, 1, { open: step / 4 }); }), g.x, g.y, ts);
                if (e.kind === 'truck') {
                    if (e.gun.pop > 0 && e.gun.state !== 'dead') P.truckGun(c, g.x, g.y, sc, { pop: e.gun.pop, side: e.gun.side, fig: { aim: e.look.aim, flash: e.look.flash, variant: 1, t: e.look.t } });
                    c.fillStyle = 'rgba(0,0,0,.65)'; rr2(c, g.x - 60, g.y - 240 * sc - 16, 120, 12, 4); c.fill(); c.fillStyle = '#e63946'; rr2(c, g.x - 58, g.y - 240 * sc - 14, 116 * Math.max(0, e.hp) / e.hp0, 8, 3); c.fill();
                }
            } else if (e.kind === 'barrel') {
                c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(g.x, g.y, 30 * sc, 7 * sc, 0, 0, 6.2832); c.fill();
                var face = sprite('barrel', 80, 80, 40, 40, function (gg) { P.barrelFace(gg, 0); });
                c.save(); c.translate(g.x, g.y - 34 * sc); c.rotate(e.rot); c.drawImage(face.cv, -40 * sc, -40 * sc, 80 * sc, 80 * sc); c.restore();
            } else if (e.kind === 'sign') P.signBoard(c, g.x, g.y - 120 * g.q * 1.25, sc, e.dest === 'airport' ? 'LOTNISKO' : 'PORT', e.dest === 'airport' ? 'plane' : 'anchor');
            if ((e.kind === 'sedan' || e.kind === 'bike' || e.kind === 'truck') && e.gun.state === 'aim') {
                var p2 = Math.min(1, e.gun.t / e.gun.aimDur), rx = g.x, cy = g.y - 110 * sc;
                if (e.kind !== 'bike') { var gq = gunPoints(e, g); rx = gq.bx; cy = gq.by; }
                drawRing(c, rx, cy, (70 - 34 * p2) * Math.max(0.75, sc), p2);
            }
            if (e.look.hit > 0.4) A.star(c, g.x, g.y - 70 * sc, 22 * sc, 8, 'rgba(255,255,255,.85)');
        });
        (r.fx || []).forEach(function (f) { P.explosion(c, f.x, f.y, f.s * 1.3, f.t); });
        sparks.forEach(function (s) { A.star(c, s.x, s.y, 10, 6, 'rgba(255,240,150,' + (s.t / 0.3) + ')'); });
    }
    function HOR() { return P.HOR; }
    function draw() {
        if (!view || !bg || !seg) return;
        var c = ctx;
        c.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, view.dpr * view.ox, view.dpr * view.oy);
        c.save(); c.beginPath(); c.rect(0, 0, VW, VH); c.clip();
        var sh = (damage + shake) * 6, zoom = 1, rc = recoil * 3;
        if (state === 'trans' && trans) { var pr = trans.t / trans.dur; zoom = 1 + (trans.type === 'van' ? 0.12 * pr : 0.08 * pr); }
        c.translate(VW / 2, VH / 2); c.scale(zoom, zoom); c.translate(-VW / 2 + (sh ? (Math.random() - 0.5) * sh : 0), -VH / 2 + rc + (sh ? (Math.random() - 0.5) * sh : 0));
        if (seg.kind === 'slots') drawSlotsScene(c); else drawRoadScene(c);
        popups.forEach(function (p) { c.globalAlpha = Math.min(1, p.t * 2); c.fillStyle = p.color; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 4; c.font = 'bold 24px sans-serif'; c.textAlign = 'center'; c.strokeText(p.text, p.x, p.y); c.fillText(p.text, p.x, p.y); c.globalAlpha = 1; });
        c.restore();
        c.save(); c.beginPath(); c.rect(0, 0, VW, VH); c.clip();
        if (damage > 0) { var g = c.createRadialGradient(VW / 2, VH / 2, 120, VW / 2, VH / 2, 480); g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, 'rgba(255,0,0,' + Math.min(0.75, damage * 0.9) + ')'); c.fillStyle = g; c.fillRect(0, 0, VW, VH); }
        if (state === 'trans' && trans) { var fa = trans.type === 'turn' ? Math.max(0, (trans.t / trans.dur - 0.55) / 0.45) : Math.max(0, (trans.t / trans.dur - 0.7) / 0.3); c.fillStyle = 'rgba(0,0,0,' + fa + ')'; c.fillRect(0, 0, VW, VH); }
        if (reticle) { var rt = reticle.t / 0.2, rad = 10 + (1 - rt) * 26; c.strokeStyle = 'rgba(255,255,255,' + (rt * 0.9) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(reticle.x, reticle.y, rad, 0, 6.2832); c.stroke(); }
        if (state === 'intro') { text(c, seg.name, 190, 50, '#ffe14d'); text(c, seg.kind === 'road' ? 'Strzelaj do bandytów i beczek, oszczędzaj cywili' : 'Strzelaj do bandytów. Nie trafiaj zakładników!', 240, 22, '#fff'); }
        else if (state === 'trans' && trans && trans.type === 'van') text(c, 'Uciekają vanem!', 200, 46, '#ff9f43');
        else if (state === 'trans' && trans) text(c, SEGS[trans.next].name, 200, 52, '#ffe14d');
        else if (banner) { var bs = banner.text === 'BOSS!' ? 66 : 42; c.globalAlpha = Math.min(1, banner.t * 2); text(c, banner.text, 190, bs, banner.text === 'PRZEŁADUJ!' ? '#ff9f43' : '#ffe14d'); c.globalAlpha = 1; }
        drawHud(c); c.restore();
    }
    function frame(t) { var dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; update(dt); draw(); requestAnimationFrame(frame); }

    // ---- input --------------------------------------------------------------------------------------------------------
    canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault(); initAudio(); if (!view) return;
        var r = canvas.getBoundingClientRect(), x = (e.clientX - r.left - view.ox) / view.s, y = (e.clientY - r.top - view.oy) / view.s;
        if (x < 0 || y < 0 || x > VW || y > VH) return; shoot(x, y);
    });
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); initAudio(); if (state === 'ready' || state === 'over' || state === 'won') newGame(); });
    window.addEventListener('keydown', function (e) { initAudio(); if (e.key === 'r' || e.key === 'R') reload(); });
    KioskBar.addButton(muteLabel(), toggleMute, function (b) { muteBtn = b; });
    KioskBar.addButton('Nowa gra', function () { initAudio(); newGame(); });
    window.addEventListener('resize', layout);
    window.addEventListener('load', updateTitle);

    // ---- test hooks ---------------------------------------------------------------------------------------------------
    function rtarget(e) {
        var g = rgeom(e), sc = g.sc, o = { id: e.id, kind: e.kind, state: e.state, hp: e.hp, z: e.z, bx: g.x, by: g.y - 60 * sc, hx: g.x, hy: g.y - 60 * sc };
        if ((e.kind === 'sedan' || e.kind === 'truck') && e.gun.pop >= 0.5 && e.gun.state !== 'dead' && e.gun.state !== 'wait') { var gq = gunPoints(e, g); o.hx = gq.hx; o.hy = gq.hy; o.gx = gq.bx; o.gy = gq.by; o.gun = true; }
        if (e.kind === 'sedan') o.by = g.y - 104 * sc;
        if (e.kind === 'bike') { o.hx = g.x; o.hy = g.y + (-70 - 92 * 0.6) * sc; o.by = g.y - 100 * sc; }
        if (e.kind === 'truck') o.by = g.y - 100 * sc;
        if (e.kind === 'barrel') { o.bx = g.x; o.by = g.y - 34 * sc; o.hx = o.bx; o.hy = o.by; }
        if (e.kind === 'sign') { o.bx = g.x; o.by = g.y - 175 * sc; o.hx = o.bx; o.hy = o.by; }
        return o;
    }
    window.POSCIG = {
        state: function () { return { state: state, seg: segId, lives: lives, ammo: ammo, reloading: reloadT > 0, score: score, best: best, combo: combo, escaped: escaped, saved: saved, choice: choice, shots: shotsAll, hits: hitsAll, vehDx: vehDx, scriptIdx: scriptIdx, scriptLen: script.length, phase: road ? road.phase : null, roadT: road ? road.t : 0 }; },
        update: update, tap: shoot, reload: reload, hold: function (v) { hold = v; }, setLives: function (n) { lives = n; },
        newGame: newGame, startSeg: startSeg, spawn: function (slot, kind, aim, hp) { return spawn(slot, kind, aim, hp).id; },
        rspawn: function (k, o) { return rspawn(k, o || {}).id; }, ents: function () { return ents; }, rents: function () { return road ? road.rents : []; }, road: function () { return road; },
        targets: function () {
            if (!seg) return [];
            if (seg.kind === 'road') return road.rents.filter(function (e) { return e.state !== 'gone' && e.state !== 'boom'; }).map(rtarget);
            return ents.filter(visible).map(function (e) { var g = e.kind === 'r' ? runnerGeom(e) : geom(e), hyo = e.kind === 'H' ? -92 * 0.98 * g.s - 6 * g.s : -92 * g.s, hxo = e.kind === 'H' ? 10 * g.s : 0; return { id: e.id, kind: e.kind, state: e.state, pop: e.pop, hp: e.hp, hx: g.x + hxo, hy: g.yb + hyo, bx: g.x + hxo, by: g.yb - 40 * g.s, hostx: e.kind === 'H' ? g.x - 22 * g.s : 0, hosty: e.kind === 'H' ? g.yb + 8 * g.s - 40 * g.s : 0 }; });
        },
        sounds: function () { return { muted: muted, log: soundLog.slice(), ctx: actx ? actx.state : null }; }, toggleMute: toggleMute, view: function () { return view; },
        draw: function () { draw(); }, profile: function (n) { var t0 = performance.now(), i; for (i = 0; i < n; i++) draw(); return (performance.now() - t0) / n; },
        choose: function (d) { if (road) chooseDest(d, false); },
        clearScript: function () { script = []; scriptIdx = 0; if (road) { road.sc = []; road.si = 0; } }
    };

    function prepare() {
        seg = SEGS.bank; segId = 'bank'; slots = SL; script = []; state = 'ready'; updateTitle();
        ov.innerHTML = '<div>Pościg<br><span style="font-size:24px;font-weight:normal">Bank, pościg i finał na lotnisku albo w porcie.<br>Dotknij bandytę, aby strzelić. Nie strzelaj do zakładników i cywili!<br>Przeładuj przyciskiem w rogu. Dotknij, aby zacząć</span></div>';
        ov.classList.add('show');
    }
    layout(); prepare(); buildBackdrop(true); requestAnimationFrame(frame);
})();
