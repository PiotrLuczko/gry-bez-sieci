// Posterunek: a rail shooter in the spirit of Virtua Cop. Touch = pull the trigger where you touch. Shoot the bandits before they
// shoot you (a red ring shows who is about to fire), do not hit civilians, reload with the button in the corner.
(function () {
    'use strict';
    var SC = window.PO_SCENES, ART = window.PO_ART, SLOTS = SC.SLOTS, STAGES = SC.STAGES, CAMS = SC.CAMS, VW = SC.VIEW_W, VH = SC.VIEW_H, WW = SC.WORLD_W;
    var params = new URLSearchParams(window.location.search);
    function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    var rng = params.get('seed') ? mulberry32(+params.get('seed')) : Math.random;
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), tableEl = document.getElementById('table'), ov = document.getElementById('ov');
    var MAG = 6, RELOAD_BTN = { x: 636, y: 396, w: 152, h: 48 }, HUD_Y = 388, MAX_LIVES = 5;

    // ---- sound: synthesised with Web Audio (no sample files); can be switched off and the choice is remembered --------
    var actx = null, master = null, noiseBuf = null, muted = false, soundLog = [], muteBtn = null, pulseT = 0, pulseN = 0;
    try { muted = localStorage.getItem('posterunek_muted') === '1'; } catch (e) { }
    function initAudio() {                                                    // must run from a touch: browsers block audio before that
        if (!actx) {
            var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            try {
                actx = new AC(); master = actx.createGain(); master.gain.value = 0.6; master.connect(actx.destination);
                noiseBuf = actx.createBuffer(1, Math.floor(actx.sampleRate * 0.9), actx.sampleRate);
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
    function noise(dur, vol, cutoff, delay) {
        if (!actx || !master || !noiseBuf) return;
        var t = actx.currentTime + (delay || 0), src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
        src.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t); f.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff / 8), t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(master); src.start(t); src.stop(t + dur + 0.02);
    }
    function sfx(name) {
        if (muted) return;
        soundLog.push(name); if (soundLog.length > 400) soundLog.shift();
        if (name === 'shoot') { noise(0.11, 0.35, 5000); tone(900, 140, 0.11, 'square', 0.12); }
        else if (name === 'dry') tone(260, 140, 0.04, 'square', 0.1);
        else if (name === 'reload') { tone(700, 420, 0.05, 'square', 0.1); tone(500, 800, 0.06, 'square', 0.1, 0.5); tone(1000, 600, 0.05, 'square', 0.1, 0.85); }
        else if (name === 'kill') { tone(320, 80, 0.16, 'square', 0.1); noise(0.12, 0.16, 2500); }
        else if (name === 'head') { tone(320, 80, 0.16, 'square', 0.1); noise(0.12, 0.16, 2500); tone(1800, 2600, 0.2, 'sine', 0.1, 0.05); }
        else if (name === 'hit') tone(240, 150, 0.08, 'square', 0.1);
        else if (name === 'aim') tone(1300, 1300, 0.05, 'sine', 0.05);
        else if (name === 'efire') { noise(0.2, 0.3, 3000); tone(300, 90, 0.18, 'sawtooth', 0.1); }
        else if (name === 'hurt') { tone(200, 45, 0.45, 'sawtooth', 0.16); noise(0.35, 0.3, 1500); }
        else if (name === 'civ') { tone(440, 200, 0.4, 'triangle', 0.16); tone(330, 150, 0.4, 'triangle', 0.12, 0.2); }
        else if (name === 'heart') [523, 659, 784, 1046].forEach(function (f, k) { tone(f, f, 0.12, 'square', 0.08, k * 0.09); });
        else if (name === 'move') noise(0.9, 0.12, 900);
        else if (name === 'boss') { tone(110, 100, 0.6, 'sawtooth', 0.14); tone(82, 76, 0.8, 'sawtooth', 0.12, 0.3); }
        else if (name === 'clear') [392, 523, 659, 784, 1046].forEach(function (f, k) { tone(f, f, 0.16, 'square', 0.09, k * 0.13); });
        else if (name === 'over') [330, 262, 196, 131].forEach(function (f, k) { tone(f, f * 0.98, 0.32, 'triangle', 0.16, k * 0.3); });
    }
    function pulse(dt) {                                                      // quiet tension beat during a wave
        pulseT += dt; if (pulseT < 0.5) return; pulseT = 0; pulseN++;
        if (!muted) tone(pulseN % 2 ? 110 : 98, pulseN % 2 ? 105 : 94, 0.22, 'triangle', 0.05);
    }
    function muteLabel() { return muted ? 'Dźwięk wył.' : 'Dźwięk wł.'; }
    function toggleMute() {
        muted = !muted; try { localStorage.setItem('posterunek_muted', muted ? '1' : '0'); } catch (e) { }
        if (muteBtn) muteBtn.textContent = muteLabel();
        if (!muted) { initAudio(); sfx('dry'); }
    }

    // ---- game state ---------------------------------------------------------------------------------------------------
    var state = 'ready', stageIdx = 0, stage = STAGES[0], waves = [], waveIdx = -1, spawnIdx = 0, wt = 0, introT = 0, cam = { x: 0, from: 0, to: 0, t: 1 };
    var ents = [], nid = 1, lives = 3, ammo = MAG, reloadT = 0, score = 0, best = loadBest(), combo = 0, shots = 0, hits = 0, lastFire = -9, clock = 0;
    var hold = false, holes = [], popups = [], reticle = null, damage = 0, recoil = 0, banner = null, view = null, bg = null, bgKey = '', last = 0, stageShots = 0, stageHits = 0;

    function loadBest() { try { return +localStorage.getItem('posterunek_best') || 0; } catch (e) { return 0; } }
    function saveBest() { try { localStorage.setItem('posterunek_best', String(best)); } catch (e) { } }
    function mult() { return Math.min(5, 1 + Math.floor(combo / 3)); }
    function updateTitle() { var t = document.querySelector('#kbar .ktitle'); if (t) t.textContent = 'Poziom ' + (stageIdx + 1) + ': ' + stage.name + ' · wynik: ' + score; }

    var KIND = { b: { hp: 1, mul: 1, rise: 0.28, pts: 100 }, s: { hp: 2, mul: 1.06, rise: 0.3, pts: 150 }, c: { hp: 1, mul: 1, rise: 0.35, pts: 0 }, B: { hp: 8, mul: 1.15, rise: 0.3, pts: 500 }, h: { hp: 1, mul: 1, rise: 0.3, pts: 0 } };
    var SLOT_SCALE = { window: 0.82, door: 1.0, crate: 1.12 };

    // ---- level construction -------------------------------------------------------------------------------------------
    function visibleSlots(camX, bossOnly) {
        var out = [];
        SLOTS.forEach(function (sl, i) { if (sl.x - sl.w / 2 > camX + 20 && sl.x + sl.w / 2 < camX + VW - 20 && (!bossOnly || sl.type !== 'window')) out.push(i); });
        return out;
    }
    function pick(list, avoid) { var c = list.filter(function (x) { return avoid.indexOf(x) < 0; }); if (!c.length) c = list; return c[Math.floor(rng() * c.length)]; }

    function buildWaves(si) {
        var st = STAGES[si], out = [];
        for (var w = 0; w < 4; w++) {
            var boss = w === 3, camIdx = boss ? 1 : w, vis = visibleSlots(CAMS[camIdx], false), spawns = [], t = 0.9, recent = [], list = [], i;
            if (!boss) {
                for (i = 0; i < st.counts[w]; i++) list.push(w >= 1 && rng() < st.shot ? 's' : 'b');
                for (i = 0; i < st.civ[w]; i++) list.splice(1 + Math.floor(rng() * (list.length - 1)), 0, 'c');
                if (w === 2) list.splice(Math.floor(list.length / 2), 0, 'h');
                list.forEach(function (k, n) {
                    var slot = pick(vis, recent); recent.push(slot); if (recent.length > 3) recent.shift();
                    spawns.push({ t: t, slot: slot, kind: k, aim: st.aim * (0.9 + rng() * 0.2) });
                    t += (k === 'c' || k === 'h') ? 0.7 : st.gap * (0.75 + rng() * 0.5);
                    if (n % 3 === 2) t -= st.gap * 0.55;                       // every third enemy comes almost together with the next one
                });
            } else {
                spawns.push({ t: 0.8, slot: pick(visibleSlots(CAMS[1], true), []), kind: 'B', aim: st.bossAim, hp: st.bossHp });
                [3.2, 6.5, 10, 13.5, 17].forEach(function (tt, n) { spawns.push({ t: tt, slot: pick(vis, []), kind: n % 2 ? 's' : 'b', aim: st.aim }); });
                spawns.push({ t: 5, slot: pick(vis, []), kind: 'c', aim: 0 });
            }
            spawns.sort(function (a, b) { return a.t - b.t; });
            out.push({ cam: camIdx, spawns: spawns, boss: boss });
        }
        return out;
    }

    function newGame() {
        score = 0; lives = 3; combo = 0; shots = 0; hits = 0; ov.classList.remove('show'); startStage(0);
    }
    function startStage(i) {
        stageIdx = i; stage = STAGES[i]; waves = buildWaves(i); waveIdx = -1; spawnIdx = 0; ents = []; holes = []; popups = []; banner = null;
        cam.x = CAMS[0]; cam.t = 1; ammo = MAG; reloadT = 0; stageShots = 0; stageHits = 0; combo = 0;
        buildBackdrop(); state = 'intro'; introT = 2.0; updateTitle();
    }
    function nextWave() {
        waveIdx++;
        if (waveIdx >= waves.length) { stageClear(); return; }
        var target = CAMS[waves[waveIdx].cam];
        if (Math.abs(cam.x - target) < 1) beginWave(); else { state = 'moving'; cam.from = cam.x; cam.to = target; cam.t = 0; sfx('move'); }
    }
    function beginWave() {
        state = 'wave'; wt = 0; spawnIdx = 0; ammo = MAG; reloadT = 0;
        if (waves[waveIdx].boss) { banner = { text: 'BOSS!', t: 1.8 }; sfx('boss'); } else banner = { text: 'Fala ' + (waveIdx + 1), t: 1.1 };
    }
    function stageClear() {
        state = 'clear'; var acc = stageShots ? stageHits / stageShots : 0, bonus = Math.round(acc * 1000); score += bonus; if (score > best) { best = score; saveBest(); }
        sfx('clear'); updateTitle();
        var last = stageIdx >= STAGES.length - 1;
        ov.innerHTML = '<div>' + (last ? 'Wszyscy aresztowani!<br>Gratulacje!' : 'Poziom ' + (stageIdx + 1) + ' ukończony!') + '<br><span style="font-size:24px;font-weight:normal">Celność: ' + Math.round(acc * 100) + '% · bonus: +' + bonus +
            '<br>Wynik: ' + score + ' (rekord: ' + best + ')<br>Dotknij, aby ' + (last ? 'zagrać ponownie' : 'jechać dalej') + '</span></div>';
        ov.classList.add('show');
    }
    function gameOver() {
        state = 'over'; sfx('over'); if (score > best) { best = score; saveBest(); }
        ov.innerHTML = '<div>Koniec gry<br><span style="font-size:24px;font-weight:normal">Wynik: ' + score + ' (rekord: ' + best + ')<br>Dotknij, aby zagrać ponownie</span></div>';
        ov.classList.add('show');
    }

    // ---- enemies ------------------------------------------------------------------------------------------------------
    function slotBusy(i) { return ents.some(function (e) { return e.slot === i && e.state !== 'gone'; }); }
    function spawn(slot, kind, aim, hp) {
        var k = KIND[kind];
        var e = { id: nid++, slot: slot, kind: kind, state: 'in', t: 0, pop: 0, hp: hp || k.hp, aimDur: aim || 1, look: { aim: 0, flash: 0, hit: 0, dead: 0, variant: Math.floor(rng() * 2), t: 0 }, stay: kind === 'h' ? 2.4 : 1.9 };
        ents.push(e); return e;
    }
    function geom(e) {                                                        // where the person stands, how it is clipped
        var sl = SLOTS[e.slot], s = SLOT_SCALE[sl.type] * KIND[e.kind].mul, base, clip = null, coverTop = null;
        if (sl.type === 'window') { base = sl.y + sl.h + 4; clip = { x: sl.x - sl.w / 2, y: sl.y, w: sl.w, h: sl.h }; }
        else if (sl.type === 'door') { base = sl.y + sl.h - 42; clip = { x: sl.x - sl.w / 2, y: sl.y, w: sl.w, h: sl.h - 62 }; }
        else { base = sl.y + 22; coverTop = sl.y; clip = { x: sl.x - 220, y: -200, w: 440, h: sl.y + 200 }; }
        return { x: sl.x, yb: base + (1 - e.pop) * 150 * s, s: s, clip: clip, coverTop: coverTop };
    }
    function visible(e) { return (e.state === 'in' || e.state === 'aim' || e.state === 'fire' || e.state === 'out' || e.state === 'stay') && e.pop >= 0.3; }

    function playerHit(kindSound) {
        lives--; combo = 0; damage = 0.7; sfx(kindSound || 'hurt'); updateTitle();
        if (lives <= 0) gameOver();
    }
    function fire(e) {
        e.state = 'fire'; e.t = 0; lastFire = clock; e.look.aim = 0; sfx('efire');
        if (state === 'wave') playerHit('hurt');
    }
    function updateEnts(dt) {
        ents.forEach(function (e) {
            var k = KIND[e.kind]; e.look.t += dt;
            if (e.look.hit > 0) e.look.hit = Math.max(0, e.look.hit - dt * 3);
            if (e.state === 'in') {
                e.pop += dt / k.rise;
                if (e.pop >= 1) { e.pop = 1; e.t = 0; if (e.kind === 'c' || e.kind === 'h') e.state = 'stay'; else { e.state = 'aim'; sfx('aim'); } }
            } else if (e.state === 'aim') {
                e.t += dt; e.look.aim = Math.max(0.001, e.t / e.aimDur);
                if (e.t >= e.aimDur) { if (clock - lastFire < 0.5) e.aimDur += 0.4; else fire(e); }     // never two shots almost at once
            } else if (e.state === 'fire') {
                e.t += dt; e.look.flash = Math.max(0, 1 - e.t / 0.2); if (e.t >= 0.2) { e.state = 'out'; e.look.flash = 0; }
            } else if (e.state === 'stay') {
                e.t += dt; if (e.t >= e.stay) e.state = 'out';
            } else if (e.state === 'out') {
                e.pop -= dt / 0.25;
                if (e.pop <= 0) { e.pop = 0; if (e.kind === 'B') { e.state = 'wait'; e.t = 0; } else e.state = 'gone'; }
            } else if (e.state === 'wait') {                                  // the boss hides, then comes out at another place
                e.t += dt;
                if (e.t >= 0.6) {
                    var free = visibleSlots(cam.x, true).filter(function (i) { return !slotBusy(i) || i === e.slot; });
                    if (free.length) e.slot = pick(free, [e.slot]);
                    e.state = 'in'; e.t = 0;
                }
            } else if (e.state === 'dead') {
                e.look.dead += dt / 0.55; if (e.look.dead >= 1) e.state = 'gone';
            }
        });
        ents = ents.filter(function (e) { return e.state !== 'gone'; });
    }

    // ---- shooting -----------------------------------------------------------------------------------------------------
    function hitTest(wx, wy) {
        for (var i = ents.length - 1; i >= 0; i--) {
            var e = ents[i]; if (!visible(e)) continue;
            var g = geom(e), u = g.s;
            if (g.coverTop !== null && wy >= g.coverTop) continue;
            if (wx < g.clip.x || wx > g.clip.x + g.clip.w || wy < g.clip.y || wy > g.clip.y + g.clip.h) continue;
            if (e.kind === 'h') { var dxh = wx - g.x, dyh = wy - (g.yb - 46 * u); if (dxh * dxh + dyh * dyh < 34 * u * 34 * u) return { e: e, head: false }; continue; }
            var dx = wx - g.x, dy = wy - (g.yb - 92 * u);
            if (dx * dx + dy * dy < 22 * u * 22 * u || (Math.abs(wx - g.x) < 27 * u && wy > g.yb - 130 * u && wy < g.yb - 108 * u)) return { e: e, head: true };    // head or hat
            if (Math.abs(wx - g.x) < 36 * u && wy > g.yb - 80 * u && wy < g.yb + 4) return { e: e, head: false };
            if ((e.kind === 'c') && Math.abs(wx - g.x) < 44 * u && wy > g.yb - 118 * u && wy < g.yb - 60 * u) return { e: e, head: false };            // raised arms
        }
        return null;
    }
    function popup(x, y, text, color) { popups.push({ x: x, y: y, text: text, color: color, t: 0.9 }); }
    function reload() {
        if (state !== 'wave' || reloadT > 0 || ammo >= MAG) return;
        reloadT = 0.9; sfx('reload');
    }
    function shoot(lx, ly) {
        if (state !== 'wave') return;
        if (lx >= RELOAD_BTN.x && lx <= RELOAD_BTN.x + RELOAD_BTN.w && ly >= RELOAD_BTN.y && ly <= RELOAD_BTN.y + RELOAD_BTN.h) { reload(); return; }
        if (ly >= HUD_Y) return;
        if (reloadT > 0) { sfx('dry'); return; }
        if (ammo <= 0) { sfx('dry'); banner = { text: 'PRZEŁADUJ!', t: 0.8 }; return; }
        ammo--; shots++; stageShots++; recoil = 1; reticle = { x: lx, y: ly, t: 0.2 }; sfx('shoot');
        var wx = lx + cam.x, r = hitTest(wx, ly);
        if (!r) { holes.push({ x: wx, y: ly, t: 3 }); return; }
        var e = r.e, g = geom(e);
        if (e.kind === 'c') { e.state = 'dead'; e.look.dead = 0.001; popup(g.x, g.yb - 130 * g.s, 'Cywil!', '#ff5a5a'); playerHit('civ'); return; }
        if (e.kind === 'h') { e.state = 'dead'; e.look.dead = 0.001; lives = Math.min(MAX_LIVES, lives + 1); sfx('heart'); popup(g.x, g.yb - 100 * g.s, '+1 życie', '#ff8fa0'); updateTitle(); return; }
        e.hp -= r.head ? 2 : 1; e.look.hit = 1; hits++; stageHits++;
        if (e.hp <= 0) {
            var pts = (KIND[e.kind].pts + (r.head ? 100 : 0)) * mult(); combo++; score += pts; if (score > best) { best = score; saveBest(); }
            e.state = 'dead'; e.look.dead = 0.001; e.look.flash = 0; sfx(r.head ? 'head' : 'kill');
            popup(g.x, g.yb - 140 * g.s, '+' + pts + (r.head ? ' w głowę!' : ''), r.head ? '#ffe14d' : '#ffffff'); updateTitle();
        } else sfx('hit');
    }

    // ---- main update --------------------------------------------------------------------------------------------------
    function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function update(dt) {
        clock += dt; recoil = Math.max(0, recoil - dt * 8); damage = Math.max(0, damage - dt * 1.2);
        if (reticle) { reticle.t -= dt; if (reticle.t <= 0) reticle = null; }
        if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
        holes.forEach(function (h) { h.t -= dt; }); holes = holes.filter(function (h) { return h.t > 0; });
        popups.forEach(function (p) { p.t -= dt; p.y -= 30 * dt; }); popups = popups.filter(function (p) { return p.t > 0; });
        if (state === 'intro') { introT -= dt; if (introT <= 0) nextWave(); }
        else if (state === 'moving') {
            cam.t += dt / 1.3; var p = Math.min(1, cam.t); cam.x = cam.from + (cam.to - cam.from) * ease(p);
            if (p >= 1) { cam.x = cam.to; beginWave(); }
        } else if (state === 'wave') {
            wt += dt; pulse(dt);
            if (reloadT > 0) { reloadT -= dt; if (reloadT <= 0) { reloadT = 0; ammo = MAG; } }
            var w = waves[waveIdx];
            while (spawnIdx < w.spawns.length && w.spawns[spawnIdx].t <= wt) {
                var sp = w.spawns[spawnIdx], slot = sp.slot;
                if (slotBusy(slot)) {                                          // take another free place that is in view
                    var free = visibleSlots(cam.x, sp.kind === 'B').filter(function (i) { return !slotBusy(i); });
                    if (!free.length) break; slot = free[Math.floor(rng() * free.length)];
                }
                spawn(slot, sp.kind, sp.aim, sp.hp); spawnIdx++;
            }
            updateEnts(dt);
            if (state === 'wave' && !hold && spawnIdx >= w.spawns.length && !ents.some(function (e) { return e.kind !== 'h' && e.state !== 'dead'; })) {
                ents.forEach(function (e) { if (e.state !== 'dead') e.state = 'out'; });
                nextWave();
            }
        } else updateEnts(dt);
    }

    // ---- drawing ------------------------------------------------------------------------------------------------------
    function layout() {
        var dpr = Math.min(1, window.devicePixelRatio || 1), W = tableEl.clientWidth, H = tableEl.clientHeight;     // 1 canvas pixel per CSS pixel: much faster on the old tablet
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        var s = Math.min(W / VW, H / VH);
        view = { dpr: dpr, W: W, H: H, s: s, ox: (W - VW * s) / 2, oy: (H - VH * s) / 2 };
        RS = Math.max(1, Math.round(s * dpr * 1.3 * 10) / 10); ART.setSpriteScale(RS); covers = {};
        buildBackdrop(true);
    }
    var RS = 1.5, covers = {};
    function coverSprite(i) {                                                  // the foreground of a hiding place, drawn once into a bitmap
        var sl = SLOTS[i], key = stage.theme + i, cs = covers[key];
        if (!cs) {
            var x0, y0, w, h;
            if (sl.type === 'window') { x0 = sl.x - sl.w / 2 - 16; y0 = sl.y - 14; w = sl.w + 32; h = sl.h + 40; }
            else if (sl.type === 'door') { x0 = sl.x - sl.w / 2 - 16; y0 = sl.y + sl.h - 70; w = sl.w + 32; h = 78; }
            else { x0 = sl.x - sl.w / 2 - 10; y0 = sl.y - 16; w = sl.w + 20; h = sl.h + 26; }
            var cv = document.createElement('canvas'); cv.width = Math.round(w * RS); cv.height = Math.round(h * RS); var g = cv.getContext('2d'); g.scale(RS, RS); g.translate(-x0, -y0); ART.cover(g, sl, stage.theme);
            cs = covers[key] = { cv: cv, x: x0, y: y0, w: w, h: h };
        }
        return cs;
    }
    function buildBackdrop(force) {
        if (!view) return;
        var k = view.s * view.dpr, key = stage.theme + '|' + k.toFixed(3);
        if (!force && key === bgKey) return;
        bgKey = key; bg = document.createElement('canvas'); bg.width = Math.round(WW * k); bg.height = Math.round(VH * k);
        var c = bg.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); ART.backdrop(c, stage.theme, WW, VH, SLOTS);
        bg.k = k;
    }
    function heartIcon(c, x, y, r, on) {
        c.fillStyle = on ? '#e11d3a' : 'rgba(255,255,255,.18)'; c.strokeStyle = on ? '#4a0510' : 'rgba(255,255,255,.3)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x, y + r * 0.9); c.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.9, y - r * 1.3, x, y - r * 0.5); c.bezierCurveTo(x + r * 0.9, y - r * 1.3, x + r * 1.5, y - r * 0.1, x, y + r * 0.9); c.closePath(); c.fill(); c.stroke();
        if (on) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(x - r * 0.45, y - r * 0.35, r * 0.25, r * 0.15, -0.6, 0, 6.2832); c.fill(); }
    }
    function drawHud(c) {
        c.fillStyle = 'rgba(8,10,14,.82)'; c.fillRect(0, HUD_Y, VW, VH - HUD_Y); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, HUD_Y, VW, 2);
        for (var i = 0; i < MAX_LIVES; i++) heartIcon(c, 28 + i * 34, HUD_Y + 30, 11, i < lives);
        for (var b = 0; b < MAG; b++) {                                        // bullets
            var on = b < ammo, bx = 218 + b * 24;
            c.fillStyle = on ? '#e9c46a' : 'rgba(255,255,255,.15)'; rr2(c, bx, HUD_Y + 12, 12, 30, 3); c.fill();
            c.fillStyle = on ? '#b5651d' : 'rgba(255,255,255,.1)'; c.fillRect(bx, HUD_Y + 30, 12, 12);
            if (on) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(bx + 2, HUD_Y + 14, 2, 14); }
        }
        c.fillStyle = '#fff'; c.font = 'bold 22px sans-serif'; c.textAlign = 'left'; c.fillText('Wynik ' + score, 380, HUD_Y + 26);
        c.fillStyle = mult() > 1 ? '#ffe14d' : '#9bb0c8'; c.font = 'bold 16px sans-serif'; c.fillText('seria ×' + mult() + (combo ? ' (' + combo + ')' : ''), 380, HUD_Y + 48);
        // reload button
        var rb = RELOAD_BTN, empty = ammo === 0 && reloadT === 0, pulse2 = 0.5 + 0.5 * Math.sin(clock * 9);
        c.fillStyle = reloadT > 0 ? '#3a4658' : empty ? 'rgb(' + Math.round(200 + 40 * pulse2) + ',' + Math.round(110 + 30 * pulse2) + ',20)' : ammo < MAG ? '#2f6fb0' : '#2a3442';
        rr2(c, rb.x, rb.y, rb.w, rb.h, 10); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.stroke();
        if (reloadT > 0) { c.fillStyle = '#7fb8ff'; rr2(c, rb.x, rb.y, rb.w * (1 - reloadT / 0.9), rb.h, 10); c.fill(); }
        c.fillStyle = '#fff'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText(reloadT > 0 ? 'ŁADOWANIE…' : 'PRZEŁADUJ', rb.x + rb.w / 2, rb.y + 31);
    }
    function rr2(c, x, y, w, h, r) { ART.rr(c, x, y, w, h, r); }

    function draw() {
        if (!view || !bg) return;
        var c = ctx; c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); c.fillStyle = '#05070b'; c.fillRect(0, 0, view.W, view.H);
        c.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, view.dpr * view.ox, view.dpr * view.oy);
        c.save(); c.beginPath(); c.rect(0, 0, VW, VH); c.clip();
        var shake = damage * 6, zoom = state === 'moving' ? 1 + 0.035 * Math.sin(Math.min(1, cam.t) * Math.PI) : 1, rc = recoil * 3;
        c.translate(VW / 2, VH / 2); c.scale(zoom, zoom); c.translate(-VW / 2 + (shake ? (Math.random() - 0.5) * shake : 0), -VH / 2 + rc + (shake ? (Math.random() - 0.5) * shake : 0));
        c.drawImage(bg, cam.x * bg.k, 0, VW * bg.k, VH * bg.k, 0, 0, VW, VH);
        c.translate(-cam.x, 0);
        holes.forEach(function (h) { c.globalAlpha = Math.min(1, h.t); c.fillStyle = 'rgba(0,0,0,.75)'; c.beginPath(); c.arc(h.x, h.y, 3.2, 0, 6.2832); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.2; c.beginPath(); c.arc(h.x, h.y, 5, 0, 6.2832); c.stroke(); c.globalAlpha = 1; });
        SLOTS.forEach(function (sl, i) {
            ents.forEach(function (e) {
                if (e.slot !== i || e.state === 'wait' || e.state === 'gone' || (e.pop <= 0 && e.state !== 'dead')) return;
                var g = geom(e); c.save();
                if (g.clip) { c.beginPath(); c.rect(g.clip.x, g.clip.y, g.clip.w, g.clip.h); c.clip(); }
                ART.figure(c, e.kind, g.x, g.yb, g.s, e.look); c.restore();
            });
            var cs = coverSprite(i); c.drawImage(cs.cv, cs.x, cs.y, cs.w, cs.h);
        });
        ents.forEach(function (e) {                                            // telegraph rings, boss health, hit sparks
            if (!visible(e) && e.state !== 'dead') return;
            var g = geom(e);
            if (e.state === 'aim') {
                var p = Math.min(1, e.t / e.aimDur), r = (86 - 46 * p) * g.s, cx = g.x, cy = g.yb - 62 * g.s, a = 0.55 + 0.45 * Math.sin(clock * 22);
                c.strokeStyle = 'rgba(255,40,40,' + a + ')'; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, r, 0, 6.2832); c.stroke();
                c.lineWidth = 3; c.beginPath(); [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { c.moveTo(cx + d[0] * (r - 9), cy + d[1] * (r - 9)); c.lineTo(cx + d[0] * (r + 9), cy + d[1] * (r + 9)); }); c.stroke();
                c.fillStyle = 'rgba(255,40,40,' + (0.10 + 0.12 * p) + ')'; c.beginPath(); c.arc(cx, cy, r, 0, 6.2832); c.fill();
            }
            if (e.kind === 'B' && e.state !== 'dead') {
                var bx = g.x - 46, by = g.yb - 168 * g.s * 0.86 - 6; c.fillStyle = 'rgba(0,0,0,.65)'; rr2(c, bx - 2, by - 2, 96, 12, 4); c.fill();
                c.fillStyle = '#e63946'; rr2(c, bx, by, 92 * Math.max(0, e.hp) / STAGES[stageIdx].bossHp, 8, 3); c.fill();
            }
            if (e.look.hit > 0.4) { ART.star(c, g.x, g.yb - 70 * g.s, 22 * g.s, 8, 'rgba(255,255,255,.85)'); }
        });
        popups.forEach(function (p) { c.globalAlpha = Math.min(1, p.t * 2); c.fillStyle = p.color; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 4; c.font = 'bold 24px sans-serif'; c.textAlign = 'center'; c.strokeText(p.text, p.x, p.y); c.fillText(p.text, p.x, p.y); c.globalAlpha = 1; });
        c.restore();
        // screen space
        c.save(); c.beginPath(); c.rect(0, 0, VW, VH); c.clip();
        if (damage > 0) { c.fillStyle = ART_vignette(c, damage); c.fillRect(0, 0, VW, VH); }
        if (reticle) { var rt = reticle.t / 0.2, rad = 10 + (1 - rt) * 26; c.strokeStyle = 'rgba(255,255,255,' + (rt * 0.9) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(reticle.x, reticle.y, rad, 0, 6.2832); c.stroke(); c.beginPath(); c.moveTo(reticle.x - rad - 8, reticle.y); c.lineTo(reticle.x - rad + 6, reticle.y); c.moveTo(reticle.x + rad - 6, reticle.y); c.lineTo(reticle.x + rad + 8, reticle.y); c.moveTo(reticle.x, reticle.y - rad - 8); c.lineTo(reticle.x, reticle.y - rad + 6); c.moveTo(reticle.x, reticle.y + rad - 6); c.lineTo(reticle.x, reticle.y + rad + 8); c.stroke(); }
        if (state === 'intro') { text(c, 'Poziom ' + (stageIdx + 1), 190, 44, '#ffe14d'); text(c, stage.name, 245, 60, '#fff'); text(c, 'Strzelaj pierwszy. Nie strzelaj do cywilów!', 300, 22, '#dfe6ee'); }
        else if (banner) { var bs = banner.text === 'BOSS!' ? 66 : 44; c.globalAlpha = Math.min(1, banner.t * 2); text(c, banner.text, 190, bs, banner.text === 'PRZEŁADUJ!' ? '#ff9f43' : '#ffe14d'); c.globalAlpha = 1; }
        drawHud(c); c.restore();
    }
    function ART_vignette(c, a) { var g = c.createRadialGradient(VW / 2, VH / 2, 120, VW / 2, VH / 2, 480); g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, 'rgba(255,0,0,' + Math.min(0.75, a * 0.9) + ')'); return g; }
    function text(c, t, y, size, color) { c.font = 'bold ' + size + 'px sans-serif'; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(t, VW / 2, y); c.fillStyle = color; c.fillText(t, VW / 2, y); }

    function frame(t) {
        var dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
        update(dt); draw(); requestAnimationFrame(frame);
    }

    // ---- input --------------------------------------------------------------------------------------------------------
    function toLogical(e) { var r = canvas.getBoundingClientRect(); return [(e.clientX - r.left - view.ox) / view.s, (e.clientY - r.top - view.oy) / view.s]; }
    canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault(); initAudio(); if (!view) return;
        var p = toLogical(e); if (p[0] < 0 || p[1] < 0 || p[0] > VW || p[1] > VH) return;
        shoot(p[0], p[1]);
    });
    ov.addEventListener('pointerdown', function (e) {
        e.preventDefault(); initAudio();
        if (state === 'ready' || state === 'over') newGame();
        else if (state === 'clear') { ov.classList.remove('show'); if (stageIdx >= STAGES.length - 1) newGame(); else startStage(stageIdx + 1); }
    });
    window.addEventListener('keydown', function (e) { initAudio(); if (e.key === 'r' || e.key === 'R') reload(); });

    KioskBar.addButton(muteLabel(), toggleMute, function (b) { muteBtn = b; });
    KioskBar.addButton('Nowa gra', function () { initAudio(); newGame(); });
    window.addEventListener('resize', layout);
    window.addEventListener('load', updateTitle);

    window.POSTERUNEK = {
        state: function () { return { state: state, stage: stageIdx, wave: waveIdx, lives: lives, ammo: ammo, reloading: reloadT > 0, score: score, best: best, combo: combo, shots: stageShots, hits: stageHits, cam: cam.x, spawnIdx: spawnIdx, spawns: waves[waveIdx] ? waves[waveIdx].spawns.length : 0 }; },
        update: update, tap: shoot, reload: reload, spawn: function (slot, kind, aim) { return spawn(slot, kind, aim).id; },
        targets: function () {
            return ents.filter(visible).map(function (e) {
                var g = geom(e); return { id: e.id, kind: e.kind, state: e.state, pop: e.pop, hp: e.hp, slot: e.slot, hx: g.x - cam.x, hy: g.yb - 92 * g.s, bx: g.x - cam.x, by: g.yb - 40 * g.s };
            });
        },
        ents: function () { return ents; }, waves: function () { return waves; }, startStage: startStage, newGame: newGame, cam: cam,
        sounds: function () { return { muted: muted, log: soundLog.slice(), ctx: actx ? actx.state : null }; }, toggleMute: toggleMute,
        setLives: function (n) { lives = n; }, hold: function (v) { hold = v; }, view: function () { return view; }
    };

    function prepare() {
        stage = STAGES[0]; stageIdx = 0; lives = 3; score = 0; ents = []; waves = buildWaves(0); cam.x = CAMS[0]; state = 'ready'; updateTitle();
        ov.innerHTML = '<div>Posterunek<br><span style="font-size:24px;font-weight:normal">Dotknij bandytę, aby strzelić: strzel pierwszy, zanim wystrzeli czerwony pierścień.<br>Nie strzelaj do cywili! Przeładuj przyciskiem w rogu.<br>Dotknij, aby zacząć</span></div>';
        ov.classList.add('show');
    }
    layout(); prepare(); buildBackdrop(true); requestAnimationFrame(frame);
})();
