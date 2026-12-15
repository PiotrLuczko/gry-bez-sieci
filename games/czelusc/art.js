// Czeluść: every texture and sprite is drawn here in code (no image files). Exposes window.CZ_ART.
// World atlas: 256x256, 4x4 cells of 64 px. Sprite atlas: 1024x1024, 8x8 cells of 128 px (feet on the bottom edge).
(function () {
    'use strict';
    function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    var rnd = mulberry32(1337);
    function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    function clamp(v) { return v < 0 ? 0 : v > 255 ? 255 : v; }
    function lerp(a, b, t) { return a + (b - a) * t; }

    // ---- periodic value noise, so every texture tiles seamlessly -----------------------------------------------
    function makeNoise(n) {
        var L = []; for (var i = 0; i < n * n; i++) L.push(rnd());
        function g(i, j) { return L[((j % n + n) % n) * n + ((i % n + n) % n)]; }
        return function (x, y) {                                                // x, y in [0, 1)
            var fx = x * n, fy = y * n, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
            tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
            return lerp(lerp(g(ix, iy), g(ix + 1, iy), tx), lerp(g(ix, iy + 1), g(ix + 1, iy + 1), tx), ty);
        };
    }
    var N4 = makeNoise(4), N8 = makeNoise(8), N16 = makeNoise(16), N32 = makeNoise(32);
    function fbm(x, y) { return N4(x, y) * 0.4 + N8(x, y) * 0.3 + N16(x, y) * 0.2 + N32(x, y) * 0.1; }
    function hash(a, b) { var h = Math.imul(a * 374761393 + b * 668265263, 1274126177); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; }

    // ---- world textures --------------------------------------------------------------------------------------------
    var T = { STONE: 0, METAL: 1, FLOOR: 2, CEIL: 3, LAVA: 4, PORTAL: 5, MOSS: 6, GRATE: 7, BRICK: 8 };
    var TEX_PAINT = {
        STONE: function (x, y, u, v) {                                          // brown blocks with mortar and bevels
            var row = Math.floor(y / 16), off = (row % 2) * 16, bx = Math.floor((x + off) / 32) % 2, ly = y % 16, lx = (x + off) % 32;
            var n = fbm(u, v), k = 0.75 + hash(row, bx) * 0.35, w = (rnd() - 0.5) * 18;
            if (ly < 2 || lx < 2) return [38 + w * 0.5, 30 + w * 0.5, 24];
            var c = [104 * k * (0.7 + n * 0.6) + w, 82 * k * (0.7 + n * 0.6) + w, 58 * k * (0.7 + n * 0.6) + w];
            if (ly === 2 || lx === 2) c = c.map(function (q) { return q * 1.25; });
            if (ly === 15 || lx === 31) c = c.map(function (q) { return q * 0.7; });
            return c;
        },
        METAL: function (x, y, u, v) {                                          // riveted panels with rust
            var lx = x % 32, ly = y % 32, n = fbm(u + 0.3, v), rust = Math.max(0, N16(u, v + 0.5) - 0.55) * 3, w = (rnd() - 0.5) * 12;
            if (lx === 0 || ly === 0) return [30, 32, 36];
            if (lx === 31 || ly === 31) return [50, 54, 60];
            var rv = (lx - 4) * (lx - 4) + (ly - 4) * (ly - 4) < 4 || (lx - 27) * (lx - 27) + (ly - 4) * (ly - 4) < 4 || (lx - 4) * (lx - 4) + (ly - 27) * (ly - 27) < 4 || (lx - 27) * (lx - 27) + (ly - 27) * (ly - 27) < 4;
            if (rv) return [150, 150, 140];
            var b = 70 + n * 40 + w;
            return [lerp(b, 120, rust), lerp(b + 4, 62, rust), lerp(b + 12, 30, rust)];
        },
        FLOOR: function (x, y, u, v) {                                          // big stone slabs with cracks
            var lx = x % 32, ly = y % 32, n = fbm(u, v + 0.2), w = (rnd() - 0.5) * 14, k = 0.8 + hash(Math.floor(x / 32), Math.floor(y / 32) + 7) * 0.3;
            if (lx === 0 || ly === 0) return [34, 30, 26];
            var crack = Math.abs(N8(u * 1.0 + 0.1, v) - 0.5) < 0.012;
            var b = (64 + n * 46) * k + w;
            if (crack) b *= 0.55;
            return [b * 1.05, b * 0.95, b * 0.82];
        },
        CEIL: function (x, y, u, v) {                                           // dark wooden planks
            var plank = Math.floor(y / 8), ly = y % 8, n = N32(u * 0.25 + hash(plank, 3), v) * 0.6 + N16(u, v) * 0.4, w = (rnd() - 0.5) * 10;
            if (ly === 0) return [18, 13, 10];
            var b = 46 + n * 26 + w + hash(plank, 1) * 12;
            return [b, b * 0.72, b * 0.5];
        },
        LAVA: function (x, y, u, v) {
            var n = fbm(u, v), m = N8(u + 0.5, v + 0.5), t = Math.min(1, Math.max(0, (n * 0.7 + m * 0.5) * 1.4 - 0.25));
            return [200 + t * 55, 50 + t * 170, 10 + t * t * 90];
        },
        PORTAL: function (x, y, u, v) {
            var n = fbm(u, v), t = Math.sin(n * 18) * 0.5 + 0.5;
            return [90 + t * 120, 30 + t * 60, 160 + t * 95];
        },
        MOSS: function (x, y, u, v) {
            var c = TEX_PAINT.STONE(x, y, u, v), m = Math.max(0, N16(u + 0.7, v) * 0.7 + N8(u, v + 0.3) * 0.5 - 0.55) * 2.2;
            return [lerp(c[0], 52, m), lerp(c[1], 90, m), lerp(c[2], 34, m)];
        },
        GRATE: function (x, y, u, v) {                                          // metal floor grating
            var lx = x % 8, ly = y % 8, n = fbm(u, v), w = (rnd() - 0.5) * 10;
            if (lx < 2 || ly < 2) { var b = 80 + n * 40 + w; return [b, b, b * 1.05]; }
            return [16 + n * 10, 14 + n * 8, 12];
        },
        BRICK: function (x, y, u, v) {                                          // small dark red bricks
            var row = Math.floor(y / 8), off = (row % 2) * 8, lx = (x + off) % 16, ly = y % 8, n = fbm(u, v), w = (rnd() - 0.5) * 16;
            if (lx === 0 || ly === 0) return [30, 24, 22];
            var k = 0.8 + hash(Math.floor((x + off) / 16), row) * 0.4;
            return [(92 + n * 40) * k + w, (40 + n * 20) * k + w * 0.5, (32 + n * 14) * k];
        }
    };
    function makeTextures() {
        var c = canvas(256, 256), g = c.getContext('2d'), img = g.createImageData(256, 256), d = img.data;
        Object.keys(T).forEach(function (name) {
            var cell = T[name], cx = (cell % 4) * 64, cy = Math.floor(cell / 4) * 64, f = TEX_PAINT[name];
            for (var y = 0; y < 64; y++) for (var x = 0; x < 64; x++) {
                var col = f(x, y, x / 64, y / 64), i = ((cy + y) * 256 + cx + x) * 4;
                d[i] = clamp(col[0]); d[i + 1] = clamp(col[1]); d[i + 2] = clamp(col[2]); d[i + 3] = 255;
            }
        });
        g.putImageData(img, 0, 0);
        return c;
    }

    // ---- sprites -----------------------------------------------------------------------------------------------
    // 128 px cells. Monster rows: 0 upiór, 1 ogar, 2 ogr, 3 bestia; frames: 0-1 walk seen from the front, 2 attack,
    // 3 pain, 4 falling, 5 corpse, 6-7 walk seen from the side (facing right; mirrored when walking left).
    var CS = 128;
    var S = {
        HEALTH: 32, SHELLS: 33, NAILS: 34, ROCKETS: 35, ARMOR: 36, NAILGUN: 37, RLAUNCH: 38,
        TORCH: 40, FIRE: 42, NAIL: 43, ROCKET: 44, EXPLO: 45, SPARK: 48, SMOKE: 49, ICHOR: 50, BOLT: 51, PORTAL: 52
    };
    function ell(g, x, y, rx, ry, col) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 6.2832); g.fill(); }
    function poly(g, pts, col) { g.fillStyle = col; g.beginPath(); g.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); }
    var INK = 'rgba(14,8,4,0.9)';
    function smoothPath(g, p) {                                                 // closed Catmull-Rom spline through the points
        var n = p.length / 2; g.beginPath();
        for (var i = 0; i < n; i++) {
            var i0 = (i - 1 + n) % n, i2 = (i + 1) % n, i3 = (i + 2) % n, x1 = p[i * 2], y1 = p[i * 2 + 1], x2 = p[i2 * 2], y2 = p[i2 * 2 + 1];
            if (i === 0) g.moveTo(x1, y1);
            g.bezierCurveTo(x1 + (x2 - p[i0 * 2]) / 6, y1 + (y2 - p[i0 * 2 + 1]) / 6, x2 - (p[i3 * 2] - x1) / 6, y2 - (p[i3 * 2 + 1] - y1) / 6, x2, y2);
        }
        g.closePath();
    }
    function blob(g, p, fill, lw) { smoothPath(g, p); g.fillStyle = fill; g.fill(); if (lw !== 0) { g.strokeStyle = INK; g.lineWidth = lw || 2; g.lineJoin = 'round'; g.stroke(); } }
    function lin(g, x0, y0, x1, y1, cols) { var gr = g.createLinearGradient(x0, y0, x1, y1); cols.forEach(function (c, i) { gr.addColorStop(i / (cols.length - 1), c); }); return gr; }
    function rad(g, x, y, r, c0, c1) { var gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r); gr.addColorStop(0, c0); gr.addColorStop(1, c1); return gr; }
    function seg(g, x0, y0, x1, y1, w0, w1, pal) {                             // tapered limb with round ends, shaded like a cylinder
        var a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a), H = Math.PI / 2;
        g.beginPath(); g.moveTo(x0 + nx * w0, y0 + ny * w0); g.lineTo(x1 + nx * w1, y1 + ny * w1);
        g.arc(x1, y1, w1, a + H, a - H, true); g.lineTo(x0 - nx * w0, y0 - ny * w0); g.arc(x0, y0, w0, a - H, a + H, true); g.closePath();
        var mx = (x0 + x1) / 2, my = (y0 + y1) / 2, w = (w0 + w1) / 2, ls = (nx * -0.6 + ny * -0.8) > 0 ? 1 : -1;
        g.fillStyle = lin(g, mx + nx * w * ls, my + ny * w * ls, mx - nx * w * ls, my - ny * w * ls, [pal.l, pal.b, pal.d]);
        g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    }
    function claws(g, x, y, ang, len, n, col) {
        g.strokeStyle = col || '#1a120c'; g.lineWidth = 2.2; g.lineCap = 'round';
        for (var i = 0; i < n; i++) {
            var a = ang + (i - (n - 1) / 2) * 0.38; g.beginPath(); g.moveTo(x, y);
            g.quadraticCurveTo(x + Math.cos(a) * len * 0.7, y + Math.sin(a) * len * 0.7, x + Math.cos(a + 0.35) * len, y + Math.sin(a + 0.35) * len); g.stroke();
        }
    }
    function glowEye(g, x, y, r, col) {
        var gr = g.createRadialGradient(x, y, 0, x, y, r * 2); gr.addColorStop(0, '#fff6c0'); gr.addColorStop(0.45, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 2, 0, 6.2832); g.fill();
    }
    function teeth(g, x0, x1, y, h, n) {                                       // h < 0: lower teeth pointing up
        g.fillStyle = '#efe6c8';
        for (var i = 0; i < n; i++) { var x = x0 + (x1 - x0) * (i + 0.5) / n, w = (x1 - x0) / n * 0.42; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x, y + h); g.lineTo(x + w, y); g.closePath(); g.fill(); }
    }
    function fur(g, cx, cy, rx, ry, n, col) {
        g.strokeStyle = col; g.lineWidth = 1.2; g.lineCap = 'round';
        for (var i = 0; i < n; i++) {
            var a = rnd() * 6.2832, r = Math.sqrt(rnd()), x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y + 3 + rnd() * 3); g.stroke();
        }
    }
    function foot(g, x, y, dir, col) { if (dir) blob(g, [x - 6 * dir, y - 4, x + 3 * dir, y - 5, x + 10 * dir, y - 1, x + 9 * dir, y + 2, x - 6 * dir, y + 2], col, 1.5); else blob(g, [x - 7, y - 3, x, y - 5, x + 7, y - 3, x + 6, y + 2, x - 6, y + 2], col, 1.5); }

    var P = {
        zN: { l: '#b5c49a', b: '#829170', d: '#48543a' }, zF: { l: '#8a9776', b: '#64705a', d: '#363e2c' },
        dN: { l: '#7a5a3e', b: '#4a3322', d: '#22160e' }, dF: { l: '#5a4230', b: '#36261a', d: '#160e08' }, dT: { l: '#c89a62', b: '#9a6838', d: '#5a3a1e' },
        oN: { l: '#d2b488', b: '#9e8058', d: '#5a4430' }, oF: { l: '#a68c64', b: '#7a6242', d: '#40301e' }, oP: { l: '#5e4e3e', b: '#40342a', d: '#1e1810' },
        bN: { l: '#fdfaf0', b: '#d8d2c2', d: '#8e8878' }, bF: { l: '#d8d2c2', b: '#b0aa98', d: '#6c6658' }
    };
    var CLOTH = '#4e3828';

    // -- upiór: gaunt, rotting zombie
    function upiorFront(g, f) {
        var N = P.zN, lk = f === 0 ? 7 : 0, rk = f === 1 ? 7 : 0, sw = f === 1 ? -5 : 5;
        seg(g, 55, 80, 51, 102 - lk, 8, 6, N); seg(g, 51, 102 - lk, 52, 120 - lk, 6, 4.5, N); foot(g, 51, 123 - lk, 0, N.d);
        seg(g, 73, 80, 77, 102 - rk, 8, 6, N); seg(g, 77, 102 - rk, 76, 120 - rk, 6, 4.5, N); foot(g, 77, 123 - rk, 0, N.d);
        blob(g, [45, 72, 64, 70, 83, 72, 87, 86, 80, 90, 74, 97, 66, 90, 58, 98, 50, 90, 42, 88], lin(g, 0, 70, 0, 96, ['#5e4430', '#3a281a']));
        blob(g, [36, 42, 50, 37, 64, 39, 78, 37, 92, 42, 88, 58, 81, 75, 64, 78, 47, 75, 40, 58], rad(g, 58, 50, 38, N.l, N.d));
        g.strokeStyle = 'rgba(40,48,30,0.8)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(64, 44); g.lineTo(64, 62); g.stroke();
        for (var i = 0; i < 4; i++) { g.beginPath(); g.arc(64, 42 + i * 5, 13, 1.95, 2.85); g.stroke(); g.beginPath(); g.arc(64, 42 + i * 5, 13, 0.29, 1.19); g.stroke(); }
        ell(g, 64, 69, 9, 4, 'rgba(50,60,36,0.6)'); ell(g, 76, 56, 4, 3, 'rgba(90,40,30,0.55)');
        function hand(x, y, a) { ell(g, x, y, 5.5, 5, N.b); claws(g, x + Math.cos(a) * 3, y + Math.sin(a) * 3, a, 8, 3); }
        if (f === 2) {
            seg(g, 40, 45, 26, 26, 7, 6, N); seg(g, 26, 26, 31, 9, 6, 5, N); hand(31, 7, -1.57);
            seg(g, 88, 45, 102, 26, 7, 6, N); seg(g, 102, 26, 97, 9, 6, 5, N); hand(97, 7, -1.57);
        } else {
            seg(g, 40, 45, 30, 64, 7, 6, N); seg(g, 30, 64, 32, 84 + sw, 6, 5, N); hand(32, 88 + sw, 1.57);
            seg(g, 88, 45, 98, 64, 7, 6, N); seg(g, 98, 64, 96, 84 - sw, 6, 5, N); hand(96, 88 - sw, 1.57);
        }
        blob(g, [55, 14, 64, 9, 73, 14, 76, 24, 72, 35, 64, 39, 56, 35, 52, 24], rad(g, 60, 18, 22, N.l, N.d));
        g.strokeStyle = '#26281a'; g.lineWidth = 1.5; [[58, 12, 53, 22], [63, 10, 62, 17], [69, 12, 74, 21]].forEach(function (l) { g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); });
        ell(g, 59, 23, 4.2, 3.4, '#1a1008'); ell(g, 69, 23, 4.2, 3.4, '#1a1008'); glowEye(g, 59, 23, 1.6, '#ff3a10'); glowEye(g, 69, 23, 1.6, '#ff3a10');
        poly(g, [64, 25, 62, 30, 66, 30], '#2a1a10');
        var mo = f === 2 ? 5 : 3; ell(g, 64, 33.5, 5.5, mo, '#1e0806'); teeth(g, 59.5, 68.5, 33.5 - mo + 0.4, 2.2, 5);
    }
    function upiorSide(g, s) {
        var N = P.zN, F = P.zF;
        seg(g, 62, 80, 60 - s * 9, 101, 7.5, 6, F); seg(g, 60 - s * 9, 101, 60 - s * 13, 120, 6, 4.5, F); foot(g, 60 - s * 13, 123, 1, F.d);
        seg(g, 70, 44, 84, 54, 6.5, 5.5, F); seg(g, 84, 54, 99, 56 + s * 3, 5.5, 4.5, F); claws(g, 101, 56 + s * 3, 0.1, 8, 3);
        blob(g, [52, 72, 66, 70, 76, 74, 75, 88, 66, 95, 58, 88, 50, 93], lin(g, 0, 70, 0, 96, ['#5e4430', '#3a281a']));
        blob(g, [50, 76, 70, 78, 76, 62, 82, 46, 74, 36, 60, 40, 52, 56], rad(g, 70, 46, 34, N.l, N.d));
        g.strokeStyle = 'rgba(40,48,30,0.8)'; g.lineWidth = 1.5;
        for (var i = 0; i < 3; i++) { g.beginPath(); g.arc(60, 50 + i * 6, 14, -0.3, 0.6); g.stroke(); }
        seg(g, 64, 80, 64 + s * 9, 101, 8, 6, N); seg(g, 64 + s * 9, 101, 64 + s * 13, 120, 6, 4.5, N); foot(g, 64 + s * 13, 123, 1, N.d);
        blob(g, [76, 22, 86, 17, 95, 22, 98, 31, 95, 39, 86, 41, 79, 36, 75, 29], rad(g, 84, 25, 20, N.l, N.d));
        ell(g, 81, 29, 2.2, 3.5, N.d); ell(g, 90, 26, 3.8, 3.2, '#1a1008'); glowEye(g, 90.5, 26, 1.5, '#ff3a10');
        ell(g, 94, 36, 4, 2.6, '#1e0806'); teeth(g, 91, 97, 34, 2, 3);
        seg(g, 68, 46, 83, 60, 7, 6, N); seg(g, 83, 60, 100, 62 - s * 3, 6, 5, N); ell(g, 101, 62 - s * 3, 5, 4.5, N.b); claws(g, 104, 62 - s * 3, 0.15, 8, 3);
    }

    // -- ogar: demonic hound (rottweiler-like)
    function ogarFront(g, f) {
        var N = P.dN, F = P.dF, T = P.dT, a = f === 0 ? 6 : 0, b = f === 1 ? 6 : 0;
        blob(g, [44, 68, 64, 62, 84, 68, 88, 86, 64, 92, 40, 86], F.b);
        seg(g, 46, 88, 44, 121, 6, 4, F); seg(g, 82, 88, 84, 121, 6, 4, F);
        blob(g, [38, 64, 64, 58, 90, 64, 88, 88, 76, 98, 64, 100, 52, 98, 40, 88], rad(g, 58, 72, 36, N.l, N.d));
        blob(g, [54, 78, 64, 74, 74, 78, 70, 94, 64, 98, 58, 94], T.b, 0);
        seg(g, 50, 86, 49, 105 - a, 7, 5, N); seg(g, 49, 105 - a, 50, 120 - a, 5, 4, T); ell(g, 50, 123 - a, 6.5, 3.2, T.d); claws(g, 50, 124 - a, 1.57, 4, 3, '#100a06');
        seg(g, 78, 86, 79, 105 - b, 7, 5, N); seg(g, 79, 105 - b, 78, 120 - b, 5, 4, T); ell(g, 78, 123 - b, 6.5, 3.2, T.d); claws(g, 78, 124 - b, 1.57, 4, 3, '#100a06');
        blob(g, [47, 42, 40, 14, 60, 32], N.d); blob(g, [81, 42, 88, 14, 68, 32], N.d);
        poly(g, [47, 36, 43, 22, 54, 32], '#6a4030'); poly(g, [81, 36, 85, 22, 74, 32], '#6a4030');
        blob(g, [44, 40, 54, 30, 64, 28, 74, 30, 84, 40, 84, 54, 76, 62, 64, 64, 52, 62, 44, 54], rad(g, 60, 38, 28, N.l, N.d));
        blob(g, [52, 52, 64, 48, 76, 52, 78, 64, 70, 73, 64, 75, 58, 73, 50, 64], rad(g, 62, 56, 18, T.l, T.d));
        poly(g, [47, 39, 60, 43, 60, 46, 47, 43], '#140c06'); poly(g, [81, 39, 68, 43, 68, 46, 81, 43], '#140c06');
        glowEye(g, 55, 46, 2.2, '#ff2a08'); glowEye(g, 73, 46, 2.2, '#ff2a08');
        ell(g, 64, 55, 6, 4, '#0a0604'); ell(g, 62, 53.8, 1.8, 1, '#7a6a60');
        if (f === 2) { ell(g, 64, 70, 10, 8, '#3a0806'); ell(g, 64, 73, 6, 4, '#8a1a14'); teeth(g, 55, 73, 63, 4.5, 6); teeth(g, 56, 72, 77.5, -4.5, 5); }
        else {
            g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(64, 59); g.lineTo(64, 64); g.moveTo(55, 65); g.quadraticCurveTo(64, 70, 73, 65); g.stroke();
            poly(g, [58, 65.5, 59.5, 70, 61, 66.5], '#efe6c8'); poly(g, [67, 66.5, 68.5, 70, 70, 65.5], '#efe6c8');
        }
    }
    function ogarSide(g, s) {
        var N = P.dN, F = P.dF, T = P.dT;
        seg(g, 82, 80, 86 + s * 6, 102, 6, 4.5, F); seg(g, 86 + s * 6, 102, 88 + s * 8, 121, 4.5, 3.5, F);
        seg(g, 40, 78, 30 - s * 4, 96, 8, 5, F); seg(g, 30 - s * 4, 96, 36 - s * 5, 110, 5, 3.5, F); seg(g, 36 - s * 5, 110, 34 - s * 6, 122, 3.5, 3, F);
        seg(g, 31, 64, 19, 53, 4, 2.5, N);
        blob(g, [28, 72, 32, 60, 48, 56, 68, 58, 84, 54, 95, 66, 91, 84, 74, 85, 56, 81, 40, 88], lin(g, 0, 54, 0, 88, [N.l, N.b, N.d]));
        blob(g, [84, 70, 93, 70, 90, 84, 81, 83], T.b, 0);
        for (var i = 0; i < 7; i++) poly(g, [38 + i * 7, 59 - (i > 2 ? 1 : 0), 41 + i * 7, 52 - (i % 2) * 2, 44 + i * 7, 58], N.d);
        seg(g, 86, 80, 82 - s * 6, 102, 6.5, 5, N); seg(g, 82 - s * 6, 102, 80 - s * 8, 120, 5, 4, T); ell(g, 82 - s * 8, 123, 5.5, 2.6, T.d);
        seg(g, 44, 80, 50 + s * 4, 96, 9, 5.5, N); seg(g, 50 + s * 4, 96, 42 + s * 5, 110, 5.5, 4, N); seg(g, 42 + s * 5, 110, 46 + s * 6, 121, 4, 3.5, T); ell(g, 48 + s * 6, 123, 5, 2.4, T.d);
        seg(g, 84, 63, 98, 50, 11, 9, N);
        blob(g, [97, 44, 94, 26, 106, 39], N.d);
        blob(g, [90, 44, 102, 38, 112, 42, 124, 50, 125, 58, 114, 62, 100, 62, 91, 56], rad(g, 104, 46, 24, N.l, N.d));
        blob(g, [112, 52, 124, 51, 125, 58, 113, 61], T.b, 0);
        ell(g, 124, 52, 2.6, 2.2, '#0a0604'); poly(g, [101, 44, 112, 46, 112, 47.5, 101, 46.5], '#140c06'); glowEye(g, 107, 48.5, 1.9, '#ff2a08');
        g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(111, 59); g.lineTo(124, 58); g.stroke();
        poly(g, [116, 58, 117.5, 62, 119, 58], '#efe6c8');
    }

    // -- ogr: hulking brute with a fire launcher
    function ogrFront(g, f) {
        var N = P.oN, Pn = P.oP, a = f === 0 ? 5 : 0, b = f === 1 ? 5 : 0, boot = '#2a2018';
        seg(g, 50, 86, 47, 106 - a, 11, 9, Pn); seg(g, 47, 106 - a, 47, 116 - a, 9, 8, Pn); blob(g, [35, 113 - a, 59, 113 - a, 61, 126 - a, 33, 126 - a], boot);
        seg(g, 78, 86, 81, 106 - b, 11, 9, Pn); seg(g, 81, 106 - b, 81, 116 - b, 9, 8, Pn); blob(g, [69, 113 - b, 93, 113 - b, 95, 126 - b, 67, 126 - b], boot);
        blob(g, [26, 42, 44, 30, 64, 28, 84, 30, 102, 42, 100, 64, 90, 84, 64, 90, 38, 84, 28, 64], rad(g, 56, 46, 48, N.l, N.d));
        g.strokeStyle = 'rgba(80,56,36,0.8)'; g.lineWidth = 1.8;
        g.beginPath(); g.arc(52, 46, 13, 0.4, 2.4); g.stroke(); g.beginPath(); g.arc(76, 46, 13, 0.74, 2.74); g.stroke();
        g.beginPath(); g.moveTo(64, 62); g.lineTo(64, 76); g.stroke();
        poly(g, [34, 40, 42, 35, 94, 78, 86, 83], '#3a2a1a');
        for (var i = 0; i < 6; i++) { var t = 0.15 + i * 0.13; ell(g, 38 + t * 52, 37.5 + t * 43, 2, 3.2, i % 2 ? '#c0a050' : '#a03020'); }
        blob(g, [36, 78, 92, 78, 92, 89, 36, 89], '#2e2014'); g.fillStyle = '#c8a850'; g.fillRect(58, 79.5, 12, 8); g.fillStyle = '#2e2014'; g.fillRect(61, 82, 6, 3);
        blob(g, [52, 14, 64, 8, 76, 14, 80, 26, 74, 38, 64, 41, 54, 38, 48, 26], rad(g, 60, 18, 24, N.l, N.d));
        ell(g, 48, 26, 3, 5, N.d); ell(g, 80, 26, 3, 5, N.d);
        blob(g, [51, 20, 64, 23, 77, 20, 77, 25, 64, 28, 51, 25], N.d, 1.5);
        glowEye(g, 57, 26.5, 1.9, '#ffb020'); glowEye(g, 71, 26.5, 1.9, '#ffb020');
        blob(g, [61, 26, 67, 26, 69, 32, 59, 32], N.b, 1);
        ell(g, 64, 35.5, 7, 2.6, '#2a1208'); poly(g, [58, 37, 59.5, 31.5, 61, 37], '#efe6c8'); poly(g, [67, 37, 68.5, 31.5, 70, 37], '#efe6c8');
        seg(g, 34, 44, 20, 66, 11, 9, N); seg(g, 20, 66, 24, 86, 9, 8, N); blob(g, [15, 84, 30, 82, 34, 93, 22, 98], rad(g, 24, 88, 10, N.l, N.d));
        seg(g, 94, 44, 106, 64, 11, 9, N); seg(g, 106, 64, 98, 76, 9, 8, N);
        blob(g, [79, 66, 104, 66, 107, 87, 80, 87], lin(g, 79, 0, 107, 0, ['#2a2a30', '#6a6a74', '#2a2a30']));
        ell(g, 92, 77, 9.5, 9.5, '#56565e'); ell(g, 92, 77, 6, 6, '#0a0a0a');
        if (f === 2) glowEye(g, 92, 77, 8, '#ff8a20');
        blob(g, [97, 70, 109, 68, 111, 79, 99, 81], rad(g, 102, 72, 9, N.l, N.d));
    }
    function ogrSide(g, s) {
        var N = P.oN, F = P.oF, Pn = P.oP, boot = '#2a2018';
        seg(g, 62, 86, 62 - s * 10, 104, 10, 8, Pn); seg(g, 62 - s * 10, 104, 62 - s * 12, 116, 8, 7, Pn); foot(g, 62 - s * 12, 122, 1, boot);
        seg(g, 66, 44, 58, 66, 9, 8, F); seg(g, 58, 66, 62, 86, 8, 7, F); ell(g, 62, 89, 6.5, 6, F.b);
        blob(g, [40, 46, 54, 31, 76, 30, 90, 42, 93, 64, 85, 86, 52, 89, 42, 68], rad(g, 66, 48, 44, N.l, N.d));
        blob(g, [44, 78, 90, 78, 89, 89, 46, 89], '#2e2014');
        seg(g, 66, 86, 66 + s * 10, 104, 11, 9, Pn); seg(g, 66 + s * 10, 104, 66 + s * 12, 116, 9, 8, Pn); foot(g, 66 + s * 12, 122, 1, boot);
        blob(g, [70, 14, 82, 8, 92, 14, 96, 24, 93, 34, 83, 38, 73, 34, 68, 24], rad(g, 80, 18, 22, N.l, N.d));
        blob(g, [80, 18, 96, 20, 96, 24, 80, 23], N.d, 1); glowEye(g, 89, 24.5, 1.8, '#ffb020'); ell(g, 74, 24, 3, 4.5, N.d);
        ell(g, 92, 31, 4, 2.2, '#2a1208'); poly(g, [89, 32, 90.5, 27.5, 92, 32], '#efe6c8');
        blob(g, [66, 56, 114, 53, 116, 66, 66, 69], lin(g, 0, 53, 0, 69, ['#6a6a74', '#3a3a42', '#1a1a1e']));
        ell(g, 116, 59.5, 3, 7, '#0a0a0a');
        seg(g, 74, 44, 76, 62, 9, 8, N); seg(g, 76, 62, 88, 62, 8, 7, N); blob(g, [84, 55, 95, 55, 96, 67, 85, 68], rad(g, 88, 58, 9, N.l, N.d));
    }

    // -- bestia: huge pale beast, mouth in the chest
    function bestiaFront(g, f) {
        var N = P.bN, a = f === 0 ? 4 : 0, b = f === 1 ? 4 : 0, sw = f === 1 ? -4 : 4;
        seg(g, 48, 94, 44, 110 - a, 13, 10, N); seg(g, 44, 110 - a, 46, 120 - a, 10, 8, N); claws(g, 46, 122 - a, 1.57, 6, 3);
        seg(g, 80, 94, 84, 110 - b, 13, 10, N); seg(g, 84, 110 - b, 82, 120 - b, 10, 8, N); claws(g, 82, 122 - b, 1.57, 6, 3);
        blob(g, [22, 46, 32, 24, 50, 14, 64, 17, 78, 14, 96, 24, 106, 46, 106, 74, 94, 100, 64, 106, 34, 100, 22, 74], rad(g, 54, 40, 62, N.l, N.d), 2.5);
        fur(g, 64, 62, 38, 40, 140, 'rgba(120,112,98,0.55)'); fur(g, 56, 44, 26, 22, 40, 'rgba(255,255,250,0.7)');
        if (f === 2) {
            blob(g, [42, 40, 64, 33, 86, 40, 88, 62, 64, 74, 40, 62], '#2a0614', 2);
            glowEye(g, 64, 54, 9, '#70b8ff'); teeth(g, 46, 82, 41, 7, 8); teeth(g, 46, 82, 66, -7, 8);
        } else {
            blob(g, [45, 44, 64, 40, 83, 44, 83, 58, 64, 64, 45, 58], '#2a0614', 2);
            teeth(g, 47, 81, 45, 6, 8); teeth(g, 48, 80, 59, -5, 8);
        }
        ell(g, 54, 29, 2.5, 2, '#1a0a0a'); ell(g, 74, 29, 2.5, 2, '#1a0a0a'); glowEye(g, 54, 29, 1.3, '#ff6020'); glowEye(g, 74, 29, 1.3, '#ff6020');
        if (f === 2) {
            seg(g, 30, 36, 16, 18, 11, 9, N); seg(g, 16, 18, 22, 6, 9, 7, N); claws(g, 22, 4, -1.57, 9, 3);
            seg(g, 98, 36, 112, 18, 11, 9, N); seg(g, 112, 18, 106, 6, 9, 7, N); claws(g, 106, 4, -1.57, 9, 3);
            g.strokeStyle = 'rgba(170,220,255,0.95)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(24, 6);
            for (var i = 1; i <= 8; i++) g.lineTo(24 + i * 10.25, 6 + (i % 2 ? -4 : 5) + (i === 8 ? -5 : 0)); g.stroke();
        } else {
            seg(g, 28, 40, 14, 70, 11, 9, N); seg(g, 14, 70, 16, 100 + sw, 9, 7, N); claws(g, 16, 104 + sw, 1.57, 11, 3);
            seg(g, 100, 40, 114, 70, 11, 9, N); seg(g, 114, 70, 112, 100 - sw, 9, 7, N); claws(g, 112, 104 - sw, 1.57, 11, 3);
        }
    }
    function bestiaSide(g, s) {
        var N = P.bN, F = P.bF;
        seg(g, 58, 94, 56 - s * 9, 110, 12, 10, F); seg(g, 56 - s * 9, 110, 56 - s * 11, 120, 10, 8, F); claws(g, 60 - s * 11, 122, 0.3, 6, 3);
        seg(g, 74, 38, 90, 66, 10, 8, F); seg(g, 90, 66, 92, 96 + s * 3, 8, 7, F); claws(g, 94, 99 + s * 3, 1.2, 10, 3);
        blob(g, [28, 54, 36, 28, 58, 16, 82, 20, 98, 40, 99, 74, 88, 100, 52, 104, 32, 92], rad(g, 58, 40, 58, N.l, N.d), 2.5);
        fur(g, 64, 64, 32, 36, 120, 'rgba(120,112,98,0.55)'); fur(g, 56, 40, 22, 18, 30, 'rgba(255,255,250,0.7)');
        blob(g, [84, 44, 99, 43, 101, 61, 86, 63], '#2a0614', 2); teeth(g, 86, 99, 45, 5, 4); teeth(g, 87, 99, 60, -4, 4);
        ell(g, 86, 30, 2.4, 2, '#1a0a0a'); glowEye(g, 86, 30, 1.3, '#ff6020');
        seg(g, 64, 94, 64 + s * 9, 110, 13, 10, N); seg(g, 64 + s * 9, 110, 64 + s * 11, 120, 10, 8, N); claws(g, 68 + s * 11, 122, 0.3, 6, 3);
        seg(g, 66, 40, 84, 70, 11, 9, N); seg(g, 84, 70, 92, 100 - s * 3, 9, 7, N); claws(g, 94, 104 - s * 3, 1.2, 11, 3);
    }
    var MONSTERS = [[upiorFront, upiorSide], [ogarFront, ogarSide], [ogrFront, ogrSide], [bestiaFront, bestiaSide]];

    function tint(g, cell, col) {                                              // colour wash over the opaque pixels of a cell
        var x = (cell % 8) * CS, y = Math.floor(cell / 8) * CS;
        g.save(); g.beginPath(); g.rect(x, y, CS, CS); g.clip(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(x, y, CS, CS); g.restore();
    }
    function cellAt(g, cell, fn, sc) {                                         // items and effects are drawn on a 64-unit grid (sc 2)
        var x = (cell % 8) * CS, y = Math.floor(cell / 8) * CS;
        g.save(); g.beginPath(); g.rect(x, y, CS, CS); g.clip(); g.translate(x, y); g.scale(sc || 2, sc || 2); fn(g); g.restore();
    }

    function drawItems(g) {
        cellAt(g, S.HEALTH, function (g) {
            g.fillStyle = '#d8d8d0'; g.fillRect(12, 40, 40, 23); g.fillStyle = '#a8a8a0'; g.fillRect(12, 58, 40, 5);
            g.fillStyle = '#d02018'; g.fillRect(28, 43, 8, 17); g.fillRect(23, 47.5, 18, 8);
        });
        cellAt(g, S.SHELLS, function (g) {
            g.fillStyle = '#8a2a18'; g.fillRect(14, 42, 36, 21); g.fillStyle = '#5a1a10'; g.fillRect(14, 58, 36, 5);
            for (var i = 0; i < 5; i++) { g.fillStyle = '#c03a20'; g.fillRect(17 + i * 6.5, 34, 5, 10); g.fillStyle = '#d8b040'; g.fillRect(17 + i * 6.5, 42, 5, 3); }
        });
        cellAt(g, S.NAILS, function (g) {
            g.fillStyle = '#6a6e74'; g.fillRect(12, 42, 40, 21); g.fillStyle = '#44484e'; g.fillRect(12, 58, 40, 5);
            g.fillStyle = '#b8b8b0'; for (var i = 0; i < 8; i++) g.fillRect(15 + i * 4.5, 34 + (i % 2) * 2, 2, 9);
        });
        cellAt(g, S.ROCKETS, function (g) {
            g.fillStyle = '#4a5a30'; g.fillRect(12, 46, 40, 17);
            for (var i = 0; i < 3; i++) { var x = 17 + i * 11; g.fillStyle = '#909890'; g.fillRect(x, 28, 8, 20); poly(g, [x, 28, x + 4, 20, x + 8, 28], '#c02818'); }
        });
        cellAt(g, S.ARMOR, function (g) {
            poly(g, [16, 30, 26, 26, 32, 31, 38, 26, 48, 30, 47, 62, 17, 62], '#2f7a30');
            poly(g, [20, 34, 44, 34, 43, 58, 21, 58], '#3f9a3e'); g.fillStyle = '#a0c060'; g.fillRect(30, 36, 4, 20);
        });
        cellAt(g, S.NAILGUN, function (g) {
            g.fillStyle = '#4a4e56'; g.fillRect(8, 46, 34, 12); g.fillStyle = '#5e3a20'; g.fillRect(40, 48, 16, 9);
            for (var i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#2a2c30' : '#7a7e86'; g.fillRect(2, 47 + i * 2.6, 10, 2); }
        });
        cellAt(g, S.RLAUNCH, function (g) {
            g.fillStyle = '#4a5a30'; g.fillRect(4, 44, 50, 13); g.fillStyle = '#2a3418'; g.fillRect(4, 44, 6, 13); g.fillStyle = '#a02010'; g.fillRect(50, 44, 4, 13);
            g.fillStyle = '#3a3a3a'; g.fillRect(28, 56, 6, 7);
        });
    }
    function flame(g, cx, cy, h, w, k) {
        var gr = g.createRadialGradient(cx, cy + h * 0.25, 1, cx, cy, h);
        gr.addColorStop(0, '#fff8c0'); gr.addColorStop(0.3, '#ffc030'); gr.addColorStop(0.7, 'rgba(240,80,10,0.95)'); gr.addColorStop(1, 'rgba(160,30,0,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(cx - w, cy + h * 0.4);
        g.quadraticCurveTo(cx - w * 0.9, cy - h * 0.2, cx + k, cy - h); g.quadraticCurveTo(cx + w * 0.9, cy - h * 0.2, cx + w, cy + h * 0.4); g.closePath(); g.fill();
    }
    function glow(g, cx, cy, r, c0, c1, c2) {
        var gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        gr.addColorStop(0, c0); gr.addColorStop(0.45, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 6.2832); g.fill();
    }
    function drawFx(g) {
        [0, 1].forEach(function (k) {
            cellAt(g, S.TORCH + k, function (g) {
                g.fillStyle = '#2a2620'; g.fillRect(30, 26, 4, 36); g.fillRect(24, 60, 16, 4);
                poly(g, [20, 22, 44, 22, 40, 30, 24, 30], '#4a4238');
                flame(g, 32, 14, 13, 10, k ? 3 : -3);
            });
        });
        cellAt(g, S.FIRE, function (g) { glow(g, 32, 32, 14, '#fff8d0', '#ff9020', 'rgba(200,40,0,0)'); });
        cellAt(g, S.NAIL, function (g) { glow(g, 32, 32, 5, '#ffffff', '#d0c890', 'rgba(120,110,80,0)'); });
        cellAt(g, S.ROCKET, function (g) { glow(g, 32, 32, 11, '#ffffff', '#ffd050', 'rgba(255,80,0,0)'); });
        [0, 1, 2].forEach(function (k) {
            cellAt(g, S.EXPLO + k, function (g) {
                var r = 14 + k * 9;
                for (var i = 0; i < 7; i++) { var a = rnd() * 6.28, d = rnd() * r * 0.5; glow(g, 32 + Math.cos(a) * d, 32 + Math.sin(a) * d, r * (0.5 + rnd() * 0.3), k < 2 ? '#fff4c0' : '#ffb040', k < 2 ? '#ff8020' : 'rgba(150,70,30,0.8)', 'rgba(60,30,20,0)'); }
            });
        });
        cellAt(g, S.SPARK, function (g) { glow(g, 32, 32, 6, '#ffffff', '#ffd040', 'rgba(255,120,0,0)'); });
        cellAt(g, S.SMOKE, function (g) { glow(g, 32, 32, 26, 'rgba(110,100,95,0.95)', 'rgba(70,64,60,0.8)', 'rgba(40,36,34,0)'); });
        cellAt(g, S.ICHOR, function (g) { glow(g, 32, 32, 9, '#a01810', '#600c08', 'rgba(40,0,0,0)'); });
        cellAt(g, S.BOLT, function (g) { glow(g, 32, 32, 13, '#ffffff', '#80c8ff', 'rgba(40,80,255,0)'); });
        cellAt(g, S.PORTAL, function (g) {
            var gr = g.createRadialGradient(32, 34, 2, 32, 34, 28);
            gr.addColorStop(0, 'rgba(255,230,255,1)'); gr.addColorStop(0.35, 'rgba(200,110,255,0.95)'); gr.addColorStop(0.8, 'rgba(90,30,200,0.7)'); gr.addColorStop(1, 'rgba(40,0,120,0)');
            g.fillStyle = gr; g.beginPath(); g.ellipse(32, 34, 20, 29, 0, 0, 6.2832); g.fill();
        });
    }


    function makeSprites() {
        var c = canvas(8 * CS, 8 * CS), g = c.getContext('2d');
        MONSTERS.forEach(function (m, row) {
            var front = m[0], side = m[1], base = row * 8;
            [0, 1, 2].forEach(function (f) { cellAt(g, base + f, function (g) { front(g, f); }, 1); });
            cellAt(g, base + 3, function (g) { front(g, 0); }, 1); tint(g, base + 3, 'rgba(255,200,180,0.45)');
            cellAt(g, base + 4, function (g) {
                g.translate(64, 128); g.rotate(row === 1 ? 0.35 : 0.9); g.scale(0.92, 0.92); g.translate(-64, -128);
                if (row === 1) side(g, 1); else front(g, 0);
            }, 1);
            cellAt(g, base + 5, function (g) { g.translate(0, 128 * (row === 1 ? 0.55 : 0.74)); g.scale(1.05, row === 1 ? 0.45 : 0.26); if (row === 1) side(g, 1); else front(g, 0); }, 1);
            tint(g, base + 5, 'rgba(40,20,15,0.35)');
            cellAt(g, base + 6, function (g) { side(g, 1); }, 1); cellAt(g, base + 7, function (g) { side(g, -1); }, 1);
        });
        drawItems(g); drawFx(g);
        return c;
    }

    // ---- status bar portrait: the hero's face, worse for wear as health drops ------------------------------------
    // level 0 (healthy) .. 4 (nearly dead); look -1/0/1; mood 'n' | 'pain' | 'grin' | 'dead'
    var faceCache = {};
    function smudge(g, x, y, r, col) { var gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); }
    function drawFace(g, lv, look, mood) {
        var dead = mood === 'dead', sk = dead ? { l: '#b8b0a0', b: '#8e867a', d: '#5a544c' } : { l: '#f2c8a0', b: '#c8946a', d: '#7e5236' };
        g.fillStyle = lin(g, 0, 0, 0, 96, ['#3a2a1c', '#1c140c']); g.fillRect(0, 0, 96, 96);
        blob(g, [4, 98, 12, 80, 32, 72, 64, 72, 84, 80, 92, 98], lin(g, 0, 72, 0, 96, ['#5a7a40', '#2a3a20']));
        blob(g, [30, 74, 48, 82, 66, 74, 62, 86, 34, 86], '#3a4a2a', 1.5);
        seg(g, 48, 60, 48, 76, 13, 14, sk);
        ell(g, 22, 47, 5, 8, sk.d); ell(g, 74, 47, 5, 8, sk.d);
        blob(g, [48, 10, 66, 14, 74, 30, 74, 52, 66, 70, 48, 77, 30, 70, 22, 52, 22, 30, 30, 14], rad(g, 42, 34, 48, sk.l, sk.d));
        smoothPath(g, [25, 52, 48, 60, 71, 52, 67, 69, 48, 77, 29, 69]); g.fillStyle = dead ? 'rgba(60,60,60,0.25)' : 'rgba(70,45,30,0.3)'; g.fill();
        blob(g, [23, 34, 25, 16, 40, 7, 58, 7, 71, 16, 73, 34, 67, 23, 56, 18, 44, 20, 33, 18, 28, 27], lin(g, 0, 7, 0, 32, ['#4a3220', '#2a1a10']), 1.5);
        var pain = mood === 'pain', bA = pain ? 3 : lv >= 3 ? 1.5 : 0;
        poly(g, [29, 33, 44, 35 + bA, 44, 38.5 + bA, 29, 37], '#2a1a10'); poly(g, [67, 33, 52, 35 + bA, 52, 38.5 + bA, 67, 37], '#2a1a10');
        g.strokeStyle = '#2a1a10'; g.lineWidth = 2.4; g.lineCap = 'round';
        if (dead) { [[37, 43], [59, 43]].forEach(function (e) { g.beginPath(); g.moveTo(e[0] - 4, e[1] - 3); g.lineTo(e[0] + 4, e[1] + 3); g.moveTo(e[0] + 4, e[1] - 3); g.lineTo(e[0] - 4, e[1] + 3); g.stroke(); }); }
        else if (pain) { g.beginPath(); g.moveTo(31, 42); g.lineTo(37, 45); g.lineTo(43, 43); g.moveTo(53, 43); g.lineTo(59, 45); g.lineTo(65, 42); g.stroke(); }
        else {
            var lid = lv >= 3 ? 1.3 : 0;
            ell(g, 37, 43.5, 6, 3.6 - lid, '#f4efe6'); ell(g, 59, 43.5, 6, 3.6 - lid, '#f4efe6');
            ell(g, 37 + look * 2.6, 43.5, 2.6, 2.6 - lid * 0.6, '#4a6a8a'); ell(g, 59 + look * 2.6, 43.5, 2.6, 2.6 - lid * 0.6, '#4a6a8a');
            ell(g, 37 + look * 2.6, 43.5, 1.2, 1.2, '#101010'); ell(g, 59 + look * 2.6, 43.5, 1.2, 1.2, '#101010');
            g.lineWidth = 1.4; g.beginPath(); g.ellipse(37, 43.5, 6, 3.6 - lid, 0, 3.3, 6.1); g.stroke(); g.beginPath(); g.ellipse(59, 43.5, 6, 3.6 - lid, 0, 3.3, 6.1); g.stroke();
        }
        blob(g, [48, 40, 53, 52, 51, 56, 45, 56, 43, 52], sk.b, 0);
        g.strokeStyle = sk.d; g.lineWidth = 1.5; g.beginPath(); g.moveTo(44, 56); g.quadraticCurveTo(48, 58, 52, 56); g.stroke();
        if (mood === 'grin') { blob(g, [36, 62, 48, 64, 60, 62, 56, 69, 48, 71, 40, 69], '#5a1a14', 1.2); g.fillStyle = '#f4efe6'; g.fillRect(40, 63.5, 16, 3); }
        else if (pain) { ell(g, 48, 65.5, 7.5, 4, '#3a0e0a'); g.fillStyle = '#efe6d8'; g.fillRect(41.5, 62.5, 13, 2.4); g.fillRect(42.5, 66.8, 11, 2); }
        else { g.strokeStyle = dead ? '#4a3a36' : '#6a2e22'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(40, 65); g.quadraticCurveTo(48, lv >= 2 ? 66 : 63.5, 56, 65); g.stroke(); }
        if (lv >= 1) smudge(g, 64, 30, 7, 'rgba(70,50,40,0.4)');
        if (lv >= 2) { smudge(g, 29, 55, 7, 'rgba(110,60,90,0.5)'); ell(g, 70, 38, 1.6, 2.6, 'rgba(200,230,255,0.85)'); }
        if (lv >= 3) {
            g.save(); g.translate(35, 24); g.rotate(-0.5); g.fillStyle = '#e8d8b8'; g.fillRect(-9, -3, 18, 6); g.strokeStyle = '#b8a888'; g.lineWidth = 1; g.strokeRect(-9, -3, 18, 6); g.restore();
            smudge(g, 59, 44, 9, 'rgba(100,50,80,0.4)');
        }
        if (lv >= 4) { smudge(g, 48, 45, 34, 'rgba(60,40,30,0.25)'); g.strokeStyle = 'rgba(150,50,40,0.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(60, 52); g.lineTo(66, 58); g.moveTo(62, 51); g.lineTo(68, 57); g.stroke(); }
        g.strokeStyle = '#6a5038'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 93, 93);
    }
    function face(lv, look, mood) {
        var key = lv + ':' + look + ':' + mood; if (faceCache[key]) return faceCache[key];
        var c = canvas(96, 96); drawFace(c.getContext('2d'), lv, look, mood); faceCache[key] = c; return c;
    }

    // ---- weapon silhouettes for the status bar ------------------------------------------------------------------------
    var iconCache = {};
    function weaponIcon(i, col) {
        var key = i + col; if (iconCache[key]) return iconCache[key];
        var c = canvas(80, 30), g = c.getContext('2d'); g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round';
        if (i === 0) { g.lineWidth = 3.5; g.beginPath(); g.moveTo(16, 27); g.lineTo(52, 5); g.stroke(); poly(g, [46, 2, 62, 4, 66, 16, 56, 12], col); }
        else if (i === 1) { g.fillRect(24, 10, 52, 5); g.fillRect(24, 15, 46, 3); poly(g, [4, 22, 24, 10, 34, 10, 34, 18, 12, 27], col); }
        else if (i === 2) { g.fillRect(18, 8, 34, 13); for (var k = 0; k < 4; k++) g.fillRect(52, 8 + k * 3.4, 22, 2.2); poly(g, [6, 24, 18, 12, 26, 12, 20, 26], col); }
        else { g.fillRect(10, 7, 62, 14); g.fillRect(72, 5, 5, 18); g.fillRect(34, 21, 7, 8); }
        iconCache[key] = c; return c;
    }

    window.CZ_ART = { T: T, S: S, CS: CS, makeTextures: makeTextures, makeSprites: makeSprites, face: face, weaponIcon: weaponIcon };
})();
