// Posterunek: all artwork is drawn with canvas code (no image files). Shaded cartoon style: gradients, outlines, highlights.
// PO_ART.backdrop(c, theme, W, H, slots)  paints the whole scene (wall, floor, lights, the dark insides of windows and doors)
// PO_ART.cover(c, slot, theme)            paints the foreground part of a hiding place (frame, barricade, crate)
// PO_ART.figure(c, kind, x, yb, s, look)  paints a person from the waist up, standing on the baseline yb
(function (root) {
    'use strict';
    function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    function lg(c, x0, y0, x1, y1, stops) { var g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function rgr(c, x, y, r0, r1, stops) { var g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function poly(c, pts) { c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); }
    function circle(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, 6.2832); }
    function glow(c, x, y, r, color) { c.fillStyle = rgr(c, x, y, 0, r, [[0, color], [1, 'rgba(255,255,255,0)']]); c.fillRect(x - r, y - r, r * 2, r * 2); }

    var THEMES = {
        warehouse: { name: 'Magazyn', crate: 'wood', pilaster: '#3a3f47' },
        street: { name: 'Ulica', crate: 'dumpster', pilaster: '#5a2f28' },
        bank: { name: 'Bank', crate: 'desk', pilaster: '#cfc4a8' }
    };

    // ---- backdrops ---------------------------------------------------------------------------------------------------
    function floorLine(c, W) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 379, W, 3); }

    function warehouse(c, W, H) {
        var r = rng(11), x, y;
        c.fillStyle = lg(c, 0, 0, 0, 380, [[0, '#8a909a'], [0.5, '#6a7079'], [1, '#4b5058']]); c.fillRect(0, 0, W, 380);
        for (x = 0; x < W; x += 26) {                                        // corrugated steel panels
            c.fillStyle = lg(c, x, 0, x + 26, 0, [[0, 'rgba(255,255,255,.14)'], [0.45, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.22)']]); c.fillRect(x, 40, 26, 340);
        }
        for (y = 60; y < 380; y += 3) { c.fillStyle = 'rgba(0,0,0,.03)'; c.fillRect(0, y, W, 1); }
        for (var i = 0; i < 140; i++) { c.fillStyle = 'rgba(40,30,20,' + (0.03 + r() * 0.06) + ')'; c.fillRect(r() * W, 60 + r() * 320, 2 + r() * 18, 1 + r() * 3); }   // stains
        [[196, 22], [298, 20]].forEach(function (b) {                        // horizontal steel beams with rivets
            c.fillStyle = lg(c, 0, b[0], 0, b[0] + b[1], [[0, '#5b616b'], [0.15, '#7a818c'], [0.5, '#4a4f58'], [1, '#33373e']]); c.fillRect(0, b[0], W, b[1]);
            c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(0, b[0] + b[1], W, 4);
            for (x = 14; x < W; x += 38) { c.fillStyle = '#9aa1ad'; circle(c, x, b[0] + b[1] / 2, 2.4); c.fill(); c.fillStyle = 'rgba(0,0,0,.4)'; circle(c, x + 0.8, b[0] + b[1] / 2 + 0.8, 1.2); c.fill(); }
        });
        // ceiling with trusses
        c.fillStyle = lg(c, 0, 0, 0, 46, [[0, '#15171b'], [1, '#2a2e34']]); c.fillRect(0, 0, W, 46);
        c.strokeStyle = '#3d424b'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 34); c.lineTo(W, 34); c.stroke();
        c.lineWidth = 3; c.beginPath(); for (x = 0; x < W; x += 60) { c.moveTo(x, 34); c.lineTo(x + 30, 6); c.lineTo(x + 60, 34); } c.stroke();
        // pipe with highlight
        c.fillStyle = lg(c, 0, 108, 0, 124, [[0, '#7c5a3c'], [0.3, '#c99765'], [0.6, '#8d6642'], [1, '#54381f']]); c.fillRect(0, 108, W, 14);
        for (x = 60; x < W; x += 170) { c.fillStyle = '#3c2a1a'; c.fillRect(x, 105, 8, 20); }
        // warning sign and extinguisher (between the hiding places)
        [[1140, 236]].forEach(function (p) { c.fillStyle = '#f2c200'; poly(c, [[p[0], p[1] - 17], [p[0] + 17, p[1] + 13], [p[0] - 17, p[1] + 13]]); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#111'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.fillText('!', p[0], p[1] + 10); });
        c.fillStyle = '#b3201b'; rr(c, 30, 236, 16, 42, 6); c.fill(); c.fillStyle = '#222'; c.fillRect(34, 228, 8, 10); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(32, 244, 3, 28);
        // hanging lamps with light cones
        [190, 600, 1010].forEach(function (lx) {
            c.fillStyle = 'rgba(255,240,190,.10)'; poly(c, [[lx - 16, 44], [lx + 16, 44], [lx + 140, 380], [lx - 140, 380]]); c.fill();
            c.fillStyle = '#20232a'; c.fillRect(lx - 1, 34, 2, 14); c.fillStyle = '#31353d'; poly(c, [[lx - 22, 64], [lx + 22, 64], [lx + 11, 46], [lx - 11, 46]]); c.fill();
            glow(c, lx, 66, 46, 'rgba(255,240,180,.95)'); c.fillStyle = '#fff8d8'; c.fillRect(lx - 14, 63, 28, 3);
            glow(c, lx, 370, 150, 'rgba(255,235,170,.20)');
        });
        // floor
        c.fillStyle = lg(c, 0, 380, 0, H, [[0, '#4e5158'], [1, '#26282d']]); c.fillRect(0, 380, W, H - 380);
        c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; for (x = -600; x < W + 600; x += 80) { c.beginPath(); c.moveTo(600 + (x - 600) * 0.5 + 0, 380); c.lineTo(x, H); c.stroke(); }
        c.save(); c.beginPath(); c.rect(0, 380, W, 13); c.clip(); c.fillStyle = '#e6b800'; c.fillRect(0, 380, W, 13); c.fillStyle = '#1b1b1b'; for (x = -20; x < W + 20; x += 28) { poly(c, [[x, 393], [x + 14, 393], [x + 26, 380], [x + 12, 380]]); c.fill(); } c.restore();
        floorLine(c, W);
    }

    function street(c, W, H) {
        var r = rng(23), x, y, i;
        c.fillStyle = lg(c, 0, 0, 0, 260, [[0, '#070a24'], [0.6, '#231a4a'], [1, '#5b3a63']]); c.fillRect(0, 0, W, 380);
        for (i = 0; i < 90; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.6) + ')'; c.fillRect(r() * W, r() * 130, 1.4, 1.4); }
        glow(c, 940, 46, 90, 'rgba(255,245,200,.45)'); c.fillStyle = '#fff7d6'; circle(c, 940, 46, 24); c.fill(); c.fillStyle = 'rgba(200,190,150,.55)'; circle(c, 932, 40, 6); c.fill(); circle(c, 949, 54, 4); c.fill();
        // far skyline
        for (x = 0; x < W; x += 46) { var h = 60 + r() * 120; c.fillStyle = '#141633'; c.fillRect(x, 190 - h, 44, h + 60); for (var k = 0; k < 6; k++) if (r() < 0.45) { c.fillStyle = 'rgba(255,214,120,.8)'; c.fillRect(x + 6 + (k % 3) * 12, 190 - h + 8 + Math.floor(k / 3) * 16, 6, 8); } }
        // brick facade in front
        c.fillStyle = lg(c, 0, 30, 0, 380, [[0, '#7a3d33'], [1, '#5d2c25']]); c.fillRect(0, 30, W, 350);
        for (y = 30; y < 380; y += 13) {
            c.fillStyle = 'rgba(0,0,0,.34)'; c.fillRect(0, y, W, 1.5);
            var off = ((y - 30) / 13) % 2 ? 0 : 19;
            for (x = -off; x < W; x += 38) { c.fillRect(x, y, 1.5, 13); c.fillStyle = 'rgba(255,190,150,' + (r() * 0.07) + ')'; c.fillRect(x + 2, y + 2, 34, 9); c.fillStyle = 'rgba(0,0,0,.34)'; }
        }
        c.fillStyle = lg(c, 0, 0, 0, 40, [[0, '#2a1a1a'], [1, '#4d2a24']]); c.fillRect(0, 22, W, 16);      // cornice
        c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(0, 22, W, 2);
        // small lit windows on the wall between hiding places
        [[213, 100], [343, 100], [495, 100], [645, 100], [790, 100], [940, 100], [1075, 100]].forEach(function (p) { c.fillStyle = '#1a1a26'; c.fillRect(p[0] - 9, p[1], 18, 30); c.fillStyle = r() < 0.6 ? '#ffce6b' : '#26314a'; c.fillRect(p[0] - 7, p[1] + 2, 14, 26); });
        // street lamps
        [70, 500, 880].forEach(function (lx) {
            c.fillStyle = '#16171d'; c.fillRect(lx - 3, 60, 6, 320); poly(c, [[lx - 3, 60], [lx + 3, 60], [lx + 34, 50], [lx + 34, 56]]); c.fill();
            glow(c, lx + 34, 62, 70, 'rgba(255,220,140,.75)'); c.fillStyle = '#ffe9a8'; circle(c, lx + 34, 60, 6); c.fill();
            c.fillStyle = 'rgba(255,220,140,.08)'; poly(c, [[lx + 30, 66], [lx + 38, 66], [lx + 120, 380], [lx - 50, 380]]); c.fill();
        });
        // pavement, curb, road
        c.fillStyle = lg(c, 0, 380, 0, 404, [[0, '#8a8c94'], [1, '#5b5d66']]); c.fillRect(0, 380, W, 24);
        c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, 380, W, 3);
        c.fillStyle = lg(c, 0, 404, 0, H, [[0, '#2c2e36'], [1, '#191a20']]); c.fillRect(0, 404, W, H - 404);
        c.fillStyle = '#d8c34a'; for (x = 20; x < W; x += 120) c.fillRect(x, 432, 60, 4);
        floorLine(c, W);
    }

    function bank(c, W, H) {
        var r = rng(37), x, y, i;
        c.fillStyle = lg(c, 0, 0, 0, 380, [[0, '#efe6cf'], [1, '#c5b999']]); c.fillRect(0, 0, W, 380);
        for (i = 0; i < 70; i++) { c.strokeStyle = 'rgba(120,100,70,' + (0.05 + r() * 0.07) + ')'; c.lineWidth = 1 + r() * 1.5; var vx = r() * W, vy = r() * 260; c.beginPath(); c.moveTo(vx, vy); c.bezierCurveTo(vx + 30, vy + 20, vx + 10, vy + 50, vx + 60, vy + 90); c.stroke(); }
        // cornice and ceiling
        c.fillStyle = lg(c, 0, 0, 0, 42, [[0, '#d5c79c'], [0.5, '#b8a878'], [1, '#8d7b4f']]); c.fillRect(0, 0, W, 42);
        for (x = 6; x < W; x += 22) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x, 26, 10, 12); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x, 26, 10, 2); }
        // wainscot
        c.fillStyle = lg(c, 0, 262, 0, 380, [[0, '#6a4630'], [1, '#3b2415']]); c.fillRect(0, 262, W, 118);
        c.fillStyle = '#8b6242'; c.fillRect(0, 258, W, 6); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, 258, W, 2);
        for (x = 10; x < W; x += 70) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; rr(c, x, 276, 56, 92, 4); c.stroke(); c.strokeStyle = 'rgba(255,200,150,.14)'; rr(c, x + 3, 279, 50, 86, 3); c.stroke(); }
        // chandeliers
        [400, 900].forEach(function (cx) {
            c.strokeStyle = '#8a6f2c'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, 42); c.lineTo(cx, 70); c.stroke();
            glow(c, cx, 84, 90, 'rgba(255,238,170,.55)');
            c.fillStyle = lg(c, cx - 26, 0, cx + 26, 0, [[0, '#8a6a1c'], [0.5, '#f0d27a'], [1, '#8a6a1c']]); poly(c, [[cx - 30, 74], [cx + 30, 74], [cx + 16, 92], [cx - 16, 92]]); c.fill();
            for (var k = -2; k <= 2; k++) { c.fillStyle = '#fff5c4'; circle(c, cx + k * 12, 70, 3.2); c.fill(); }
        });
        // vault door at the far right
        var vx2 = 1152, vy2 = 200;
        c.fillStyle = lg(c, vx2 - 44, 0, vx2 + 44, 0, [[0, '#4d5158'], [0.4, '#9aa1ac'], [1, '#3a3d44']]); circle(c, vx2, vy2, 48); c.fill(); c.strokeStyle = '#25272c'; c.lineWidth = 4; c.stroke();
        c.strokeStyle = '#d5d9e0'; c.lineWidth = 6; circle(c, vx2, vy2, 14); c.stroke(); for (i = 0; i < 6; i++) { var a = i * 1.0472; c.beginPath(); c.moveTo(vx2 + Math.cos(a) * 14, vy2 + Math.sin(a) * 14); c.lineTo(vx2 + Math.cos(a) * 34, vy2 + Math.sin(a) * 34); c.stroke(); }
        // floor: checkered marble
        c.fillStyle = '#d9d0bd'; c.fillRect(0, 380, W, H - 380);
        var rows = [[380, 402], [402, 428], [428, 450]];
        rows.forEach(function (row, ri) { var tw = 46 + ri * 22; for (x = -tw; x < W + tw; x += tw) { if ((Math.floor(x / tw) + ri) % 2 === 0) { c.fillStyle = '#3d3a3a'; c.fillRect(x, row[0], tw, row[1] - row[0]); } } });
        c.fillStyle = lg(c, 0, 380, 0, H, [[0, 'rgba(255,255,255,.28)'], [1, 'rgba(0,0,0,.3)']]); c.fillRect(0, 380, W, H - 380);
        floorLine(c, W);
    }

    // structural posts between the hiding places (steel / brick / marble)
    function pilasters(c, theme) {
        [200, 350, 492, 648, 792, 942].forEach(function (px) {
            var col = THEMES[theme].pilaster;
            c.fillStyle = lg(c, px - 13, 0, px + 13, 0, [[0, 'rgba(0,0,0,.35)'], [0.3, col], [0.55, 'rgba(255,255,255,.25)'], [1, 'rgba(0,0,0,.4)']]);
            if (theme === 'warehouse') { c.fillStyle = lg(c, px - 13, 0, px + 13, 0, [[0, '#2c3037'], [0.35, '#59606b'], [0.6, '#3a3f47'], [1, '#22252b']]); }
            c.fillRect(px - 13, 44, 26, 336);
            c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.5; c.strokeRect(px - 13, 44, 26, 336);
        });
    }

    // dark insides of windows and doorways (they show through when nobody is standing there)
    function slotBack(c, s, theme) {
        if (s.type === 'window') {
            var wx = s.x - s.w / 2, wy = s.y;
            c.fillStyle = lg(c, 0, wy, 0, wy + s.h, [[0, theme === 'bank' ? '#2b2118' : '#0d1018'], [1, theme === 'street' ? '#3b2a1c' : '#1b1f28']]); c.fillRect(wx, wy, s.w, s.h);
            if (theme === 'street') { glow(c, s.x, wy + s.h * 0.5, 70, 'rgba(255,190,90,.35)'); }
            c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(wx, wy, s.w, 9);                                        // shadow under the lintel
        } else if (s.type === 'door') {
            var dx = s.x - s.w / 2;
            c.fillStyle = lg(c, 0, s.y, 0, s.y + s.h, [[0, theme === 'bank' ? '#20160f' : '#0a0c12'], [1, '#1c2029']]); c.fillRect(dx, s.y, s.w, s.h);
            c.fillStyle = lg(c, dx, 0, dx + s.w, 0, [[0, 'rgba(0,0,0,.55)'], [0.2, 'rgba(0,0,0,0)'], [0.8, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.55)']]); c.fillRect(dx, s.y, s.w, s.h);
            // frame
            c.fillStyle = theme === 'bank' ? '#7a5533' : theme === 'street' ? '#8c8e96' : '#3d424b';
            c.fillRect(dx - 9, s.y - 9, s.w + 18, 9); c.fillRect(dx - 9, s.y, 9, s.h); c.fillRect(dx + s.w, s.y, 9, s.h);
            c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(dx - 9, s.y - 9, s.w + 18, 2);
        }
    }

    function backdrop(c, theme, W, H, slots) {
        if (theme === 'street') street(c, W, H); else if (theme === 'bank') bank(c, W, H); else warehouse(c, W, H);
        pilasters(c, theme);
        slots.forEach(function (s) { slotBack(c, s, theme); });
        // soft vignette
        c.fillStyle = rgr(c, W / 2, H / 2, H * 0.5, W * 0.62, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.35)']]); c.fillRect(0, 0, W, H);
    }

    // ---- covers (foreground) -----------------------------------------------------------------------------------------
    function woodCrate(c, x, y, w, h) {
        c.fillStyle = lg(c, 0, y, 0, y + h, [[0, '#c4934f'], [1, '#8d6230']]); rr(c, x, y, w, h, 4); c.fill();
        for (var i = 1; i < 4; i++) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, y + i * h / 4, w, 2); c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x, y + i * h / 4 + 2, w, 1); }
        c.strokeStyle = '#5c3d1a'; c.lineWidth = 6; c.strokeRect(x + 3, y + 3, w - 6, h - 6);
        c.lineWidth = 5; c.beginPath(); c.moveTo(x + 6, y + 6); c.lineTo(x + w - 6, y + h - 6); c.moveTo(x + w - 6, y + 6); c.lineTo(x + 6, y + h - 6); c.stroke();
        c.strokeStyle = 'rgba(255,220,160,.25)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 5, y + 2); c.lineTo(x + w - 5, y + 2); c.stroke();
        [[x + 6, y + 6], [x + w - 6, y + 6], [x + 6, y + h - 6], [x + w - 6, y + h - 6]].forEach(function (p) { c.fillStyle = '#b8b8c0'; circle(c, p[0], p[1], 3); c.fill(); });
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + h - 5, w, 5);
    }
    function dumpster(c, x, y, w, h) {
        c.fillStyle = lg(c, x, 0, x + w, 0, [[0, '#1f5a34'], [0.4, '#2f8a51'], [1, '#174627']]); rr(c, x, y + 10, w, h - 10, 5); c.fill();
        for (var i = 1; i < 5; i++) { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x + i * w / 5 - 1, y + 12, 2, h - 14); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x + i * w / 5 + 1, y + 12, 1.5, h - 14); }
        c.fillStyle = lg(c, 0, y, 0, y + 14, [[0, '#3a3d44'], [1, '#1c1e23']]); rr(c, x - 4, y, w + 8, 14, 4); c.fill();
        c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x, y + 1, w, 2);
        c.fillStyle = '#e6e6ea'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillText('ŚMIECI', x + w / 2, y + 42);
        c.fillStyle = '#111'; circle(c, x + 14, y + h + 1, 6); c.fill(); circle(c, x + w - 14, y + h + 1, 6); c.fill();
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + h - 5, w, 5);
    }
    function desk(c, x, y, w, h) {
        c.fillStyle = lg(c, 0, y, 0, y + h, [[0, '#7a4a2a'], [1, '#3f2413']]); rr(c, x, y, w, h, 3); c.fill();
        c.fillStyle = lg(c, 0, y, 0, y + 12, [[0, '#a3703f'], [1, '#6e4425']]); c.fillRect(x - 4, y, w + 8, 12);
        c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x - 4, y, w + 8, 2);
        c.strokeStyle = '#d4af37'; c.lineWidth = 2; rr(c, x + 10, y + 22, w - 20, h - 32, 3); c.stroke();
        c.fillStyle = '#d4af37'; circle(c, x + w / 2, y + 44, 4); c.fill();
        c.fillStyle = '#eee'; poly(c, [[x + 14, y], [x + 34, y], [x + 32, y - 6], [x + 12, y - 5]]); c.fill();     // papers on the desk
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + h - 5, w, 5);
    }
    function jersey(c, x, y, w, h, theme) {                                    // barricade in the lower part of a doorway
        if (theme === 'warehouse') { c.fillStyle = lg(c, 0, y, 0, y + h, [[0, '#8a909a'], [1, '#575c65']]); rr(c, x, y, w, h, 3); c.fill(); c.fillStyle = '#e6b800'; for (var i = 0; i < 5; i++) { poly(c, [[x + i * w / 5, y + h], [x + i * w / 5 + w / 10, y + h], [x + i * w / 5 + w / 10 + 12, y], [x + i * w / 5 + 12, y]]); c.fill(); } c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 2; rr(c, x, y, w, h, 3); c.stroke(); }
        else if (theme === 'street') { c.fillStyle = lg(c, 0, y, 0, y + h, [[0, '#b8bac2'], [1, '#7d8089']]); poly(c, [[x, y + h], [x + 10, y], [x + w - 10, y], [x + w, y + h]]); c.fill(); c.fillStyle = '#d73a2f'; c.fillRect(x + 8, y + 12, w - 16, 10); c.fillStyle = '#fff'; c.fillRect(x + 8, y + 22, w - 16, 8); }
        else { c.fillStyle = lg(c, 0, y, 0, y + h, [[0, '#7a4a2a'], [1, '#3f2413']]); rr(c, x, y, w, h, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x, y, w, 2); c.strokeStyle = '#d4af37'; c.lineWidth = 2; rr(c, x + 8, y + 12, w - 16, h - 20, 3); c.stroke(); }
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x, y + h - 4, w, 4);
    }
    function windowFrame(c, s, theme) {
        var wx = s.x - s.w / 2, wy = s.y, t = 8, col = theme === 'bank' ? ['#e4c45c', '#a07c1c'] : theme === 'street' ? ['#f1efe8', '#b0aea6'] : ['#7d848f', '#3f444d'];
        c.fillStyle = lg(c, 0, wy - t, 0, wy + s.h + 14, [[0, col[0]], [1, col[1]]]);
        c.fillRect(wx - t, wy - t, s.w + 2 * t, t); c.fillRect(wx - t, wy, t, s.h); c.fillRect(wx + s.w, wy, t, s.h);
        rr(c, wx - t - 4, wy + s.h, s.w + 2 * t + 8, 12, 3); c.fill();                                      // sill
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(wx - t - 4, wy + s.h, s.w + 2 * t + 8, 2);
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(wx - t - 4, wy + s.h + 12, s.w + 2 * t + 8, 3);
        c.fillStyle = 'rgba(255,255,255,.10)'; poly(c, [[wx + 8, wy], [wx + 34, wy], [wx + 4, wy + s.h * 0.8], [wx, wy + s.h * 0.8]]); c.fill();       // glass reflection
        c.fillStyle = 'rgba(255,255,255,.06)'; poly(c, [[wx + 40, wy], [wx + 52, wy], [wx + 22, wy + s.h * 0.8], [wx + 10, wy + s.h * 0.8]]); c.fill();
        if (theme === 'bank') { c.fillStyle = 'rgba(224,190,80,.85)'; for (var i = 1; i < 6; i++) c.fillRect(wx + i * s.w / 6 - 1.5, wy, 3, s.h); }
    }
    function cover(c, s, theme) {
        if (s.type === 'window') windowFrame(c, s, theme);
        else if (s.type === 'door') jersey(c, s.x - s.w / 2 - 6, s.y + s.h - 62, s.w + 12, 62, theme);
        else { var st = THEMES[theme].crate; (st === 'wood' ? woodCrate : st === 'dumpster' ? dumpster : desk)(c, s.x - s.w / 2, s.y, s.w, s.h); }
    }

    // ---- people ------------------------------------------------------------------------------------------------------
    var SKIN = ['#ffdcb8', '#e2aa78'];
    function head(c, u, cy, o) {
        var g = rgr(c, -5 * u, cy - 6 * u, 2 * u, 22 * u, [[0, SKIN[0]], [1, SKIN[1]]]);
        c.fillStyle = g; c.strokeStyle = '#3a2416'; c.lineWidth = Math.max(1.5, u * 1.6);
        circle(c, -17 * u, cy + 1 * u, 4.5 * u); c.fill(); c.stroke(); circle(c, 17 * u, cy + 1 * u, 4.5 * u); c.fill(); c.stroke();   // ears
        circle(c, 0, cy, 17 * u); c.fill(); c.stroke();
    }
    function eyes(c, u, cy, mood, sunglasses) {
        if (sunglasses) {
            c.fillStyle = '#0b0b0e'; rr(c, -15 * u, cy - 8 * u, 13 * u, 9 * u, 3 * u); c.fill(); rr(c, 2 * u, cy - 8 * u, 13 * u, 9 * u, 3 * u); c.fill();
            c.fillRect(-3 * u, cy - 6 * u, 6 * u, 2 * u); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-12 * u, cy - 7 * u, 4 * u, 2 * u); c.fillRect(5 * u, cy - 7 * u, 4 * u, 2 * u); return;
        }
        [-1, 1].forEach(function (d) {
            var ex = d * 7.2 * u, ey = cy - 4 * u, wide = mood === 'scared';
            c.fillStyle = '#fff'; c.strokeStyle = '#2b1a10'; c.lineWidth = Math.max(1, u * 1.1);
            c.beginPath(); c.ellipse(ex, ey, 4.6 * u, (wide ? 5.4 : mood === 'aim' ? 2.9 : 4) * u, 0, 0, 6.2832); c.fill(); c.stroke();
            c.fillStyle = '#111'; circle(c, ex - d * 0.9 * u, ey + 0.4 * u, (wide ? 1.7 : 2.2) * u); c.fill();
            c.fillStyle = '#fff'; circle(c, ex - d * 0.4 * u, ey - 0.6 * u, 0.7 * u); c.fill();
            c.strokeStyle = '#1b1109'; c.lineWidth = 2.6 * u; c.lineCap = 'round'; c.beginPath();
            if (mood === 'scared') { c.moveTo(ex - d * 5 * u, ey - 8 * u); c.lineTo(ex + d * 4 * u, ey - 9.5 * u); }
            else if (mood === 'aim') { c.moveTo(ex + d * 5.5 * u, ey - 6.8 * u); c.lineTo(ex - d * 5 * u, ey - 3.6 * u); }
            else { c.moveTo(ex + d * 5 * u, ey - 6 * u); c.lineTo(ex - d * 5 * u, ey - 5 * u); }
            c.stroke();
        });
    }
    function gun(c, u, x, y, big, kind) {                                       // handgun seen from the front, aimed at the player
        c.fillStyle = kind === 'boss' ? lg(c, x - 8 * u, 0, x + 8 * u, 0, [[0, '#a98315'], [0.5, '#ffe27a'], [1, '#8a6a10']]) : lg(c, x - 8 * u, 0, x + 8 * u, 0, [[0, '#0e0f13'], [0.5, '#4a4f5c'], [1, '#0e0f13']]);
        c.strokeStyle = '#000'; c.lineWidth = Math.max(1, u * 1.2); rr(c, x - 7 * u * big, y - 6 * u * big, 14 * u * big, 12 * u * big, 3 * u); c.fill(); c.stroke();
        c.fillStyle = '#000'; circle(c, x, y - 1 * u, 3.2 * u * big); c.fill(); c.fillStyle = '#5a5f6b'; circle(c, x, y - 1 * u, 1.3 * u * big); c.fill();
    }
    function hand(c, u, x, y) { c.fillStyle = SKIN[0]; c.strokeStyle = '#3a2416'; c.lineWidth = Math.max(1, u * 1.2); circle(c, x, y, 6 * u); c.fill(); c.stroke(); }
    function torso(c, u, colors, w) {
        var g = lg(c, -34 * u, 0, 34 * u, 0, colors);
        c.fillStyle = g; c.strokeStyle = '#0a0b0f'; c.lineWidth = Math.max(1.6, u * 1.8); c.lineJoin = 'round';
        c.beginPath(); c.moveTo(-w * u, 0); c.lineTo(-(w + 5) * u, -56 * u); c.quadraticCurveTo(-(w + 6) * u, -72 * u, -22 * u, -74 * u); c.lineTo(22 * u, -74 * u); c.quadraticCurveTo((w + 6) * u, -72 * u, (w + 5) * u, -56 * u); c.lineTo(w * u, 0); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = SKIN[1]; c.fillRect(-6 * u, -80 * u, 12 * u, 8 * u);                                         // neck
    }
    function star(c, x, y, r, n, color) { c.fillStyle = color; c.beginPath(); for (var i = 0; i < n * 2; i++) { var a = i * Math.PI / n, rr2 = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } c.closePath(); c.fill(); }

    function bandit(c, u, look, kind) {
        var boss = kind === 'boss', armed = true;
        torso(c, u, boss ? [[0, '#c9c9d2'], [0.4, '#fbfbff'], [0.7, '#e2e2ea'], [1, '#b0b0bb']] : [[0, '#161a22'], [0.4, '#3c4456'], [0.7, '#262c39'], [1, '#12151c']], 28);
        // shirt, tie, lapels
        c.fillStyle = boss ? '#b3121b' : '#f1f1f5'; poly(c, [[-10 * u, -74 * u], [10 * u, -74 * u], [0, -38 * u]]); c.fill();
        c.fillStyle = boss ? '#111' : '#b3201b'; poly(c, [[-3 * u, -72 * u], [3 * u, -72 * u], [5 * u, -46 * u], [0, -38 * u], [-5 * u, -46 * u]]); c.fill();
        c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = Math.max(1, u * 1.3); c.beginPath(); c.moveTo(-10 * u, -74 * u); c.lineTo(-2 * u, -36 * u); c.moveTo(10 * u, -74 * u); c.lineTo(2 * u, -36 * u); c.stroke();
        if (boss) { c.strokeStyle = '#ffd24a'; c.lineWidth = 2.2 * u; c.beginPath(); c.moveTo(-9 * u, -74 * u); c.quadraticCurveTo(0, -56 * u, 9 * u, -74 * u); c.stroke(); }
        // arm holding the gun (left of the body), other arm hanging
        c.fillStyle = boss ? '#dcdce4' : '#2b3140'; c.strokeStyle = '#0a0b0f'; c.lineWidth = Math.max(1.5, u * 1.6); rr(c, 24 * u, -68 * u, 11 * u, 42 * u, 5 * u); c.fill(); c.stroke(); hand(c, u, 30 * u, -25 * u);
        c.beginPath(); c.moveTo(-30 * u, -64 * u); c.lineTo(-12 * u, -66 * u); c.lineTo(-8 * u, -46 * u); c.lineTo(-24 * u, -42 * u); c.closePath(); c.fill(); c.stroke();
        head(c, u, -92 * u, look);
        // lower face covering
        if (!boss) { c.fillStyle = '#c0281f'; c.beginPath(); c.moveTo(-16.5 * u, -91 * u); c.quadraticCurveTo(0, -84 * u, 16.5 * u, -91 * u); c.quadraticCurveTo(14 * u, -74 * u, 0, -69 * u); c.quadraticCurveTo(-14 * u, -74 * u, -16.5 * u, -91 * u); c.fill(); c.strokeStyle = '#4f0e0a'; c.lineWidth = Math.max(1, u * 1.2); c.stroke(); c.fillStyle = '#fff'; [[-8, -84], [0, -80], [8, -84], [-4, -73], [5, -75]].forEach(function (p) { circle(c, p[0] * u, p[1] * u, 1.3 * u); c.fill(); }); }
        else { c.strokeStyle = '#7a1414'; c.lineWidth = 2 * u; c.beginPath(); c.arc(0, -87 * u, 7 * u, 0.2, 2.94); c.stroke(); c.fillStyle = '#ffd24a'; c.fillRect(2 * u, -84 * u, 3 * u, 3 * u); }
        eyes(c, u, -92 * u, look.aim > 0 ? 'aim' : 'idle', boss);
        // hat
        var hc = boss ? ['#fafafa', '#c9c9d0', '#111'] : ['#3a3d47', '#1d1f26', '#7a2a1a'];
        c.fillStyle = lg(c, 0, -134 * u, 0, -104 * u, [[0, hc[0]], [1, hc[1]]]); c.strokeStyle = '#0a0b0f'; c.lineWidth = Math.max(1.5, u * 1.6);
        c.beginPath(); c.ellipse(0, -105 * u, 27 * u, 6.5 * u, 0, 0, 6.2832); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(-15 * u, -105 * u); c.quadraticCurveTo(-17 * u, -130 * u, -6 * u, -131 * u); c.quadraticCurveTo(0, -128 * u, 6 * u, -131 * u); c.quadraticCurveTo(17 * u, -130 * u, 15 * u, -105 * u); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = hc[2]; c.fillRect(-15.5 * u, -113 * u, 31 * u, 6 * u);
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-10 * u, -128 * u, 3 * u, 12 * u);
        hand(c, u, -14 * u, -44 * u);
        gun(c, u, -14 * u, -58 * u, boss ? 1.25 : 1, kind);
    }

    function shotgunner(c, u, look) {
        torso(c, u, [[0, '#2c1a0f'], [0.4, '#7a5033'], [0.7, '#553520'], [1, '#22140b']], 30);
        c.fillStyle = '#c8b58a'; poly(c, [[-10 * u, -74 * u], [10 * u, -74 * u], [0, -40 * u]]); c.fill();                    // vest / shirt
        c.strokeStyle = '#2a1608'; c.lineWidth = Math.max(1, u * 1.4); c.beginPath(); c.moveTo(-14 * u, -74 * u); c.lineTo(-4 * u, -34 * u); c.moveTo(14 * u, -74 * u); c.lineTo(4 * u, -34 * u); c.stroke();
        c.fillStyle = '#d4a017'; [[-9, -60], [9, -60], [-7, -48], [7, -48]].forEach(function (p) { circle(c, p[0] * u, p[1] * u, 2 * u); c.fill(); });
        c.fillStyle = '#553520'; c.strokeStyle = '#1a0d05'; c.lineWidth = Math.max(1.5, u * 1.6); rr(c, 26 * u, -68 * u, 11 * u, 42 * u, 5 * u); c.fill(); c.stroke(); hand(c, u, 31 * u, -25 * u);
        head(c, u, -92 * u, look);
        c.fillStyle = '#3b2412'; c.beginPath(); c.moveTo(-12 * u, -85 * u); c.quadraticCurveTo(0, -79 * u, 12 * u, -85 * u); c.quadraticCurveTo(0, -90 * u, -12 * u, -85 * u); c.fill();    // moustache
        eyes(c, u, -92 * u, look.aim > 0 ? 'aim' : 'idle');
        c.strokeStyle = '#c0392b'; c.lineWidth = 1.6 * u; c.beginPath(); c.moveTo(6 * u, -101 * u); c.lineTo(11 * u, -88 * u); c.stroke();                             // scar
        c.fillStyle = lg(c, 0, -133 * u, 0, -104 * u, [[0, '#3f6b3a'], [1, '#22421f']]); c.strokeStyle = '#0d1a0c'; c.lineWidth = Math.max(1.5, u * 1.6);          // flat cap
        c.beginPath(); c.moveTo(-18 * u, -103 * u); c.quadraticCurveTo(-19 * u, -127 * u, 0, -128 * u); c.quadraticCurveTo(19 * u, -127 * u, 18 * u, -103 * u); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#1e3a1b'; c.beginPath(); c.ellipse(-2 * u, -103 * u, 20 * u, 4.5 * u, 0, 0, 6.2832); c.fill(); c.stroke();
        // double-barrel shotgun aimed at the player
        c.fillStyle = lg(c, -22 * u, 0, 2 * u, 0, [[0, '#3a2412'], [0.5, '#8a5a30'], [1, '#3a2412']]); c.strokeStyle = '#000'; c.lineWidth = Math.max(1, u * 1.2); rr(c, -25 * u, -66 * u, 25 * u, 18 * u, 4 * u); c.fill(); c.stroke();
        [-18, -8].forEach(function (bx) { c.fillStyle = '#050506'; circle(c, bx * u, -58 * u, 5 * u); c.fill(); c.fillStyle = '#5a5f6b'; circle(c, bx * u, -58 * u, 2 * u); c.fill(); });
        hand(c, u, -12 * u, -44 * u);
    }

    function civilian(c, u, look, variant) {
        var shirt = variant ? [[0, '#5b2b6b'], [0.4, '#a565b8'], [0.7, '#7a3f8d'], [1, '#48205a']] : [[0, '#2e6f9e'], [0.4, '#7cc3ee'], [0.7, '#5aa3d3'], [1, '#2a5f88']];
        // raised arms
        c.fillStyle = variant ? '#8a4a9c' : '#5aa3d3'; c.strokeStyle = '#10222f'; c.lineWidth = Math.max(1.5, u * 1.6);
        c.beginPath(); c.moveTo(-26 * u, -64 * u); c.lineTo(-38 * u, -100 * u); c.lineTo(-30 * u, -103 * u); c.lineTo(-17 * u, -68 * u); c.closePath(); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(26 * u, -64 * u); c.lineTo(38 * u, -100 * u); c.lineTo(30 * u, -103 * u); c.lineTo(17 * u, -68 * u); c.closePath(); c.fill(); c.stroke();
        hand(c, u, -35 * u, -108 * u); hand(c, u, 35 * u, -108 * u);
        torso(c, u, shirt, 27);
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-2 * u, -74 * u, 4 * u, 30 * u);
        // hair behind head
        if (variant) { c.fillStyle = '#c96b2b'; c.strokeStyle = '#3a1a08'; c.lineWidth = Math.max(1.5, u * 1.5); c.beginPath(); c.moveTo(-21 * u, -60 * u); c.quadraticCurveTo(-26 * u, -122 * u, 0, -122 * u); c.quadraticCurveTo(26 * u, -122 * u, 21 * u, -60 * u); c.closePath(); c.fill(); c.stroke(); }
        head(c, u, -92 * u, look);
        c.fillStyle = variant ? '#d9782f' : '#4a2f1a'; c.strokeStyle = '#2a1608'; c.lineWidth = Math.max(1.2, u * 1.3);
        c.beginPath(); c.moveTo(-17 * u, -95 * u); c.quadraticCurveTo(-18 * u, -114 * u, 0, -112 * u); c.quadraticCurveTo(18 * u, -114 * u, 17 * u, -95 * u); c.quadraticCurveTo(8 * u, -104 * u, 0, -103 * u); c.quadraticCurveTo(-8 * u, -104 * u, -17 * u, -95 * u); c.fill(); c.stroke();
        eyes(c, u, -92 * u, 'scared');
        c.fillStyle = '#7a1f1f'; c.beginPath(); c.ellipse(0, -80 * u, 3.6 * u, 4.6 * u, 0, 0, 6.2832); c.fill(); c.strokeStyle = '#2a0c0c'; c.lineWidth = Math.max(1, u * 1.1); c.stroke();
        c.fillStyle = 'rgba(120,200,255,.9)'; poly(c, [[19 * u, -108 * u], [22 * u, -100 * u], [16 * u, -100 * u]]); c.fill(); circle(c, 19 * u, -99 * u, 3.4 * u); c.fill();      // sweat drop
        if (!variant) { c.strokeStyle = '#222'; c.lineWidth = 1.6 * u; circle(c, -7.2 * u, -96 * u, 6 * u); c.stroke(); circle(c, 7.2 * u, -96 * u, 6 * u); c.stroke(); c.beginPath(); c.moveTo(-1.2 * u, -96 * u); c.lineTo(1.2 * u, -96 * u); c.stroke(); }
    }

    function heart(c, u, t) {
        var b = Math.sin(t * 6) * 2 * u, y = -46 * u - b;
        glow(c, 0, y, 46 * u, 'rgba(255,90,110,.55)');
        c.fillStyle = lg(c, -22 * u, y - 20 * u, 22 * u, y + 24 * u, [[0, '#ff7d8f'], [0.5, '#e11d3a'], [1, '#8f0d22']]); c.strokeStyle = '#4a0510'; c.lineWidth = Math.max(2, u * 2);
        c.beginPath(); c.moveTo(0, y + 22 * u); c.bezierCurveTo(-34 * u, y - 2 * u, -22 * u, y - 30 * u, 0, y - 12 * u); c.bezierCurveTo(22 * u, y - 30 * u, 34 * u, y - 2 * u, 0, y + 22 * u); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.65)'; c.beginPath(); c.ellipse(-12 * u, y - 10 * u, 5 * u, 3 * u, -0.6, 0, 6.2832); c.fill();
        c.fillStyle = '#fff'; c.font = 'bold ' + Math.round(14 * u) + 'px sans-serif'; c.textAlign = 'center'; c.fillText('+1', 0, y + 44 * u);
    }

    // look: {aim: 0..1 (telegraph progress, 0 = not aiming), flash: 0..1 muzzle flash, dead: 0..1, hit: 0..1, t: seconds, variant}
    // Drawing a person takes ~6 ms on the old tablet, so every variant is drawn once into a small bitmap and then only blitted.
    // Muzzle flashes, knock-out stars, hit shake and fading stay dynamic.
    var SPR = {}, SPR_RS = 2, SPR_W = 200, SPR_H = 190, SPR_OX = 100, SPR_OY = 170;
    function setSpriteScale(k) { k = Math.max(1, Math.min(3, Math.round(k * 10) / 10)); if (k !== SPR_RS) { SPR_RS = k; SPR = {}; } }
    function body(c, kind, u, look) {
        c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, 3 * u, 34 * u, 6 * u, 0, 0, 6.2832); c.fill();       // soft contact shadow
        if (kind === 'h') heart(c, u, look.t || 0);
        else if (kind === 'c') civilian(c, u, look, look.variant);
        else if (kind === 's') shotgunner(c, u, look);
        else bandit(c, u, look, kind === 'B' ? 'boss' : 'bandit');
    }
    function sprite(kind, variant, aim) {
        var key = kind + (variant ? 1 : 0) + (aim ? 1 : 0), sp = SPR[key];
        if (!sp) {
            var cv = document.createElement('canvas'); cv.width = Math.round(SPR_W * SPR_RS); cv.height = Math.round(SPR_H * SPR_RS);
            var g = cv.getContext('2d'); g.scale(SPR_RS, SPR_RS); g.translate(SPR_OX, SPR_OY);
            body(g, kind, 1, { aim: aim ? 1 : 0, flash: 0, hit: 0, dead: 0, variant: variant ? 1 : 0, t: 0 });
            sp = SPR[key] = cv;
        }
        return sp;
    }
    // look: {aim: 0..1 (telegraph progress, 0 = not aiming), flash: 0..1 muzzle flash, dead: 0..1, hit: 0..1, t: seconds, variant}
    function figure(c, kind, x, yb, s, look) {
        var u = s;                                                            // 1 unit = s pixels; a person is ~135 units tall with the hat
        c.save(); c.translate(x, yb);
        if (look.dead > 0) { c.globalAlpha = Math.max(0, 1 - look.dead); c.rotate(look.dead * 0.35 * (look.variant ? -1 : 1)); c.translate(0, look.dead * 46 * u); }
        else if (look.hit > 0) c.translate(Math.sin(look.hit * 40) * 3 * look.hit, 0);
        if (kind === 'h' || root.PO_NOCACHE) { body(c, kind, u, look); }
        else { c.scale(u, u); c.drawImage(sprite(kind, look.variant, look.aim > 0), -SPR_OX, -SPR_OY, SPR_W, SPR_H); c.scale(1 / u, 1 / u); }
        if (look.flash > 0 && (kind === 'b' || kind === 's' || kind === 'B')) {                              // muzzle flash toward the player
            var fx = kind === 's' ? -13 * u : -14 * u, fy = kind === 's' ? -58 * u : -59 * u;
            glow(c, fx, fy, 60 * u, 'rgba(255,230,120,.9)'); star(c, fx, fy, 30 * u * look.flash + 6 * u, 9, '#fff6c2'); star(c, fx, fy, 18 * u * look.flash + 4 * u, 7, '#ff9d2e');
        }
        if (look.dead > 0) { for (var i = 0; i < 3; i++) { var a = look.dead * 9 + i * 2.09; star(c, Math.cos(a) * 26 * u, -128 * u + Math.sin(a) * 6 * u, 6 * u, 5, '#ffe14d'); } }
        c.restore();
    }

    root.PO_ART = { backdrop: backdrop, cover: cover, figure: figure, THEMES: THEMES, star: star, glow: glow, rr: rr, circle: circle, poly: poly, slotBack: slotBack, lg: lg, rgr: rgr, rng: rng, setSpriteScale: setSpriteScale };
})(window);
