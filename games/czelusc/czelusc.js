// Czeluść: a small Quake-style first-person shooter in WebGL. Left thumb: virtual stick to walk and strafe;
// right thumb: drag to turn, hold OGIEŃ to shoot (a quick tap on the right half also fires). Three levels:
// fight through the monsters and walk into the purple portal. Aim assist helps on a touch screen.
(function () {
    'use strict';
    var params = new URLSearchParams(window.location.search);
    function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    var rng = params.get('seed') ? mulberry32(+params.get('seed')) : Math.random;
    var ART = window.CZ_ART, LEVELS = window.CZ_LEVELS, S = ART.S;

    var area = document.getElementById('area'), cv = document.getElementById('gl'), hud = document.getElementById('hud'), hg = hud.getContext('2d'), ov = document.getElementById('ov');
    var gl = null;
    try { gl = cv.getContext('webgl', { antialias: false, alpha: false }) || cv.getContext('experimental-webgl', { antialias: false, alpha: false }); } catch (e) { gl = null; }

    var WALL_H = 1.4, EYE = 0.62, FOVY = 1.1, SB = 100, PR = 0.24, SPEED = 3.3;
    var MON = {
        z: { row: 0, hp: 60, speed: 0.95, r: 0.28, size: 1.0, melee: 10, reach: 0.9, atk: 0.55, pain: 0.6, pts: 10, growl: 90 },
        h: { row: 1, hp: 30, speed: 2.7, r: 0.26, size: 0.72, melee: 6, reach: 0.75, atk: 0.35, pain: 0.7, pts: 10, growl: 160 },
        o: { row: 2, hp: 150, speed: 1.15, r: 0.34, size: 1.15, melee: 12, reach: 0.95, atk: 0.6, pain: 0.35, pts: 30, growl: 70, shot: 'fire', shotDmg: 14, cool: 2.4 },
        B: { row: 3, hp: 650, speed: 1.35, r: 0.45, size: 1.3, melee: 25, reach: 1.25, atk: 0.75, pain: 0.1, pts: 200, growl: 45, shot: 'bolt', shotDmg: 11, cool: 2.0 }
    };
    var WEAPONS = [
        { name: 'Topór', ammo: null, cool: 0.5 },
        { name: 'Strzelba', ammo: 'shells', cool: 0.6 },
        { name: 'Gwoździarka', ammo: 'nails', cool: 0.1 },
        { name: 'Wyrzutnia rakiet', ammo: 'rockets', cool: 0.85 }
    ];
    var MAXAMMO = { shells: 100, nails: 200, rockets: 40 };
    var ITEM_CELL = { '+': S.HEALTH, A: S.ARMOR, s: S.SHELLS, n: S.NAILS, r: S.ROCKETS, N: S.NAILGUN, R: S.RLAUNCH };

    // ---- state ---------------------------------------------------------------------------------------------------
    var W = 0, H = 0, wallTex, lava, exitIdx, tileLight, flow, flowQ, flowFrom = -1;
    var player, monsters, items, torches, shots, parts, flashes, msg = null, levelNo = 0, levelDef, levelTime = 0, kills = 0, totalMon = 0;
    var face = { pain: 0, grin: 0, look: 0, lookT: 1 }, spriteAtlas = null;
    var score = 0, levelScore0 = 0, loadout0 = null, state = 'menu', redFlash = 0, goldFlash = 0, lavaT = 0, clock = 0, last = 0, exitPos = null;
    var best = 0, unlocked = 1;
    try { best = +localStorage.getItem('czelusc_best') || 0; unlocked = Math.max(1, Math.min(LEVELS.length, +localStorage.getItem('czelusc_level') || 1)); } catch (e) { }

    // ---- sound: synthesised with Web Audio (no sample files); can be switched off and the choice is remembered -----
    var actx = null, master = null, noiseBuf = null, muted = false, soundLog = [], muteBtn = null;
    try { muted = localStorage.getItem('czelusc_muted') === '1'; } catch (e) { }
    function initAudio() {                                                    // must run from a touch: browsers block audio before that
        if (!actx) {
            var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            try {
                actx = new AC(); master = actx.createGain(); master.gain.value = 0.5; master.connect(actx.destination);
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
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.03);
    }
    function noise(dur, vol, cutoff, delay, endCut) {
        if (!actx || !master || !noiseBuf) return;
        var t = actx.currentTime + (delay || 0), src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
        src.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, endCut || cutoff / 6), t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(master); src.start(t); src.stop(t + dur + 0.02);
    }
    function sfx(name, arg, vol) {
        if (muted) return;
        soundLog.push(name); if (soundLog.length > 300) soundLog.shift();
        var v = vol === undefined ? 1 : vol;
        if (v < 0.04) return;
        if (name === 'shotgun') { noise(0.35, 0.55 * v, 3200, 0, 200); tone(140, 50, 0.18, 'square', 0.12 * v); }
        else if (name === 'nail') { tone(900, 500, 0.05, 'square', 0.05 * v); noise(0.04, 0.12 * v, 5000); }
        else if (name === 'rocket') { noise(0.5, 0.3 * v, 900, 0, 3000); tone(200, 90, 0.3, 'sawtooth', 0.06 * v); }
        else if (name === 'boom') { noise(0.9, 0.7 * v, 1800, 0, 80); tone(90, 30, 0.6, 'sine', 0.35 * v); }
        else if (name === 'axe') noise(0.12, 0.18 * v, 1400, 0, 6000);
        else if (name === 'thud') { noise(0.12, 0.3 * v, 700); tone(160, 60, 0.1, 'sine', 0.2 * v); }
        else if (name === 'pain') tone(arg * 1.6, arg, 0.18, 'sawtooth', 0.12 * v);
        else if (name === 'growl') { tone(arg, arg * 0.7, 0.55, 'sawtooth', 0.13 * v); tone(arg * 1.02, arg * 0.66, 0.55, 'square', 0.05 * v); }
        else if (name === 'mdeath') { tone(arg * 1.4, arg * 0.4, 0.7, 'sawtooth', 0.15 * v); noise(0.4, 0.2 * v, 900); }
        else if (name === 'fire') { noise(0.35, 0.22 * v, 700, 0, 2600); tone(300, 120, 0.25, 'triangle', 0.08 * v); }
        else if (name === 'bolt') { tone(1800, 300, 0.3, 'sawtooth', 0.08 * v); noise(0.3, 0.2 * v, 6000, 0, 1500); }
        else if (name === 'hurt') { tone(260, 140, 0.22, 'square', 0.14); noise(0.15, 0.2, 1500); }
        else if (name === 'pickup') { tone(660, 660, 0.07, 'square', 0.07); tone(990, 990, 0.1, 'square', 0.07, 0.07); }
        else if (name === 'weapon') [392, 523, 659].forEach(function (f, k) { tone(f, f, 0.12, 'square', 0.08, k * 0.09); });
        else if (name === 'empty') tone(220, 200, 0.05, 'square', 0.06);
        else if (name === 'lava') noise(0.25, 0.25, 2500, 0, 400);
        else if (name === 'die') [300, 220, 160, 100].forEach(function (f, k) { tone(f, f * 0.9, 0.3, 'sawtooth', 0.12, k * 0.22); });
        else if (name === 'portal') { tone(200, 1600, 0.9, 'sine', 0.18); tone(300, 2400, 0.9, 'triangle', 0.06); }
        else if (name === 'win') [523, 659, 784, 1047].forEach(function (f, k) { tone(f, f, 0.22, 'square', 0.08, k * 0.16); });
    }
    function sfxAt(name, x, y, arg) {                                         // quieter with distance from the player
        var d = Math.hypot(x - player.x, y - player.y); sfx(name, arg, 1 / (1 + d * d * 0.03));
    }
    function muteLabel() { return muted ? 'Dźwięk wył.' : 'Dźwięk wł.'; }
    function toggleMute() {
        muted = !muted; try { localStorage.setItem('czelusc_muted', muted ? '1' : '0'); } catch (e) { }
        if (muteBtn) muteBtn.textContent = muteLabel();
        if (!muted) { initAudio(); sfx('pickup'); }
    }

    // ---- map -----------------------------------------------------------------------------------------------------
    function idx(x, y) { return Math.floor(y) * W + Math.floor(x); }
    function solidTile(tx, ty, mon) {
        if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true;
        var i = ty * W + tx; return wallTex[i] >= 0 || (mon && lava[i] === 1);
    }
    function collides(x, y, r, mon) {
        var x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
        for (var ty = y0; ty <= y1; ty++) for (var tx = x0; tx <= x1; tx++) if (solidTile(tx, ty, mon)) return true;
        return false;
    }
    function move(e, dx, dy, r, mon) {                                        // axis by axis, so bodies slide along walls
        if (!collides(e.x + dx, e.y, r, mon)) e.x += dx;
        if (!collides(e.x, e.y + dy, r, mon)) e.y += dy;
    }
    function rayWall(x, y, dx, dy, maxD) {                                    // grid DDA: distance to the first wall along a unit direction
        var tx = Math.floor(x), ty = Math.floor(y), sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
        var ddx = dx === 0 ? 1e30 : Math.abs(1 / dx), ddy = dy === 0 ? 1e30 : Math.abs(1 / dy);
        var tmx = dx > 0 ? (tx + 1 - x) * ddx : (x - tx) * ddx, tmy = dy > 0 ? (ty + 1 - y) * ddy : (y - ty) * ddy, t = 0;
        for (var n = 0; n < 200; n++) {
            if (tmx < tmy) { t = tmx; tmx += ddx; tx += sx; } else { t = tmy; tmy += ddy; ty += sy; }
            if (t >= maxD) return maxD;
            if (solidTile(tx, ty, false)) return t;
        }
        return maxD;
    }
    function los(ax, ay, bx, by) { var dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy); return d < 1e-6 || rayWall(ax, ay, dx / d, dy / d, d) >= d - 1e-4; }
    function angDiff(a, b) { var d = (a - b) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; return d; }

    function updateFlow() {                                                   // BFS distance from the player's tile, for monster pathing
        var from = idx(player.x, player.y); if (from === flowFrom) return; flowFrom = from;
        flow.fill(-1); flow[from] = 0; var qh = 0, qt = 0; flowQ[qt++] = from;
        while (qh < qt) {
            var c = flowQ[qh++], cx = c % W, cy = (c - cx) / W, nd = flow[c] + 1;
            for (var k = 0; k < 4; k++) {
                var nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
                if (solidTile(nx, ny, true)) continue;
                var ni = ny * W + nx; if (flow[ni] >= 0) continue;
                flow[ni] = nd; flowQ[qt++] = ni;
            }
        }
    }

    // ---- static lighting, baked into the world vertices --------------------------------------------------------------
    var lights = [];
    function lightAt(x, y, z, nx, nz) {
        var b = 0.17, px = x + nx * 0.04, py = y + nz * 0.04;
        for (var i = 0; i < lights.length; i++) {
            var L = lights[i], dx = L.x - px, dy = L.y - py, dz = L.z - z, d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > L.r2) continue;
            var dir = 1; if (nx || nz) { var d = Math.sqrt(d2) || 1; dir = 0.45 + 0.55 * Math.max(0, (dx * nx + dy * nz) / d); }
            if (!los(px, py, L.x, L.y)) continue;
            b += L.i * dir / (1 + d2 * L.k);
        }
        return Math.min(1.7, b);
    }

    function loadLevel(n) {
        levelNo = n; levelDef = LEVELS[n];
        var rows = levelDef.map; H = rows.length; W = rows[0].length;
        wallTex = new Int8Array(W * H); lava = new Uint8Array(W * H); flow = new Int16Array(W * H); flowQ = new Int32Array(W * H); flowFrom = -1;
        monsters = []; items = []; torches = []; shots = []; parts = []; flashes = []; lights = []; exitIdx = -1; exitPos = null;
        var T = ART.T, def = T[levelDef.wall];
        for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
            var ch = rows[y][x], i = y * W + x;
            wallTex[i] = ch === '#' ? def : ch === 'M' ? T.METAL : ch === 'G' ? T.MOSS : ch === 'K' ? T.BRICK : -1;
            if (ch === 'L') { lava[i] = 1; lights.push({ x: x + 0.5, y: y + 0.5, z: 0.15, i: 0.32, k: 0.9, r2: 9 }); }
            else if (ch === 'E') { exitIdx = i; exitPos = { x: x + 0.5, y: y + 0.5 }; lights.push({ x: x + 0.5, y: y + 0.5, z: 0.6, i: 0.7, k: 0.5, r2: 20 }); }
            else if (ch === 'P') player.x = x + 0.5, player.y = y + 0.5;
            else if (ch === 'T') { torches.push({ x: x + 0.5, y: y + 0.5 }); lights.push({ x: x + 0.5, y: y + 0.5, z: 0.95, i: 1.15, k: 0.32, r2: 70 }); }
            else if (MON[ch]) { var md = MON[ch]; monsters.push({ t: ch, d: md, x: x + 0.5, y: y + 0.5, hp: md.hp, h: Math.floor(rng() * 4) * 1.5708, st: 'idle', at: 0, cd: 1 + rng(), awake: false, sees: false, seeT: rng() * 0.3, anim: rng(), hit: false }); }
            else if (ITEM_CELL[ch]) items.push({ k: ch, x: x + 0.5, y: y + 0.5, ph: rng() * 6 });
        }
        tileLight = new Float32Array(W * H);
        for (var t = 0; t < W * H; t++) tileLight[t] = wallTex[t] >= 0 ? 0 : lightAt((t % W) + 0.5, Math.floor(t / W) + 0.5, 0.6, 0, 0);
        player.a = levelDef.dir || 0;
        totalMon = monsters.length; kills = 0; levelTime = 0;
        if (gl) buildWorld();
    }

    // ---- WebGL ---------------------------------------------------------------------------------------------------
    var VS = 'attribute vec3 aPos; attribute vec4 aUV; attribute vec2 aL; uniform mat4 uMVP; uniform vec3 uEye;' +
        'varying vec4 vUV; varying float vB; varying float vF; varying vec3 vW; varying float vD;' +
        'void main() { gl_Position = uMVP * vec4(aPos, 1.0); vUV = aUV; vB = aL.x; vF = aL.y; vW = aPos; vD = distance(aPos, uEye); }';
    var FS = 'precision mediump float; uniform sampler2D uTex; uniform float uCell; uniform float uTime; uniform float uWrap; uniform float uSoft;' +
        'uniform vec4 uDL[4]; uniform vec3 uDC[4]; uniform vec3 uFog;' +
        'varying vec4 vUV; varying float vB; varying float vF; varying vec3 vW; varying float vD;' +
        'void main() {' +
        '  vec2 l = vUV.zw;' +
        '  if (vF > 0.5 && vF < 1.5) { l += vec2(uTime * 0.05 + sin(l.y * 6.2832 + uTime) * 0.05, cos(l.x * 6.2832 + uTime * 0.8) * 0.05); }' +
        '  else if (vF > 1.5 && vF < 2.5) { vec2 p = fract(l) - 0.5; float r = length(p); float a = atan(p.y, p.x) + uTime * 1.6 + r * 7.0; l = vec2(cos(a), sin(a)) * r + 0.5; }' +
        '  l = uWrap > 0.5 ? fract(l) : clamp(l, 0.004, 0.996);' +
        '  vec4 c = texture2D(uTex, vUV.xy + l * uCell);' +
        '  if (uSoft < 0.5 && c.a < 0.5) discard;' +
        '  if (vF < 0.5) { vec3 dl = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 d = uDL[i].xyz - vW; dl += uDC[i] * uDL[i].w / (1.0 + dot(d, d) * 2.5); } c.rgb *= vec3(vB) + dl; }' +
        '  else if (vF > 2.5) c.rgb *= vB;' +
        '  float f = clamp((vD - 3.0) / 15.0, 0.0, 1.0) * 0.85; c.rgb = mix(c.rgb, uFog, f);' +
        '  gl_FragColor = uSoft > 0.5 ? vec4(c.rgb * c.a, c.a) : vec4(c.rgb, 1.0);' +
        '}';
    var prog, loc = {}, texWorld, texSprite, worldBuf, worldIdx, worldCount = 0, sprBuf, sprIdx, MAXQ = 900, sprData = new Float32Array(MAXQ * 36);
    function shader(type, src) {
        var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
    }
    function texture(canvasEl) {
        var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvasEl);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
    }
    function initGL() {
        prog = gl.createProgram(); gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog);
        ['aPos', 'aUV', 'aL'].forEach(function (n) { loc[n] = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(loc[n]); });
        ['uMVP', 'uEye', 'uTex', 'uCell', 'uTime', 'uWrap', 'uSoft', 'uDL', 'uDC', 'uFog'].forEach(function (n) { loc[n] = gl.getUniformLocation(prog, n); });
        texWorld = texture(ART.makeTextures()); spriteAtlas = ART.makeSprites(); texSprite = texture(spriteAtlas);
        worldBuf = gl.createBuffer(); worldIdx = gl.createBuffer(); sprBuf = gl.createBuffer(); sprIdx = gl.createBuffer();
        var ix = new Uint16Array(MAXQ * 6);
        for (var q = 0; q < MAXQ; q++) { ix[q * 6] = q * 4; ix[q * 6 + 1] = q * 4 + 1; ix[q * 6 + 2] = q * 4 + 2; ix[q * 6 + 3] = q * 4; ix[q * 6 + 4] = q * 4 + 2; ix[q * 6 + 5] = q * 4 + 3; }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sprIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferData(gl.ARRAY_BUFFER, sprData.byteLength, gl.DYNAMIC_DRAW);
        gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
        gl.uniform1i(loc.uTex, 0); gl.uniform3f(loc.uFog, 0.05, 0.035, 0.03);
    }
    // vertex: x y z | cellU cellV u v | light flag
    function buildWorld() {
        var v = [], ix = [], n = 0, T = ART.T, floorCell = T[levelDef.floor];
        function cellUV(c) { return [(c % 4) * 0.25, Math.floor(c / 4) * 0.25]; }
        function quad(p, uv, li, cell, flag) {
            var c = cellUV(cell);
            for (var k = 0; k < 4; k++) v.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2], c[0], c[1], uv[k * 2], uv[k * 2 + 1], li[k], flag);
            ix.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
        }
        var e = 0.001, vt = WALL_H - e;                                        // inset uv so fract() never lands on a cell edge
        for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
            var i = y * W + x;
            if (wallTex[i] >= 0) {
                var wc = wallTex[i];
                [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(function (d) {
                    if (solidTile(x + d[0], y + d[1], false)) return;
                    var ax, ay, bx, by;                                         // face edge, seen from the open side, left to right
                    if (d[1] === -1) { ax = x; ay = y; bx = x + 1; by = y; }
                    else if (d[0] === 1) { ax = x + 1; ay = y; bx = x + 1; by = y + 1; }
                    else if (d[1] === 1) { ax = x + 1; ay = y + 1; bx = x; by = y + 1; }
                    else { ax = x; ay = y + 1; bx = x; by = y; }
                    quad([ax, 0, ay, bx, 0, by, bx, WALL_H, by, ax, WALL_H, ay], [e, vt, 1 - e, vt, 1 - e, e, e, e],
                        [lightAt(ax, ay, 0, d[0], d[1]), lightAt(bx, by, 0, d[0], d[1]), lightAt(bx, by, WALL_H, d[0], d[1]), lightAt(ax, ay, WALL_H, d[0], d[1])], wc, 0);
                });
            } else {
                var lv = lava[i] === 1, ex = i === exitIdx, fc = lv ? T.LAVA : ex ? T.PORTAL : floorCell, fl = lv ? 1 : ex ? 2 : 0;
                var fli = lv || ex ? [1, 1, 1, 1] : [lightAt(x, y, 0, 0, 0), lightAt(x + 1, y, 0, 0, 0), lightAt(x + 1, y + 1, 0, 0, 0), lightAt(x, y + 1, 0, 0, 0)];
                quad([x, 0, y, x + 1, 0, y, x + 1, 0, y + 1, x, 0, y + 1], [e, e, 1 - e, e, 1 - e, 1 - e, e, 1 - e], fli, fc, fl);
                quad([x, WALL_H, y, x + 1, WALL_H, y, x + 1, WALL_H, y + 1, x, WALL_H, y + 1], [e, e, 1 - e, e, 1 - e, 1 - e, e, 1 - e],
                    [lightAt(x, y, WALL_H, 0, 0) * 0.8, lightAt(x + 1, y, WALL_H, 0, 0) * 0.8, lightAt(x + 1, y + 1, WALL_H, 0, 0) * 0.8, lightAt(x, y + 1, WALL_H, 0, 0) * 0.8], T.CEIL, 0);
            }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, worldBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, worldIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
        worldCount = ix.length;
    }
    function attribs() {
        gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 36, 0);
        gl.vertexAttribPointer(loc.aUV, 4, gl.FLOAT, false, 36, 12);
        gl.vertexAttribPointer(loc.aL, 2, gl.FLOAT, false, 36, 28);
    }
    function perspective(fovy, asp, n, f) { var t = 1 / Math.tan(fovy / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; }
    function viewYaw(ex, ey, ez, a) {
        var fx = Math.cos(a), fz = Math.sin(a), rx = -fz, rz = fx;
        return [rx, 0, -fx, 0, 0, 1, 0, 0, rz, 0, -fz, 0, -(rx * ex + rz * ez), -ey, fx * ex + fz * ez, 1];
    }
    function mul(a, b) {
        var o = new Array(16);
        for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
        return o;
    }

    // sprite batches: 0 = solid (alpha cut), 1 = soft smoke, 2 = additive glow
    var batches = [[], [], []];
    function pushSprite(batch, cell, x, y, z, size, light, flag, flip) {
        var dx = x - player.x, dz = y - player.y;
        batches[batch].push({ cell: cell, x: x, y: y, z: z, s: size, l: light, f: flag, d: dx * dx + dz * dz, fl: flip });
    }
    function flushSprites(list, rx, rz, soft) {
        if (!list.length) return;
        if (soft) list.sort(function (a, b) { return b.d - a.d; });
        var q = 0, D = sprData;
        for (var i = 0; i < list.length && q < MAXQ; i++, q++) {
            var s = list[i], h = s.s / 2, cu = (s.cell % 8) * 0.125, cv2 = Math.floor(s.cell / 8) * 0.125, o = q * 36;
            var x0 = s.x - rx * h, z0 = s.y - rz * h, x1 = s.x + rx * h, z1 = s.y + rz * h, y0 = s.z, y1 = s.z + s.s;
            var u0 = s.fl ? 1 : 0, u1 = 1 - u0, P = [x0, y0, z0, u0, 1, x1, y0, z1, u1, 1, x1, y1, z1, u1, 0, x0, y1, z0, u0, 0];
            for (var k = 0; k < 4; k++) {
                D[o++] = P[k * 5]; D[o++] = P[k * 5 + 1]; D[o++] = P[k * 5 + 2]; D[o++] = cu; D[o++] = cv2; D[o++] = P[k * 5 + 3]; D[o++] = P[k * 5 + 4]; D[o++] = s.l; D[o++] = s.f;
            }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, sprBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D.subarray(0, q * 36)); attribs();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sprIdx); gl.drawElements(gl.TRIANGLES, q * 6, gl.UNSIGNED_SHORT, 0);
    }

    function render() {
        var Wc = cv.width, Hc = cv.height; if (!Wc || !Hc) return;
        gl.viewport(0, 0, Wc, Hc); gl.clearColor(0.05, 0.035, 0.03, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        var eyeH = player.hp > 0 ? EYE + Math.sin(player.bob) * 0.03 * player.moving : Math.max(0.16, EYE - player.deadT * 1.2);
        var ex = player.x, ez = player.y, a = player.a;
        var mvp = mul(perspective(FOVY, Wc / Hc, 0.04, 40), viewYaw(ex, eyeH, ez, a));
        gl.uniformMatrix4fv(loc.uMVP, false, new Float32Array(mvp)); gl.uniform3f(loc.uEye, ex, eyeH, ez); gl.uniform1f(loc.uTime, clock % 600);
        // dynamic lights: muzzle flashes, explosions, flying fireballs; the four closest to the eye
        var dl = [];
        flashes.forEach(function (f) { dl.push({ x: f.x, y: f.y, z: f.z, i: f.i * f.t / f.life, c: f.c }); });
        shots.forEach(function (s) { if (s.k !== 'nail') dl.push({ x: s.x, y: s.y, z: s.z, i: 0.9, c: s.k === 'bolt' ? [0.5, 0.7, 1.4] : [1.4, 0.8, 0.3] }); });
        dl.forEach(function (L) { L.d = (L.x - ex) * (L.x - ex) + (L.y - ez) * (L.y - ez); }); dl.sort(function (p, q) { return p.d - q.d; });
        var DL = new Float32Array(16), DC = new Float32Array(12);
        for (var i = 0; i < 4 && i < dl.length; i++) { DL[i * 4] = dl[i].x; DL[i * 4 + 1] = dl[i].z; DL[i * 4 + 2] = dl[i].y; DL[i * 4 + 3] = dl[i].i; DC[i * 3] = dl[i].c[0]; DC[i * 3 + 1] = dl[i].c[1]; DC[i * 3 + 2] = dl[i].c[2]; }
        gl.uniform4fv(loc.uDL, DL); gl.uniform3fv(loc.uDC, DC);
        // world
        gl.disable(gl.BLEND); gl.depthMask(true);
        gl.bindTexture(gl.TEXTURE_2D, texWorld); gl.uniform1f(loc.uCell, 0.25); gl.uniform1f(loc.uWrap, 1); gl.uniform1f(loc.uSoft, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, worldBuf); attribs(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, worldIdx);
        gl.drawElements(gl.TRIANGLES, worldCount, gl.UNSIGNED_SHORT, 0);
        // sprites
        var rx = -Math.sin(a), rz = Math.cos(a), fx = Math.cos(a), fz = Math.sin(a);
        batches = [[], [], []];
        function visible(x, y) { return (x - ex) * fx + (y - ez) * fz > -0.6; }
        function tl(x, y) { var t = idx(x, y); return t >= 0 && t < W * H ? tileLight[t] : 0.3; }
        torches.forEach(function (t) { if (visible(t.x, t.y)) pushSprite(0, S.TORCH + (Math.floor(clock * 8 + t.x * 3) % 2), t.x, t.y, 0, 0.9, 1.2, 3); });
        if (exitPos && visible(exitPos.x, exitPos.y)) pushSprite(2, S.PORTAL, exitPos.x, exitPos.y, 0.02 + Math.sin(clock * 3) * 0.03, 1.15, 1, 3);
        items.forEach(function (it) { if (visible(it.x, it.y)) pushSprite(0, ITEM_CELL[it.k], it.x, it.y, 0.02 + (Math.sin(clock * 2.5 + it.ph) + 1) * 0.04, 0.5, tl(it.x, it.y) + 0.25, 0); });
        monsters.forEach(function (m) {
            if (!visible(m.x, m.y)) return;
            var f, side = Math.cos(m.h) * rx + Math.sin(m.h) * rz < 0, flip = false;     // front frames, or side frames mirrored by heading
            if (m.st === 'dead') { f = m.at < 0.35 ? 4 : 5; flip = m.d.row === 1 && side; }
            else if (m.st === 'attack') f = 2;
            else if (m.st === 'pain') f = 3;
            else {
                var wf = Math.floor(m.anim * 4) % 2;
                if (Math.abs(angDiff(m.h, Math.atan2(ez - m.y, ex - m.x))) < 0.75) f = wf; else { f = 6 + wf; flip = side; }
            }
            pushSprite(0, m.d.row * 8 + f, m.x, m.y, 0, m.d.size, tl(m.x, m.y), 0, flip);
        });
        shots.forEach(function (s) {
            if (!visible(s.x, s.y)) return;
            var c = s.k === 'nail' ? S.NAIL : s.k === 'rocket' ? S.ROCKET : s.k === 'bolt' ? S.BOLT : S.FIRE, sz = s.k === 'nail' ? 0.25 : s.k === 'rocket' ? 0.4 : 0.55;
            pushSprite(2, c, s.x, s.y, s.z - sz / 2, sz, 1, 3);
            if (s.k === 'rocket') pushSprite(1, S.SMOKE, s.x - s.vx * 0.03, s.y - s.vy * 0.03, s.z - 0.15, 0.3, 0.6, 3);
        });
        parts.forEach(function (p) {
            if (!visible(p.x, p.y)) return;
            var c = p.c === S.EXPLO ? S.EXPLO + Math.min(2, Math.floor((1 - p.t / p.life) * 3)) : p.c, b = p.c === S.SMOKE ? 1 : p.c === S.ICHOR ? 0 : 2;
            pushSprite(b, c, p.x, p.y, p.z - p.s / 2, p.s, b === 0 ? tl(p.x, p.y) + 0.2 : p.c === S.SMOKE ? Math.min(1, p.t / p.life * 1.5) * 0.7 : 1, 3);
        });
        gl.bindTexture(gl.TEXTURE_2D, texSprite); gl.uniform1f(loc.uCell, 0.125); gl.uniform1f(loc.uWrap, 0);
        flushSprites(batches[0], rx, rz, false);
        gl.enable(gl.BLEND); gl.depthMask(false); gl.uniform1f(loc.uSoft, 1);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); flushSprites(batches[1], rx, rz, true);
        gl.blendFunc(gl.ONE, gl.ONE); flushSprites(batches[2], rx, rz, false);
        gl.depthMask(true); gl.disable(gl.BLEND);
    }

    // ---- game logic ----------------------------------------------------------------------------------------------
    function newPlayer(lo) {
        return { x: 1.5, y: 1.5, a: 0, hp: 100, armor: 0, ammo: { shells: lo.shells, nails: lo.nails, rockets: lo.rockets }, has: lo.weapons.slice(),
            w: lo.weapons[2] ? 2 : 1, cd: 0, kick: 0, bob: 0, moving: 0, deadT: 0, swap: 0, side: 1 };
    }
    function loadoutOf(p) { return { hp: p.hp, armor: p.armor, shells: p.ammo.shells, nails: p.ammo.nails, rockets: p.ammo.rockets, weapons: p.has.slice(), w: p.w }; }
    function startLevel(n, carry) {
        var base = LEVELS[n].start, lo = { shells: base.shells, nails: base.nails, rockets: base.rockets, weapons: base.weapons.slice() };
        if (carry) {                                                         // keep what you collected, but never less than the level's minimum
            lo.shells = Math.max(lo.shells, carry.shells); lo.nails = Math.max(lo.nails, carry.nails); lo.rockets = Math.max(lo.rockets, carry.rockets);
            for (var i = 0; i < 4; i++) lo.weapons[i] = lo.weapons[i] || carry.weapons[i];
        }
        player = newPlayer(lo);
        if (carry) { player.hp = Math.max(50, carry.hp); player.armor = carry.armor; if (player.has[carry.w]) player.w = carry.w; }
        loadout0 = loadoutOf(player); levelScore0 = score;
        loadLevel(n); state = 'play'; ov.classList.remove('show'); resetInput();
        msg = { text: 'Poziom ' + (n + 1) + ': ' + LEVELS[n].name, t: 2.5 };
        updateTitle();
    }
    function retryLevel() {
        var lo = loadout0; score = levelScore0;
        player = newPlayer(lo); player.hp = lo.hp; player.armor = lo.armor; player.w = lo.w;
        loadLevel(levelNo); state = 'play'; ov.classList.remove('show'); resetInput();
        msg = { text: 'Poziom ' + (levelNo + 1) + ': ' + levelDef.name, t: 2 }; updateTitle();
    }

    function updateTitle() {
        var t = document.querySelector('#kbar .ktitle'); if (!t) return;
        t.textContent = state === 'menu' || !levelDef ? 'Czeluść' : 'Poziom ' + (levelNo + 1) + ' · potwory ' + kills + '/' + totalMon + ' · wynik ' + score;
    }
    function say(text) { msg = { text: text, t: 2.2 }; }

    function hurtPlayer(n) {
        if (player.hp <= 0 || state !== 'play') return;
        var save = Math.min(player.armor, Math.ceil(n * 0.5)); player.armor -= save; n -= save;
        player.hp -= n; redFlash = Math.min(0.75, redFlash + 0.25 + n / 50); face.pain = 0.6; sfx('hurt');
        if (player.hp <= 0) { player.hp = 0; player.deadT = 0; sfx('die'); state = 'dying'; }
    }
    function addPart(c, x, y, z, s, life, vx, vy, vz, grav) { if (parts.length < 260) parts.push({ c: c, x: x, y: y, z: z, s: s, t: life, life: life, vx: vx || 0, vy: vy || 0, vz: vz || 0, g: grav || 0 }); }
    function burst(c, x, y, z, n, spd, s) { for (var i = 0; i < n; i++) { var a = rng() * 6.28; addPart(c, x, y, z, s * (0.6 + rng() * 0.6), 0.3 + rng() * 0.4, Math.cos(a) * spd * rng(), Math.sin(a) * spd * rng(), rng() * spd, 6); } }
    function flash(x, y, z, i, life, c) { flashes.push({ x: x, y: y, z: z, i: i, t: life, life: life, c: c }); }

    function hurtMonster(m, n) {
        if (m.st === 'dead') return;
        m.hp -= n; if (!m.awake) { m.awake = true; sfxAt('growl', m.x, m.y, m.d.growl); }
        if (m.hp <= 0) {
            m.st = 'dead'; m.at = 0; kills++; score += m.d.pts; sfxAt('mdeath', m.x, m.y, m.d.growl * 1.3);
            burst(S.ICHOR, m.x, m.y, m.d.size * 0.5, 10, 2.2, 0.16);
            for (var i = 0; i < 3; i++) addPart(S.SMOKE, m.x + (rng() - 0.5) * 0.4, m.y + (rng() - 0.5) * 0.4, m.d.size * 0.4, 0.5, 0.9, 0, 0, 0.5, 0);
            if (m.t === 'o') items.push({ k: rng() < 0.5 ? 's' : (player.has[3] ? 'r' : 'n'), x: m.x, y: m.y, ph: 0 });
            if (m.t === 'B') { explode(m.x, m.y, 0.8, 0, false); say('Bestia pokonana!'); face.grin = 2; }
            updateTitle();
        } else if (m.st !== 'attack' && rng() < m.d.pain) { m.st = 'pain'; m.at = 0; sfxAt('pain', m.x, m.y, m.d.growl * 2); }
    }
    function wakeNear(x, y, r) {
        monsters.forEach(function (m) {
            if (m.awake || m.st === 'dead') return;
            var f = flow[idx(m.x, m.y)];
            if (Math.hypot(m.x - x, m.y - y) < r && f >= 0 && f < r * 1.6) { m.awake = true; sfxAt('growl', m.x, m.y, m.d.growl); }
        });
    }

    function aimAssist(a) {                                                   // nudge the shot onto a monster close to the crosshair
        var bestA = a, bestD = 1e9;
        monsters.forEach(function (m) {
            if (m.st === 'dead') return;
            var dx = m.x - player.x, dy = m.y - player.y, d = Math.hypot(dx, dy); if (d > 22) return;
            var ma = Math.atan2(dy, dx), diff = Math.abs(angDiff(ma, a)), tol = 0.07 + Math.atan(m.d.r / Math.max(0.3, d));
            if (diff < tol && diff < bestD && los(player.x, player.y, m.x, m.y)) { bestD = diff; bestA = ma; }
        });
        return bestA;
    }
    function hitscan(a, dmg, maxD) {
        var dx = Math.cos(a), dy = Math.sin(a), wt = rayWall(player.x, player.y, dx, dy, maxD || 30), bt = wt, bm = null;
        monsters.forEach(function (m) {
            if (m.st === 'dead') return;
            var fx = m.x - player.x, fy = m.y - player.y, t = fx * dx + fy * dy; if (t < 0) return;
            var p2 = fx * fx + fy * fy - t * t, r2 = m.d.r * m.d.r * 1.2; if (p2 > r2) return;
            var ht = t - Math.sqrt(r2 - p2); if (ht < bt) { bt = ht; bm = m; }
        });
        var hx = player.x + dx * (bt - 0.03), hy = player.y + dy * (bt - 0.03);
        if (bm) { hurtMonster(bm, dmg); burst(S.ICHOR, hx, hy, bm.d.size * 0.55, 2, 1.2, 0.12); return true; }
        if (bt < (maxD || 30)) addPart(S.SPARK, hx, hy, 0.35 + rng() * 0.5, 0.08, 0.15, 0, 0, 0.3, 0);
        return false;
    }

    function bestWeapon() { var order = [2, 1, 3, 0]; for (var i = 0; i < 4; i++) { var w = order[i]; if (player.has[w] && (!WEAPONS[w].ammo || player.ammo[WEAPONS[w].ammo] > 0)) return w; } return 0; }
    function selectWeapon(w) { if (w !== player.w) { player.w = w; player.swap = 0.25; player.cd = Math.max(player.cd, 0.2); } }
    function cycleWeapon() {
        for (var k = 1; k <= 4; k++) {
            var w = (player.w + k) % 4;
            if (player.has[w] && (!WEAPONS[w].ammo || player.ammo[WEAPONS[w].ammo] > 0)) { selectWeapon(w); say(WEAPONS[w].name); return; }
        }
    }
    function fire() {
        var w = WEAPONS[player.w];
        if (player.cd > 0 || player.swap > 0 || player.hp <= 0) return false;
        if (w.ammo && player.ammo[w.ammo] <= 0) { sfx('empty'); selectWeapon(bestWeapon()); return true; }
        player.cd = w.cool; player.kick = 1; if (w.ammo) player.ammo[w.ammo]--;
        var a = aimAssist(player.a), fx = Math.cos(player.a), fy = Math.sin(player.a);
        if (player.w === 0) {
            sfx('axe'); setTimeout(function () { if (state === 'play' && hitscan(a, 22, 1.1)) sfx('thud'); }, 140);
        } else if (player.w === 1) {
            sfx('shotgun'); flash(player.x + fx * 0.5, player.y + fy * 0.5, 0.55, 1.6, 0.1, [1.3, 1.0, 0.6]);
            for (var i = 0; i < 7; i++) hitscan(a + (rng() - 0.5) * 0.11, 7);
            wakeNear(player.x, player.y, 9);
        } else if (player.w === 2) {
            sfx('nail'); player.side = -player.side;
            var ox = -fy * 0.08 * player.side, oy = fx * 0.08 * player.side;
            shots.push({ k: 'nail', own: 'p', x: player.x + fx * 0.3 + ox, y: player.y + fy * 0.3 + oy, z: 0.5, vx: Math.cos(a) * 20, vy: Math.sin(a) * 20, dmg: 9, life: 2 });
            flash(player.x + fx * 0.5, player.y + fy * 0.5, 0.55, 0.6, 0.06, [1.2, 1.0, 0.6]);
            wakeNear(player.x, player.y, 7);
        } else {
            sfx('rocket');
            shots.push({ k: 'rocket', own: 'p', x: player.x + fx * 0.35, y: player.y + fy * 0.35, z: 0.48, vx: Math.cos(a) * 11, vy: Math.sin(a) * 11, dmg: 70, life: 4 });
            flash(player.x + fx * 0.5, player.y + fy * 0.5, 0.55, 1.2, 0.12, [1.4, 0.8, 0.4]);
            wakeNear(player.x, player.y, 9);
        }
        if (w.ammo && player.ammo[w.ammo] <= 0) setTimeout(function () { if (player && player.ammo[w.ammo] <= 0) selectWeapon(bestWeapon()); }, w.cool * 1000);
        return true;
    }
    function explode(x, y, z, dmg, fromPlayer) {
        sfxAt('boom', x, y); flash(x, y, z + 0.2, 3, 0.45, [1.6, 0.9, 0.4]);
        addPart(S.EXPLO, x, y, z, 1.3, 0.4, 0, 0, 0.3, 0);
        for (var i = 0; i < 4; i++) addPart(S.SMOKE, x + (rng() - 0.5) * 0.5, y + (rng() - 0.5) * 0.5, z, 0.7, 1 + rng() * 0.5, 0, 0, 0.45, 0);
        burst(S.SPARK, x, y, z, 12, 4, 0.1);
        if (!dmg) return;
        monsters.forEach(function (m) {
            if (m.st === 'dead') return;
            var d = Math.max(0, Math.hypot(m.x - x, m.y - y) - m.d.r);
            if (d < 1.9 && los(x, y, m.x, m.y)) hurtMonster(m, Math.round(dmg * (1 - d / 1.9)));
        });
        var pd = Math.max(0, Math.hypot(player.x - x, player.y - y) - PR);
        if (pd < 1.9 && los(x, y, player.x, player.y)) hurtPlayer(Math.round(dmg * (1 - pd / 1.9) * (fromPlayer ? 0.4 : 1)));
    }

    function pickup() {
        for (var i = items.length - 1; i >= 0; i--) {
            var it = items[i]; if (Math.hypot(it.x - player.x, it.y - player.y) > 0.5) continue;
            var ok = true, k = it.k, A = player.ammo;
            if (k === '+') { if (player.hp >= 100) ok = false; else { player.hp = Math.min(100, player.hp + 25); say('Apteczka +25'); } }
            else if (k === 'A') { if (player.armor >= 100) ok = false; else { player.armor = Math.min(100, player.armor + 50); say('Pancerz +50'); } }
            else if (k === 's') { if (A.shells >= MAXAMMO.shells) ok = false; else { A.shells = Math.min(MAXAMMO.shells, A.shells + 15); say('Naboje +15'); } }
            else if (k === 'n') { if (A.nails >= MAXAMMO.nails) ok = false; else { A.nails = Math.min(MAXAMMO.nails, A.nails + 40); say('Gwoździe +40'); } }
            else if (k === 'r') { if (A.rockets >= MAXAMMO.rockets) ok = false; else { A.rockets = Math.min(MAXAMMO.rockets, A.rockets + 5); say('Rakiety +5'); } }
            else if (k === 'N') { var hadN = player.has[2]; player.has[2] = 1; A.nails = Math.min(MAXAMMO.nails, A.nails + 40); say('Gwoździarka!'); if (!hadN) selectWeapon(2); }
            else if (k === 'R') { var hadR = player.has[3]; player.has[3] = 1; A.rockets = Math.min(MAXAMMO.rockets, A.rockets + 8); say('Wyrzutnia rakiet!'); if (!hadR) selectWeapon(3); }
            if (!ok) continue;
            items.splice(i, 1); goldFlash = 0.35; if (k === 'N' || k === 'R' || k === 'A') face.grin = 1.3; sfx(k === 'N' || k === 'R' ? 'weapon' : 'pickup');
        }
    }

    function updateMonster(m, dt) {
        m.cd -= dt;
        if (m.st === 'dead') { m.at += dt; return; }
        var dx = player.x - m.x, dy = player.y - m.y, d = Math.hypot(dx, dy), D = m.d;
        m.seeT -= dt;
        if (m.seeT <= 0) { m.seeT = 0.2 + rng() * 0.1; m.sees = d < 18 && player.hp > 0 && los(m.x, m.y, player.x, player.y); if (!m.awake && m.sees && d < 11) { m.awake = true; sfxAt('growl', m.x, m.y, D.growl); } }
        if (!m.awake) return;
        if (m.st === 'pain') { m.at += dt; if (m.at > 0.25) m.st = 'chase'; return; }
        if (m.st === 'attack') {
            m.at += dt; m.h = Math.atan2(dy, dx);
            if (!m.hit && m.at >= D.atk * 0.5) {
                m.hit = true;
                if (m.ranged) {
                    var a = Math.atan2(dy, dx), spd = m.ranged === 'bolt' ? 7.5 : 6.5, n = m.ranged === 'bolt' ? 3 : 1;
                    for (var k = 0; k < n; k++) {
                        var aa = a + (k - (n - 1) / 2) * 0.2;
                        shots.push({ k: m.ranged, own: 'm', x: m.x + Math.cos(aa) * (D.r + 0.1), y: m.y + Math.sin(aa) * (D.r + 0.1), z: D.size * 0.55, vx: Math.cos(aa) * spd, vy: Math.sin(aa) * spd, dmg: D.shotDmg, life: 5 });
                    }
                    sfxAt(m.ranged, m.x, m.y);
                } else if (d < D.reach + PR + 0.15) hurtPlayer(D.melee);
            }
            if (m.at >= D.atk) { m.st = 'chase'; m.cd = m.ranged ? D.cool * (0.7 + rng() * 0.6) : 0.5 + rng() * 0.4; }
            return;
        }
        m.st = 'chase';
        if (player.hp <= 0) return;
        if (m.cd <= 0 && d < D.reach + PR) { m.st = 'attack'; m.at = 0; m.hit = false; m.ranged = null; return; }
        if (D.shot && m.cd <= 0 && m.sees && d > 1.5 && d < 15 && rng() < dt * 2) { m.st = 'attack'; m.at = 0; m.hit = false; m.ranged = D.shot; return; }
        var tx, ty;
        if (m.sees) { if (D.shot && d < 3.2) return; tx = player.x; ty = player.y; }
        else {
            var cx = Math.floor(m.x), cy = Math.floor(m.y), bd = flow[cy * W + cx], bx = -1, by = -1; if (bd < 0) bd = 1e9;
            for (var q = 0; q < 4; q++) {
                var nx = cx + (q === 0 ? 1 : q === 1 ? -1 : 0), ny = cy + (q === 2 ? 1 : q === 3 ? -1 : 0);
                if (solidTile(nx, ny, true)) continue;
                var f = flow[ny * W + nx]; if (f >= 0 && f < bd) { bd = f; bx = nx; by = ny; }
            }
            if (bx < 0) return;
            tx = bx + 0.5; ty = by + 0.5;
        }
        var mx = tx - m.x, my = ty - m.y, ml = Math.hypot(mx, my); if (ml < 1e-4) return;
        var sp = D.speed * dt;
        move(m, mx / ml * sp, my / ml * sp, D.r, true); m.h = Math.atan2(my, mx);
        m.anim += dt * D.speed * 0.9;
    }

    function updateShots(dt) {
        for (var i = shots.length - 1; i >= 0; i--) {
            var s = shots[i], steps = 4, gone = false;
            s.life -= dt; if (s.life <= 0) { shots.splice(i, 1); continue; }
            for (var k = 0; k < steps && !gone; k++) {
                s.x += s.vx * dt / steps; s.y += s.vy * dt / steps;
                if (collides(s.x, s.y, 0.02, false)) {
                    gone = true; s.x -= s.vx * dt / steps * 1.5; s.y -= s.vy * dt / steps * 1.5;
                    if (s.k === 'rocket') explode(s.x, s.y, s.z, s.dmg, true);
                    else if (s.k === 'nail') addPart(S.SPARK, s.x, s.y, s.z, 0.08, 0.12, 0, 0, 0.3, 0);
                    else { addPart(s.k === 'bolt' ? S.BOLT : S.FIRE, s.x, s.y, s.z, 0.6, 0.25, 0, 0, 0.5, 0); burst(S.SPARK, s.x, s.y, s.z, 5, 2, 0.08); }
                    break;
                }
                if (s.own === 'p') {
                    for (var j = 0; j < monsters.length; j++) {
                        var m = monsters[j]; if (m.st === 'dead') continue;
                        if (Math.hypot(m.x - s.x, m.y - s.y) < m.d.r + 0.08) {
                            gone = true;
                            if (s.k === 'rocket') { hurtMonster(m, 30); explode(s.x, s.y, s.z, s.dmg, true); }
                            else { hurtMonster(m, s.dmg); burst(S.ICHOR, s.x, s.y, s.z, 2, 1, 0.1); }
                            break;
                        }
                    }
                } else if (Math.hypot(player.x - s.x, player.y - s.y) < PR + 0.12) {
                    gone = true; hurtPlayer(s.dmg); burst(S.SPARK, s.x, s.y, s.z, 4, 1.5, 0.08);
                }
            }
            if (gone) shots.splice(i, 1);
        }
    }

    var input = { fwd: 0, str: 0, turn: 0, fire: false, fireOnce: false };
    function update(dt) {
        clock += dt;
        redFlash = Math.max(0, redFlash - dt * 1.4); goldFlash = Math.max(0, goldFlash - dt);
        face.pain -= dt; face.grin -= dt; face.lookT -= dt;
        if (face.lookT <= 0) { face.look = face.look ? 0 : (rng() < 0.5 ? -1 : 1); face.lookT = face.look ? 0.6 + rng() * 0.6 : 1.5 + rng() * 2.5; }
        if (msg) { msg.t -= dt; if (msg.t <= 0) msg = null; }
        for (var i = flashes.length - 1; i >= 0; i--) { flashes[i].t -= dt; if (flashes[i].t <= 0) flashes.splice(i, 1); }
        for (var p = parts.length - 1; p >= 0; p--) {
            var q = parts[p]; q.t -= dt; if (q.t <= 0) { parts.splice(p, 1); continue; }
            q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= q.g * dt; if (q.z < 0.02) { q.z = 0.02; q.vz = 0; q.vx *= 0.5; q.vy *= 0.5; }
            if (q.c === S.SMOKE) q.s += dt * 0.5;
        }
        if (state === 'dying') {
            player.deadT += dt; updateShots(dt); monsters.forEach(function (m) { updateMonster(m, dt); });
            if (player.deadT > 1.4) showDead();
            return;
        }
        if (state !== 'play') return;
        levelTime += dt;
        var P = player;
        P.cd -= dt; P.swap = Math.max(0, P.swap - dt); P.kick = Math.max(0, P.kick - dt * 5);
        P.a += input.turn * dt;
        // move
        var fwd = input.fwd, str = input.str, l = Math.hypot(fwd, str); if (l > 1) { fwd /= l; str /= l; }
        var ca = Math.cos(P.a), sa = Math.sin(P.a);
        var mx = (ca * fwd - sa * str) * SPEED * dt, my = (sa * fwd + ca * str) * SPEED * dt;
        move(P, mx, my, PR, false);
        P.moving = Math.min(1, Math.hypot(mx, my) / (SPEED * dt + 1e-6)); P.bob += dt * 9 * P.moving;
        // bodies push each other apart
        monsters.forEach(function (m) {
            if (m.st === 'dead') return;
            var dx = P.x - m.x, dy = P.y - m.y, d = Math.hypot(dx, dy), min = PR + m.d.r;
            if (d < min && d > 1e-4) { var push = (min - d); move(P, dx / d * push * 0.7, dy / d * push * 0.7, PR, false); move(m, -dx / d * push * 0.3, -dy / d * push * 0.3, m.d.r, true); }
        });
        for (var a = 0; a < monsters.length; a++) for (var b = a + 1; b < monsters.length; b++) {
            var A = monsters[a], B = monsters[b]; if (A.st === 'dead' || B.st === 'dead') continue;
            var ddx = B.x - A.x, ddy = B.y - A.y, dd = Math.hypot(ddx, ddy), mn = A.d.r + B.d.r;
            if (dd < mn && dd > 1e-4) { var ps = (mn - dd) * 0.5; move(A, -ddx / dd * ps, -ddy / dd * ps, A.d.r, true); move(B, ddx / dd * ps, ddy / dd * ps, B.d.r, true); }
        }
        if ((input.fire || input.fireOnce) && fire()) input.fireOnce = false;
        updateFlow();
        monsters.forEach(function (m) { updateMonster(m, dt); });
        updateShots(dt);
        pickup();
        var ti = idx(P.x, P.y);
        if (lava[ti]) { lavaT -= dt; if (lavaT <= 0) { lavaT = 0.4; sfx('lava'); hurtPlayer(7); } } else lavaT = 0;
        if (ti === exitIdx && state === 'play') levelDone();
    }

    // ---- screens -------------------------------------------------------------------------------------------------
    function fmtTime(t) { var s = Math.floor(t); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
    function button(label, act, extra) { return '<button type="button" class="czbtn' + (extra ? ' ' + extra : '') + '" data-act="' + act + '">' + label + '</button>'; }
    function showMenu() {
        state = 'menu'; levelDef = null; updateTitle();
        var lv = ''; for (var i = 0; i < unlocked; i++) lv += button('Poziom ' + (i + 1) + ': ' + LEVELS[i].name, 'level' + i, i === unlocked - 1 ? 'main' : '');
        ov.innerHTML = '<div><div class="cztitle">Czeluść</div>' +
            '<div class="czsub">Lewy kciuk: chodzenie · prawy kciuk: obracanie · przycisk OGIEŃ: strzał<br>Pokonaj potwory i wejdź do fioletowego portalu</div>' +
            '<div class="czrow">' + lv + '</div>' + (best ? '<div class="czsub">Rekord: ' + best + '</div>' : '') + '</div>';
        ov.classList.add('show');
    }
    function showDead() {
        state = 'dead'; updateTitle();
        ov.innerHTML = '<div><div class="cztitle">Zginąłeś</div><div class="czrow">' + button('Spróbuj ponownie', 'retry', 'main') + button('Menu gry', 'menu') + '</div></div>';
        ov.classList.add('show');
    }
    function levelDone() {
        sfx('portal'); score += 300; var stats = 'Potwory: ' + kills + '/' + totalMon + ' · czas ' + fmtTime(levelTime) + ' · wynik ' + score;
        var carry = loadoutOf(player);
        if (levelNo + 1 >= LEVELS.length) {
            state = 'win'; var rec = score > best; if (rec) { best = score; try { localStorage.setItem('czelusc_best', String(best)); } catch (e) { } }
            setTimeout(function () { sfx('win'); }, 700);
            ov.innerHTML = '<div><div class="cztitle">Zwycięstwo!</div><div class="czsub">Wydostałeś się z Czeluści.<br>' + stats + (rec ? ' (nowy rekord!)' : ' (rekord: ' + best + ')') + '</div><div class="czrow">' + button('Zagraj od nowa', 'level0', 'main') + button('Menu gry', 'menu') + '</div></div>';
        } else {
            state = 'done'; unlocked = Math.max(unlocked, levelNo + 2); try { localStorage.setItem('czelusc_level', String(unlocked)); } catch (e) { }
            ov.innerHTML = '<div><div class="cztitle">Poziom ukończony!</div><div class="czsub">' + stats + '</div><div class="czrow">' + button('Dalej: ' + LEVELS[levelNo + 1].name, 'next', 'main') + '</div></div>';
            ov._carry = carry;
        }
        updateTitle(); ov.classList.add('show');
    }
    ov.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-act]') : null; if (!b) return;
        initAudio(); var act = b.getAttribute('data-act');
        if (act === 'retry') retryLevel();
        else if (act === 'menu') showMenu();
        else if (act === 'next') startLevel(levelNo + 1, ov._carry);
        else if (act.indexOf('level') === 0) { var n = +act.slice(5); score = 0; startLevel(n, null); }
    });

    // ---- HUD (2D canvas over the 3D view) ----------------------------------------------------------------------------
    var view = { W: 0, H: 0 }, touches = {}, keys = {};
    function ctrl() {                                                         // touch control positions
        var W2 = view.W, H2 = view.H - SB, r = Math.max(52, Math.min(78, H2 * 0.12));
        return { fire: { x: W2 - r - 34, y: H2 - r - 30, r: r }, weap: { x: W2 - 2 * r - 92, y: H2 - r * 0.55 - 24, r: r * 0.55 }, stick: { x: 40 + r * 1.1, y: H2 - r * 1.1 - 30, r: r * 1.1 } };
    }
    var wpnLayer = document.createElement('canvas'), wg = wpnLayer.getContext('2d');
    // first-person weapon in fake perspective: parts are laid out along the line from the bottom of the screen to the crosshair
    // (t = 0 near, 1 at the crosshair) and shrink with distance. Returns where the muzzle flash goes.
    function drawWeapon(g, k, Wv, Hc) {
        var P = player, kick = P.kick, sw = P.swap > 0 ? P.swap * 4 : 0;
        var bx = Math.sin(P.bob * 0.5) * 12 * P.moving, by = Math.abs(Math.cos(P.bob * 0.5)) * 9 * P.moving;
        var ax = Wv / 2 + 120 * k + bx, ay = Hc + 70 * k + by + sw * 220 * k, vx = Wv / 2, vy = Hc * 0.5;
        var ux = vx - ax, uy = vy - ay, L = Math.hypot(ux, uy); ux /= L; uy /= L;
        ax -= ux * kick * 24 * k; ay -= uy * kick * 24 * k;
        var nx = -uy, ny = ux, nang = Math.atan2(ny, nx);
        var KW = 2.5, KT = 0.62;                                              // width and length scale of the gun model
        function sc(t) { return 1 - 0.85 * t; }
        function Q(t, o) { var s = sc(t); return [ax + ux * L * t * KT + nx * o * k * KW * s, ay + uy * L * t * KT + ny * o * k * KW * s]; }
        function grad(a, b, cols) { var gr = g.createLinearGradient(a[0], a[1], b[0], b[1]); cols.forEach(function (c, i) { gr.addColorStop(i / (cols.length - 1), c); }); return gr; }
        function across(t, o0, o1, cols) { return grad(Q(t, o0), Q(t, o1), cols); }
        function shape(pts, fill, line) {
            g.beginPath(); for (var i = 0; i < pts.length; i += 2) { var q = Q(pts[i], pts[i + 1]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); } g.closePath();
            g.fillStyle = fill; g.fill(); if (line !== false) { g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1.5; g.stroke(); }
        }
        function disc(t, o, r, col) { var c = Q(t, o), rr = r * k * KW * sc(t); g.fillStyle = col; g.beginPath(); g.ellipse(c[0], c[1], rr, rr * 0.5, nang, 0, 6.2832); g.fill(); }
        function tube(t0, t1, o, r, cols, cap) { shape([t0, o - r, t1, o - r, t1, o + r, t0, o + r], across((t0 + t1) / 2, o - r, o + r, cols)); if (cap) disc(t1, o, r, cap); }
        var METAL = ['#0c0d10', '#4a5058', '#a0a8b4', '#3a3e46', '#0a0b0d'], GLOVE = ['#24160c', '#6e4c30', '#3a2616'], SLEEVE = ['#141c0e', '#4a6232', '#1e2a14'];
        function glove(t, o, w) {                                              // left hand from the side, fingers wrapped over the top
            shape([t - 0.02, o - w * 0.9, -0.3, o - w * 3.2, -0.3, o - w * 1.2, t - 0.07, o - w * 0.2], across(t - 0.1, o - w * 2.2, o - w * 0.4, SLEEVE));
            shape([t - 0.07, o - w * 1.05, t + 0.07, o - w * 0.95, t + 0.08, o - w * 0.1, t - 0.08, o], across(t, o - w, o, GLOVE));
            for (var i = 0; i < 4; i++) {
                var tt = t - 0.045 + i * 0.03;
                shape([tt, o - w * 0.3, tt, o + w * 0.75, tt + 0.024, o + w * 0.72, tt + 0.024, o - w * 0.3], grad(Q(tt, o), Q(tt + 0.024, o), GLOVE));
            }
        }
        var muzzle = null;
        if (P.w === 0) {                                                        // axe: drawn upright in its own frame and swung with the kick
            g.save(); g.translate(Wv / 2 + 170 * k + bx, Hc + 20 * k + by + sw * 170 * k); g.rotate(-0.3 - kick * 1.25); g.scale(k * 1.1, k * 1.1);
            var wood = g.createLinearGradient(-9, 0, 9, 0); wood.addColorStop(0, '#2a1608'); wood.addColorStop(0.4, '#8a5a2e'); wood.addColorStop(1, '#3a200e');
            g.fillStyle = wood; g.beginPath(); g.moveTo(-10, 60); g.lineTo(-6, -205); g.lineTo(6, -205); g.lineTo(10, 60); g.closePath(); g.fill();
            var steel = g.createLinearGradient(-60, -230, 10, -160); steel.addColorStop(0, '#e8eef4'); steel.addColorStop(0.35, '#8a929c'); steel.addColorStop(1, '#30343a');
            g.fillStyle = steel; g.beginPath(); g.moveTo(8, -214); g.lineTo(-12, -216); g.quadraticCurveTo(-40, -228, -58, -240); g.quadraticCurveTo(-70, -196, -56, -146);
            g.quadraticCurveTo(-36, -166, -12, -170); g.lineTo(8, -168); g.lineTo(28, -192); g.closePath(); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 2; g.stroke();
            g.strokeStyle = '#f4f8fc'; g.lineWidth = 3; g.beginPath(); g.moveTo(-58, -238); g.quadraticCurveTo(-69, -196, -56, -148); g.stroke();
            var gl2 = g.createLinearGradient(-26, 0, 26, 0); gl2.addColorStop(0, '#24160c'); gl2.addColorStop(0.5, '#6e4c30'); gl2.addColorStop(1, '#2a1a10');
            g.fillStyle = gl2; g.beginPath(); g.ellipse(0, 12, 24, 34, 0, 0, 6.2832); g.fill();
            for (var f = 0; f < 4; f++) { g.beginPath(); g.ellipse(-4, -14 + f * 13, 20, 6.5, 0, 0, 6.2832); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.5; g.stroke(); }
            g.restore();
        } else if (P.w === 1) {                                                 // double-barrelled shotgun
            shape([-0.3, -32, 0.16, -22, 0.16, 22, -0.3, 32], across(0, -30, 30, ['#2a1608', '#8a5428', '#3a2210']));
            shape([0.02, -22, 0.2, -19, 0.2, 19, 0.02, 22], across(0.1, -22, 22, METAL));
            shape([0.17, -19.5, 0.44, -17.5, 0.44, 17.5, 0.17, 19.5], across(0.3, -19, 19, ['#2a1608', '#a06830', '#6a3e1a', '#2a1608']));
            tube(0.14, 0.64, -7.5, 7.5, METAL, '#050505'); tube(0.14, 0.64, 7.5, 7.5, METAL, '#050505');
            tube(0.14, 0.63, 0, 1.6, ['#050505', '#3a3a3a', '#050505']);
            disc(0.62, 0, 2.4, '#e0c878');
            glove(0.32, -14, 15);
            muzzle = Q(0.66, 0);
        } else if (P.w === 2) {                                                 // nailgun with a spinning barrel cluster
            shape([-0.3, -36, 0.3, -24, 0.3, 24, -0.3, 36], across(0.05, -34, 34, METAL));
            for (var r = 0; r < 4; r++) { var t = 0.03 + r * 0.06; shape([t, -28 + r * 1.2, t + 0.022, -28 + r * 1.2, t + 0.022, 28 - r * 1.2, t, 28 - r * 1.2], '#16181c', false); }
            tube(-0.3, 0.3, 0, 6, ['#20242a', '#9aa2ae', '#20242a']);
            var spin = clock * (kick > 0 ? 30 : 3), bl = [];
            for (var b = 0; b < 4; b++) { var an = spin + b * 1.5708; bl.push({ o: Math.cos(an) * 10, d: Math.sin(an) }); }
            bl.sort(function (p, q) { return p.d - q.d; }).forEach(function (q) { tube(0.3, 0.62, q.o, 4.4, q.d > 0 ? METAL : ['#060708', '#2a2e34', '#060708'], '#050505'); });
            tube(0.3, 0.335, 0, 15.5, METAL); tube(0.575, 0.6, 0, 15, METAL);
            glove(0.2, -24, 16);
            muzzle = Q(0.64, 0);
        } else {                                                                // rocket launcher
            tube(-0.3, 0.56, 0, 27, ['#10140a', '#4a5a2a', '#9aaa62', '#3a4a20', '#0c1008']);
            tube(0.08, 0.11, 0, 27.6, ['#0a0c06', '#3a4020', '#0a0c06']); tube(0.36, 0.39, 0, 27.6, ['#0a0c06', '#3a4020', '#0a0c06']);
            tube(0.5, 0.56, 0, 27.8, ['#3a0a06', '#d03a24', '#3a0a06']);
            disc(0.56, 0, 27, '#2a2a20'); disc(0.56, 0, 21, '#050505'); if (P.ammo.rockets > 0) disc(0.53, 0, 9, '#b02a1a');
            shape([0.15, -26, 0.3, -26, 0.3, -36, 0.15, -36], across(0.22, -36, -26, METAL));
            glove(0.24, -24, 18);
            muzzle = Q(0.58, 0);
        }
        return muzzle && kick > 0.55 ? { x: muzzle[0], y: muzzle[1], r: 60 * k } : null;
    }
    function drawMuzzle(g, m) {
        var gr = g.createRadialGradient(m.x, m.y, 2, m.x, m.y, m.r);
        gr.addColorStop(0, 'rgba(255,252,220,1)'); gr.addColorStop(0.3, 'rgba(255,190,70,0.9)'); gr.addColorStop(1, 'rgba(255,90,0,0)');
        g.fillStyle = gr; g.beginPath();
        for (var i = 0; i < 16; i++) { var a = i * 0.3927 + clock * 7, rr = m.r * (i % 2 ? 0.45 : 1); g.lineTo(m.x + Math.cos(a) * rr, m.y + Math.sin(a) * rr * 0.75); }
        g.closePath(); g.fill();
    }
    function bigNum(g, x, y, val, col) { g.font = 'bold 40px Roboto, sans-serif'; g.fillStyle = '#000'; g.fillText(String(val), x + 2, y + 2); g.fillStyle = col; g.fillText(String(val), x, y); }
    function atlasIcon(g, cell, x, y, w, h) {                                 // item sprites sit in the lower half of their cell
        var cs = ART.CS, sx = (cell % 8) * cs, sy = Math.floor(cell / 8) * cs;
        g.drawImage(spriteAtlas, sx + 8, sy + 56, cs - 16, cs - 60, x, y, w, h);
    }
    function drawHud() {
        var g = hg, Wv = view.W, Hv = view.H; if (!Wv) return;
        g.clearRect(0, 0, Wv, Hv);
        if (!player || !levelDef) return;
        var k = Math.min(Wv, Hv - SB) / 600, P = player, Hc = Hv - SB;
        if (P.hp > 0) {
            if (wpnLayer.width !== Wv || wpnLayer.height !== Hc) { wpnLayer.width = Wv; wpnLayer.height = Hc; }
            wg.clearRect(0, 0, Wv, Hc);
            var mz = drawWeapon(wg, k, Wv, Hc);
            var lt = Math.min(1, Math.max(0.32, tileLight[idx(P.x, P.y)] * 0.9 + (flashes.length ? 0.35 : 0)));   // the gun is lit like the spot you stand in
            if (lt < 0.98) { wg.save(); wg.globalCompositeOperation = 'source-atop'; wg.fillStyle = 'rgba(0,0,0,' + (1 - lt).toFixed(3) + ')'; wg.fillRect(0, 0, Wv, Hc); wg.restore(); }
            g.drawImage(wpnLayer, 0, 0);
            if (mz) drawMuzzle(g, mz);
        }
        // crosshair
        g.strokeStyle = 'rgba(255,240,200,0.75)'; g.lineWidth = 2; var cx = Wv / 2, cy = Hc / 2;
        g.beginPath(); g.moveTo(cx - 10, cy); g.lineTo(cx - 4, cy); g.moveTo(cx + 4, cy); g.lineTo(cx + 10, cy); g.moveTo(cx, cy - 10); g.lineTo(cx, cy - 4); g.moveTo(cx, cy + 4); g.lineTo(cx, cy + 10); g.stroke();
        if (redFlash > 0) { g.fillStyle = 'rgba(200,0,0,' + redFlash.toFixed(3) + ')'; g.fillRect(0, 0, Wv, Hv); }
        if (goldFlash > 0) { g.fillStyle = 'rgba(255,210,90,' + (goldFlash * 0.5).toFixed(3) + ')'; g.fillRect(0, 0, Wv, Hv); }
        if (lava[idx(P.x, P.y)]) { g.fillStyle = 'rgba(255,90,0,0.18)'; g.fillRect(0, 0, Wv, Hv); }
        // status bar, Quake style: weapon slots on top; armour, the hero's face with health, and ammo below
        var y0 = Hc, sg = g.createLinearGradient(0, y0, 0, Hv); sg.addColorStop(0, '#4e3a26'); sg.addColorStop(1, '#2a1e14');
        g.fillStyle = sg; g.fillRect(0, y0, Wv, SB); g.fillStyle = '#7a5e40'; g.fillRect(0, y0, Wv, 2); g.fillStyle = '#1a120a'; g.fillRect(0, y0 + 2, Wv, 1);
        var slotW = 92, sx0 = Wv / 2 - slotW * 2;
        for (var i = 0; i < 4; i++) {
            var x = sx0 + i * slotW, on = i === P.w;
            g.fillStyle = on ? '#7a5a30' : '#2a1e14'; g.fillRect(x + 3, y0 + 6, slotW - 6, 27); g.strokeStyle = on ? '#e8c070' : '#5a4430'; g.lineWidth = 1.5; g.strokeRect(x + 3.5, y0 + 6.5, slotW - 7, 26);
            g.drawImage(ART.weaponIcon(i, P.has[i] ? (on ? '#fff0b8' : '#c8a060') : '#463626'), x + 12, y0 + 7, 72, 26);
            g.fillStyle = P.has[i] ? '#e8c070' : '#5a4430'; g.font = 'bold 12px Roboto, sans-serif'; g.textAlign = 'left'; g.fillText(String(i + 1), x + 7, y0 + 18);
        }
        g.font = 'bold 15px Roboto, sans-serif'; g.fillStyle = '#c9a26a';
        if (Wv >= 900) {
            g.textAlign = 'right'; g.fillText('Potwory ' + kills + '/' + totalMon, sx0 - 14, y0 + 18); g.fillText('Czas ' + fmtTime(levelTime), sx0 - 14, y0 + 35);
            g.textAlign = 'left'; var ax2 = sx0 + slotW * 4 + 14;
            g.fillText('Naboje ' + P.ammo.shells, ax2, y0 + 18); g.fillText('Gwoździe ' + P.ammo.nails + '   Rakiety ' + P.ammo.rockets, ax2, y0 + 35);
        }
        var my = y0 + 36, fs = SB - 38, base = Hv - 12, w = WEAPONS[P.w];
        g.textAlign = 'left';
        atlasIcon(g, S.ARMOR, Wv / 2 - 270, my + 2, 62, 46); bigNum(g, Wv / 2 - 200, base, P.armor, '#a0d070');
        var lv = P.hp > 80 ? 0 : P.hp > 60 ? 1 : P.hp > 40 ? 2 : P.hp > 20 ? 3 : 4, mood = P.hp <= 0 ? 'dead' : face.pain > 0 ? 'pain' : face.grin > 0 ? 'grin' : 'n';
        g.drawImage(ART.face(lv, face.look, mood), Wv / 2 - 64, my, fs, fs);
        bigNum(g, Wv / 2 - 64 + fs + 10, base, P.hp, P.hp > 50 ? '#f0d080' : P.hp > 25 ? '#f0a040' : '#ff4030');
        if (w.ammo) { atlasIcon(g, w.ammo === 'shells' ? S.SHELLS : w.ammo === 'nails' ? S.NAILS : S.ROCKETS, Wv / 2 + 110, my + 2, 62, 46); bigNum(g, Wv / 2 + 180, base, P.ammo[w.ammo], '#f0d080'); }
        else g.drawImage(ART.weaponIcon(0, '#c8a060'), Wv / 2 + 110, my + 8, 80, 30);
        // touch controls
        var C = ctrl(), stick = null, firing = false;
        Object.keys(touches).forEach(function (id) { var t = touches[id]; if (t.role === 'move') stick = t; if (t.role === 'fire') firing = true; });
        g.lineWidth = 3;
        if (stick) {
            g.fillStyle = 'rgba(255,255,255,0.08)'; g.strokeStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(stick.ox, stick.oy, C.stick.r, 0, 6.28); g.fill(); g.stroke();
            var jx = stick.x - stick.ox, jy = stick.y - stick.oy, jl = Math.hypot(jx, jy), lim = C.stick.r * 0.7; if (jl > lim) { jx *= lim / jl; jy *= lim / jl; }
            g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(stick.ox + jx, stick.oy + jy, C.stick.r * 0.42, 0, 6.28); g.fill();
        } else {
            g.strokeStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(C.stick.x, C.stick.y, C.stick.r, 0, 6.28); g.stroke();
            g.fillStyle = 'rgba(255,255,255,0.4)'; g.font = 'bold 16px Roboto, sans-serif'; g.textAlign = 'center'; g.fillText('RUCH', C.stick.x, C.stick.y + 6);
        }
        g.textAlign = 'center';
        g.fillStyle = firing ? 'rgba(230,60,30,0.65)' : 'rgba(200,40,20,0.4)'; g.strokeStyle = 'rgba(255,200,170,0.55)';
        g.beginPath(); g.arc(C.fire.x, C.fire.y, C.fire.r, 0, 6.28); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,240,220,0.9)'; g.font = 'bold ' + Math.round(C.fire.r * 0.32) + 'px Roboto, sans-serif'; g.fillText('OGIEŃ', C.fire.x, C.fire.y + C.fire.r * 0.11);
        g.fillStyle = 'rgba(60,70,90,0.5)'; g.strokeStyle = 'rgba(200,210,230,0.5)';
        g.beginPath(); g.arc(C.weap.x, C.weap.y, C.weap.r, 0, 6.28); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = 'bold 15px Roboto, sans-serif'; g.fillText('BROŃ', C.weap.x, C.weap.y + 5);
        if (msg) { g.globalAlpha = Math.min(1, msg.t * 2); g.font = 'bold 30px Roboto, sans-serif'; g.fillStyle = '#000'; g.fillText(msg.text, Wv / 2 + 2, 62); g.fillStyle = '#ffe0a0'; g.fillText(msg.text, Wv / 2, 60); g.globalAlpha = 1; }
        g.textAlign = 'left';
    }

    // ---- input ---------------------------------------------------------------------------------------------------
    var LOOK = 0.0062;
    function resetInput() { touches = {}; input.fire = false; input.fireOnce = false; syncInput(); }
    function syncInput() {
        var fwd = 0, str = 0, firing = false, C = ctrl();
        Object.keys(touches).forEach(function (id) {
            var t = touches[id];
            if (t.role === 'move') { var lim = C.stick.r * 0.7; fwd = Math.max(-1, Math.min(1, -(t.y - t.oy) / lim)); str = Math.max(-1, Math.min(1, (t.x - t.ox) / lim)); }
            if (t.role === 'fire') firing = true;
        });
        if (keys.w || keys.arrowup) fwd = 1; if (keys.s || keys.arrowdown) fwd = -1;
        if (keys.a) str = -1; if (keys.d) str = 1;
        input.fwd = fwd; input.str = str; input.fire = firing || !!keys[' '] || !!keys.control;
        input.turn = ((keys.arrowright || keys.e) ? 2.6 : 0) - ((keys.arrowleft || keys.q) ? 2.6 : 0);
    }
    function pt(e) { var r = hud.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    hud.addEventListener('pointerdown', function (e) {
        e.preventDefault(); initAudio(); if (state !== 'play') return;
        var p = pt(e), C = ctrl();
        if (Math.hypot(p.x - C.weap.x, p.y - C.weap.y) < C.weap.r + 12) { cycleWeapon(); return; }
        if (Math.hypot(p.x - C.fire.x, p.y - C.fire.y) < C.fire.r + 16) touches[e.pointerId] = { role: 'fire', x: p.x, y: p.y };
        else if (p.x < view.W * 0.42) touches[e.pointerId] = { role: 'move', ox: p.x, oy: p.y, x: p.x, y: p.y };
        else touches[e.pointerId] = { role: 'look', x: p.x, y: p.y, sx: p.x, sy: p.y, t0: performance.now() };
        if (hud.setPointerCapture) try { hud.setPointerCapture(e.pointerId); } catch (er) { }
        syncInput();
    });
    hud.addEventListener('pointermove', function (e) {
        var t = touches[e.pointerId]; if (!t) return;
        var p = pt(e);
        if ((t.role === 'look' || t.role === 'fire') && player) player.a += (p.x - t.x) * LOOK;
        t.x = p.x; t.y = p.y; syncInput();
    });
    function up(e) {
        var t = touches[e.pointerId]; if (!t) return;
        if (t.role === 'look' && performance.now() - t.t0 < 260 && Math.hypot(t.x - t.sx, t.y - t.sy) < 14) input.fireOnce = true;   // quick tap shoots
        delete touches[e.pointerId]; syncInput();
    }
    hud.addEventListener('pointerup', up); hud.addEventListener('pointercancel', up);
    window.addEventListener('keydown', function (e) {
        var k = e.key.toLowerCase(); initAudio();
        if (state === 'play' && k >= '1' && k <= '4') { var w = +k - 1; if (player.has[w]) selectWeapon(w); e.preventDefault(); return; }
        if (['w', 'a', 's', 'd', 'q', 'e', ' ', 'control', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) < 0) return;
        keys[k] = true; syncInput(); e.preventDefault();
    });
    window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; syncInput(); });
    window.addEventListener('blur', function () { keys = {}; resetInput(); });

    // ---- main loop -----------------------------------------------------------------------------------------------
    function layout() {
        var Wv = area.clientWidth, Hv = area.clientHeight; view.W = Wv; view.H = Hv;
        var scale = Math.min(1, window.devicePixelRatio || 1);               // 1 px per CSS px is plenty and keeps slow tablets fluid
        cv.width = Math.round(Wv * scale); cv.height = Math.round((Hv - SB) * scale); cv.style.width = Wv + 'px'; cv.style.height = (Hv - SB) + 'px';
        hud.width = Wv; hud.height = Hv; hud.style.width = Wv + 'px'; hud.style.height = Hv + 'px';
    }
    function frame(t) {
        var dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
        if (!document.hidden) {
            if (state === 'play' || state === 'dying') update(dt); else clock += dt;
            if (player && levelDef) render();
            drawHud();
        }
        requestAnimationFrame(frame);
    }

    if (!gl) { ov.innerHTML = '<div>Czeluść<br><span style="font-size:24px;font-weight:normal">To urządzenie nie obsługuje grafiki 3D (WebGL).</span></div>'; ov.classList.add('show'); return; }
    try { initGL(); } catch (err) { ov.innerHTML = '<div>Czeluść<br><span style="font-size:22px;font-weight:normal">Błąd grafiki 3D: ' + String(err.message || err).replace(/</g, '&lt;') + '</span></div>'; ov.classList.add('show'); return; }
    KioskBar.addButton('Menu gry', function () { initAudio(); showMenu(); });
    KioskBar.addButton(muteLabel(), toggleMute, function (b) { muteBtn = b; });
    window.addEventListener('resize', layout);
    window.addEventListener('load', updateTitle);
    window.CZELUSC = {                                                        // test hooks
        state: function () { return { state: state, level: levelNo, hp: player && player.hp, armor: player && player.armor, w: player && player.w, ammo: player && player.ammo, kills: kills, total: totalMon, score: score, x: player && player.x, y: player && player.y, a: player && player.a }; },
        start: function (n) { score = 0; startLevel(n || 0, null); }, update: update, input: input, player: function () { return player; }, monsters: function () { return monsters; },
        sounds: function () { return { muted: muted, log: soundLog.slice() }; }, god: function () { player.hp = 1e6; }, fire: fire, levelDone: levelDone, items: function () { return items; }
    };
    layout(); showMenu(); requestAnimationFrame(frame);
})();
