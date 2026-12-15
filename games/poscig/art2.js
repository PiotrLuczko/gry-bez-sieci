// Pościg: artwork for the new scenes (bank front, hangar, port, the road) and vehicles. Drawn with canvas code, same shaded cartoon
// style as ../posterunek/art.js, whose people (PO_ART.figure) are reused. Needs PO_ART.
(function (root) {
    'use strict';
    var A = root.PO_ART, lg = A.lg, rgr = A.rgr, rr = A.rr, poly = A.poly, circle = A.circle, glow = A.glow, rng = A.rng;

    // ---- slot scenes (single screen 800 x 450) -----------------------------------------------------------------------
    function sky(c, top, mid, bot, h) { c.fillStyle = lg(c, 0, 0, 0, h, [[0, top], [0.55, mid], [1, bot]]); c.fillRect(0, 0, 800, h); }
    function cloud(c, x, y, s, a) { c.fillStyle = 'rgba(255,255,255,' + a + ')'; [[0, 0, 26], [22, -8, 22], [46, 0, 26], [22, 8, 24]].forEach(function (p) { circle(c, x + p[0] * s, y + p[1] * s, p[2] * s); c.fill(); }); }

    function bankfront(c) {
        var r = rng(5), x, y, i;
        sky(c, '#5aa8ee', '#a9d3f6', '#e8f3fc', 260); cloud(c, 120, 60, 1.2, 0.85); cloud(c, 620, 40, 1, 0.8); cloud(c, 420, 90, 0.8, 0.6);
        for (x = 640; x < 800; x += 34) { var h = 90 + r() * 110; c.fillStyle = 'rgba(96,112,140,.85)'; c.fillRect(x, 260 - h, 32, h + 120); for (i = 0; i < 8; i++) if (r() < 0.55) { c.fillStyle = 'rgba(255,240,180,.7)'; c.fillRect(x + 5 + (i % 3) * 9, 260 - h + 8 + Math.floor(i / 3) * 16, 6, 9); } }
        // bank building
        c.fillStyle = lg(c, 0, 0, 0, 380, [[0, '#e7d9b4'], [1, '#b9a57a']]); c.fillRect(0, 0, 640, 380);
        for (y = 52; y < 380; y += 26) { c.fillStyle = 'rgba(80,60,30,.16)'; c.fillRect(0, y, 640, 1.5); var off = ((y - 52) / 26) % 2 ? 0 : 30; for (x = -off; x < 640; x += 60) c.fillRect(x, y, 1.5, 26); }
        c.fillStyle = lg(c, 0, 0, 0, 52, [[0, '#7d6a44'], [1, '#a89468']]); c.fillRect(0, 0, 640, 52);                        // sign board
        c.fillStyle = '#12351f'; rr(c, 200, 7, 240, 38, 6); c.fill(); c.strokeStyle = '#d4af37'; c.lineWidth = 3; rr(c, 204, 11, 232, 30, 4); c.stroke();
        c.fillStyle = '#f0d27a'; c.font = 'bold 30px Georgia, serif'; c.textAlign = 'center'; c.fillText('BANK', 320, 37);
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, 50, 640, 4); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(0, 0, 640, 2);
        [200, 400].forEach(function (cx) {                                                                                   // round windows above the doors
            c.fillStyle = '#8b7a52'; circle(c, cx, 116, 30); c.fill(); c.fillStyle = lg(c, 0, 90, 0, 142, [[0, '#7fb6e6'], [1, '#2c4a6e']]); circle(c, cx, 116, 24); c.fill();
            c.strokeStyle = '#8b7a52'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx - 24, 116); c.lineTo(cx + 24, 116); c.moveTo(cx, 92); c.lineTo(cx, 140); c.stroke();
        });
        [-2, 638].forEach(function (cx) { c.fillStyle = lg(c, cx, 0, cx + 6, 0, [[0, '#b39f72'], [1, '#e9dcb8']]); c.fillRect(cx, 52, 6, 328); });
        // steps and pavement
        c.fillStyle = '#cfc9bd'; c.fillRect(0, 380, 800, 30); for (x = 0; x < 800; x += 50) { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x, 380, 1.5, 30); }
        c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(0, 380, 800, 2); c.fillStyle = '#9a968c'; c.fillRect(0, 408, 800, 4);
        [[155, 245], [355, 445]].forEach(function (d) { c.fillStyle = lg(c, 0, 372, 0, 396, [[0, '#e6dcc0'], [1, '#a89a76']]); c.fillRect(d[0] - 12, 372, d[1] - d[0] + 24, 12); c.fillRect(d[0] - 24, 384, d[1] - d[0] + 48, 10); });
        c.fillStyle = lg(c, 0, 412, 0, 450, [[0, '#3f4149'], [1, '#26282e']]); c.fillRect(0, 412, 800, 38); c.fillStyle = '#e8d24a'; for (x = 10; x < 800; x += 90) c.fillRect(x, 436, 44, 4);
        // shop next door with an awning
        c.fillStyle = '#e8d8b8'; c.fillRect(640, 210, 160, 170); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(640, 210, 6, 170);
        for (i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f5f5f5' : '#c53a32'; poly(c, [[646 + i * 19, 236], [646 + (i + 1) * 19, 236], [640 + (i + 1) * 20, 262], [634 + i * 20, 262]]); c.fill(); }
        c.fillStyle = lg(c, 0, 262, 0, 340, [[0, '#8fc4ea'], [1, '#476b8e']]); rr(c, 660, 272, 100, 70, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.18)'; poly(c, [[672, 272], [700, 272], [676, 342], [660, 342]]); c.fill();
        c.fillStyle = '#2a2a2a'; c.font = 'bold 15px sans-serif'; c.fillText('SKLEP', 720, 226);
        c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, 379, 800, 3);
    }

    function shed(c, wall, roofTxt, sign, dusk) {
        var x, y;
        c.fillStyle = lg(c, 0, 0, 0, 380, [[0, wall[0]], [0.5, wall[1]], [1, wall[2]]]); c.fillRect(0, 0, 640, 380);
        for (x = 0; x < 640; x += 24) { c.fillStyle = lg(c, x, 0, x + 24, 0, [[0, 'rgba(255,255,255,.14)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,.24)']]); c.fillRect(x, 50, 24, 330); }
        [[196, 20], [292, 18]].forEach(function (b) { c.fillStyle = lg(c, 0, b[0], 0, b[0] + b[1], [[0, 'rgba(255,255,255,.25)'], [0.3, 'rgba(0,0,0,.1)'], [1, 'rgba(0,0,0,.4)']]); c.fillRect(0, b[0], 640, b[1]); for (x = 12; x < 640; x += 36) { c.fillStyle = 'rgba(255,255,255,.4)'; circle(c, x, b[0] + b[1] / 2, 2.2); c.fill(); } });
        c.fillStyle = lg(c, 0, 0, 0, 50, [[0, '#23262b'], [1, '#3a3e46']]); c.fillRect(0, 0, 640, 50);
        c.fillStyle = sign[0]; rr(c, 190, 8, 260, 34, 5); c.fill(); c.fillStyle = sign[1]; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.fillText(roofTxt, 320, 34);
        c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 50, 640, 4);
        c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, 379, 640, 3);
    }

    function hangar(c) {
        var r = rng(9), x, i;
        sky(c, '#2c2a6b', '#e2678a', '#ffc27a', 300);
        for (i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.2 + r() * 0.5) + ')'; c.fillRect(r() * 800, r() * 120, 1.4, 1.4); }
        glow(c, 720, 300, 220, 'rgba(255,190,110,.55)');
        c.fillStyle = 'rgba(58,44,84,.85)'; for (x = 640; x < 800; x += 26) c.fillRect(x, 265 + r() * 20, 26, 60);                    // far hills
        c.fillStyle = '#4b4f58'; c.fillRect(756, 170, 14, 135); c.fillStyle = lg(c, 0, 148, 0, 176, [[0, '#9fd6ff'], [1, '#3a5f8a']]); rr(c, 738, 148, 50, 26, 5); c.fill();      // control tower
        c.fillStyle = '#2c2f36'; c.fillRect(734, 172, 58, 5); glow(c, 763, 160, 40, 'rgba(180,230,255,.5)');
        c.fillStyle = lg(c, 0, 300, 0, 450, [[0, '#575a63'], [1, '#2a2c32']]); c.fillRect(0, 300, 800, 150);                       // tarmac
        c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; for (x = 0; x < 9; x++) { c.beginPath(); c.moveTo(640 + x * 20, 302); c.lineTo(560 + x * 90 - 100, 450); c.stroke(); }
        c.fillStyle = '#f0c400'; for (x = 650; x < 800; x += 60) c.fillRect(x, 400, 34, 5);
        for (i = 0; i < 6; i++) { glow(c, 650 + i * 30, 318 + i * 2, 12, 'rgba(120,200,255,.8)'); }
        shed(c, ['#8a9bb0', '#657386', '#465361'], 'HANGAR 3', ['#f0c400', '#1b1b1b']);
        c.save(); c.beginPath(); c.rect(0, 380, 640, 13); c.clip(); c.fillStyle = '#e6b800'; c.fillRect(0, 380, 640, 13); c.fillStyle = '#1b1b1b'; for (x = -20; x < 660; x += 28) { poly(c, [[x, 393], [x + 14, 393], [x + 26, 380], [x + 12, 380]]); c.fill(); } c.restore();
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 379, 800, 3);
    }

    function port(c) {
        var r = rng(13), x, i;
        sky(c, '#3f8fe0', '#8ec9f2', '#dff1fb', 250); cloud(c, 90, 70, 1.1, 0.8); cloud(c, 540, 50, 0.9, 0.7); cloud(c, 700, 110, 0.8, 0.6);
        c.fillStyle = lg(c, 0, 250, 0, 380, [[0, '#4aa3c9'], [1, '#1c5a86']]); c.fillRect(0, 250, 800, 140);                       // sea
        for (i = 0; i < 40; i++) { c.strokeStyle = 'rgba(255,255,255,' + (0.1 + r() * 0.2) + ')'; c.lineWidth = 1.5; var wx = r() * 800, wy = 262 + r() * 110; c.beginPath(); c.moveTo(wx, wy); c.quadraticCurveTo(wx + 8, wy - 3, wx + 16, wy); c.stroke(); }
        c.fillStyle = '#e8b400';                                                                                                    // gantry crane
        c.fillRect(732, 40, 10, 340); c.fillRect(780, 40, 10, 340); c.fillRect(726, 40, 70, 12); c.fillRect(640, 60, 160, 8); c.fillStyle = '#ffd94a'; c.fillRect(640, 60, 160, 2);
        c.strokeStyle = '#c99700'; c.lineWidth = 3; c.beginPath(); for (i = 0; i < 6; i++) { c.moveTo(732, 60 + i * 55); c.lineTo(790, 115 + i * 55); c.moveTo(790, 60 + i * 55); c.lineTo(732, 115 + i * 55); } c.stroke();
        for (i = 0; i < 4; i++) { c.fillStyle = '#e8e8ee'; c.font = '20px sans-serif'; }
        c.fillStyle = '#d7d2c4'; c.fillRect(0, 380, 800, 70); c.fillStyle = lg(c, 0, 380, 0, 450, [[0, 'rgba(255,255,255,.3)'], [1, 'rgba(0,0,0,.35)']]); c.fillRect(0, 380, 800, 70);
        c.fillStyle = '#f0c400'; c.fillRect(0, 410, 800, 4); for (x = 40; x < 800; x += 110) { c.fillStyle = '#2a2a2a'; rr(c, x, 396, 14, 14, 3); c.fill(); }
        shed(c, ['#a4553a', '#83402b', '#5e2c1e'], 'PORT 7', ['#0d3b66', '#f4f4f4']);
        [['#c9392f', 6], ['#2f6fd0', 60], ['#e8a91e', 114], ['#2a9d6a', 168], ['#7b3fb0', 222], ['#c9392f', 276], ['#2f6fd0', 330], ['#e8a91e', 384], ['#2a9d6a', 438], ['#7b3fb0', 492], ['#c9392f', 546]].forEach(function (b) {   // containers on the roof (not over the sign)
            if (b[1] > 150 && b[1] < 460) return;
            c.fillStyle = b[0]; c.fillRect(b[1], 6, 50, 24); c.fillStyle = 'rgba(0,0,0,.28)'; for (var k = 0; k < 6; k++) c.fillRect(b[1] + 4 + k * 8, 8, 2, 20); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(b[1], 6, 50, 2);
        });
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, 379, 800, 3);
    }

    // ---- covers for the new scenes -----------------------------------------------------------------------------------
    function policeCar(c, x, y, w, h) {                                        // front of a police car
        c.fillStyle = lg(c, 0, y, 0, y + h, [[0, '#f4f6fb'], [1, '#aeb6c6']]); rr(c, x, y + 20, w, h - 20, 8); c.fill();
        c.fillStyle = '#1f4fb0'; c.fillRect(x, y + 44, w, 12); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x + 4, y + 22, w - 8, 2);
        c.fillStyle = lg(c, 0, y, 0, y + 24, [[0, '#7fb6e6'], [1, '#2c4a6e']]); poly(c, [[x + 14, y + 22], [x + 24, y + 4], [x + w - 24, y + 4], [x + w - 14, y + 22]]); c.fill();
        c.fillStyle = '#c62828'; rr(c, x + w / 2 - 26, y - 2, 24, 8, 3); c.fill(); c.fillStyle = '#1e5bd8'; rr(c, x + w / 2 + 2, y - 2, 24, 8, 3); c.fill();       // light bar
        c.fillStyle = '#fff6c0'; rr(c, x + 8, y + 32, 20, 10, 4); c.fill(); rr(c, x + w - 28, y + 32, 20, 10, 4); c.fill();
        c.fillStyle = '#20232a'; rr(c, x + w / 2 - 22, y + 58, 44, 12, 3); c.fill(); c.fillStyle = '#20232a'; c.fillRect(x + 10, y + h - 6, 24, 8); c.fillRect(x + w - 34, y + h - 6, 24, 8);
        c.fillStyle = '#1e3a8a'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.fillText('POLICJA', x + w / 2, y + 52);
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x, y + h - 5, w, 5);
    }
    function cart(c, x, y, w, h) {                                             // luggage cart with suitcases
        c.fillStyle = '#3a3f48'; c.fillRect(x, y + h - 22, w, 10); c.fillRect(x + 6, y + h - 12, 8, 12); c.fillRect(x + w - 14, y + h - 12, 8, 12);
        [['#c0392b', 8, 6, 34, 40], ['#2c6fb5', 44, 14, 40, 32], ['#e0a52b', 86, 4, 30, 42]].forEach(function (b) { c.fillStyle = lg(c, b[1], b[2], b[1] + b[3], b[2], [[0, b[0]], [1, 'rgba(0,0,0,.6)']]); rr(c, x + b[1], y + b[2] + 10, b[3] * (w / 128), b[4] + 20, 4); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#222'; c.fillRect(x + b[1] + 8, y + b[2] + 8, 12, 4); });
        c.strokeStyle = '#8b9099'; c.lineWidth = 4; c.strokeRect(x + 2, y + 6, w - 4, h - 28);
        c.fillStyle = '#111'; circle(c, x + 18, y + h, 8); c.fill(); circle(c, x + w - 18, y + h, 8); c.fill();
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x, y + h - 5, w, 5);
    }
    function container(c, x, y, w, h, col, label) {
        c.fillStyle = lg(c, 0, y, 0, y + h, [[0, col[0]], [1, col[1]]]); c.fillRect(x, y, w, h);
        for (var i = 0; i < 9; i++) { c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x + 8 + i * (w - 16) / 8, y + 4, 3, h - 8); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x + 11 + i * (w - 16) / 8, y + 4, 2, h - 8); }
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x, y, w, 3); c.fillStyle = '#e8e8ee'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.fillText(label || 'CARGO', x + w / 2, y + 22);
        c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 3; c.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x, y + h - 5, w, 5);
    }
    function cover(c, slot, theme) {
        if (slot.noframe) return;
        if (slot.type === 'crate') {
            var x = slot.x - slot.w / 2;
            if (theme === 'bankfront') policeCar(c, x, slot.y, slot.w, slot.h);
            else if (theme === 'hangar') container(c, x, slot.y, slot.w, slot.h, ['#9aa8bd', '#566178'], 'BAGAŻ');
            else container(c, x, slot.y, slot.w, slot.h, slot.col || ['#c9392f', '#7e1f19']);
        } else A.cover(c, slot, theme === 'bankfront' ? 'bank' : theme === 'hangar' ? 'warehouse' : 'warehouse');
    }
    function slotBack(c, slot, theme) { if (slot.noframe) return; A.slotBack(c, slot, theme === 'bankfront' ? 'bank' : 'warehouse'); }
    var SCENES = { bankfront: bankfront, hangar: hangar, port: port };
    function backdrop(c, theme, slots) { SCENES[theme](c); slots.forEach(function (s) { slotBack(c, s, theme); }); c.fillStyle = rgr(c, 400, 225, 200, 520, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.3)']]); c.fillRect(0, 0, 800, 450); }

    // ---- vehicles used in the slot scenes ------------------------------------------------------------------------------
    function wheel(c, x, y, r) { c.fillStyle = '#111'; circle(c, x, y, r); c.fill(); c.fillStyle = lg(c, x - r, 0, x + r, 0, [[0, '#8b9099'], [0.5, '#e6e8ee'], [1, '#6a6f78']]); circle(c, x, y, r * 0.55); c.fill(); c.fillStyle = '#333'; circle(c, x, y, r * 0.18); c.fill(); }
    function vanSide(c, x, yb, s, open) {                                      // getaway van, side view, faces right
        c.save(); c.translate(x, yb); c.scale(s, s);
        c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(0, 2, 92, 8, 0, 0, 6.2832); c.fill();
        c.fillStyle = lg(c, 0, -92, 0, -10, [[0, '#4a5c86'], [0.5, '#27365a'], [1, '#141d33']]); c.strokeStyle = '#0a0f1c'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(-88, -14); c.lineTo(-88, -84); c.quadraticCurveTo(-88, -92, -80, -92); c.lineTo(20, -92); c.lineTo(58, -60); c.lineTo(86, -54); c.quadraticCurveTo(92, -52, 92, -44); c.lineTo(92, -14); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = lg(c, 0, -86, 0, -56, [[0, '#9ed3ff'], [1, '#2d4e78']]); poly(c, [[28, -86], [54, -60], [30, -60]]); c.fill(); c.strokeStyle = '#0a0f1c'; c.lineWidth = 2; c.stroke();
        c.fillStyle = 'rgba(20,30,50,.9)'; rr(c, -74, -84, 96, 28, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.12)'; poly(c, [[-66, -84], [-46, -84], [-64, -56], [-74, -56]]); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-20, -52); c.lineTo(-20, -18); c.stroke();
        c.fillStyle = '#e2b12a'; c.fillRect(-88, -40, 180, 6);
        if (open) { c.fillStyle = '#05070c'; c.fillRect(-46, -52, 44, 36); c.fillStyle = '#27365a'; poly(c, [[-46, -52], [-64, -46], [-64, -14], [-46, -16]]); c.fill(); c.strokeStyle = '#0a0f1c'; c.stroke(); }
        c.fillStyle = '#fff2a8'; rr(c, 84, -46, 8, 10, 3); c.fill(); c.fillStyle = '#d21f1f'; c.fillRect(-90, -62, 4, 12);
        wheel(c, -52, -14, 15); wheel(c, 56, -14, 15); c.restore();
    }

    function plane(c, px, s) {                                                 // airliner facing right; tail at px; the rear airstair door is at px + 118
        c.save(); c.translate(px, 0); c.scale(s, s);
        c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(230, 376, 260, 9, 0, 0, 6.2832); c.fill();
        c.fillStyle = lg(c, 0, 90, 0, 190, [[0, '#f7f9ff'], [1, '#aeb9d0']]); c.strokeStyle = '#59627a'; c.lineWidth = 2.5;                    // tail fin
        c.beginPath(); c.moveTo(20, 254); c.lineTo(58, 96); c.lineTo(112, 96); c.lineTo(132, 254); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#1f4fb0'; poly(c, [[44, 150], [64, 96], [100, 96], [96, 140]]); c.fill();
        c.fillStyle = lg(c, 0, 240, 0, 340, [[0, '#ffffff'], [0.6, '#dfe5f2'], [1, '#98a4bd']]);                                              // fuselage
        c.beginPath(); c.moveTo(0, 262); c.quadraticCurveTo(0, 246, 30, 246); c.lineTo(470, 246); c.quadraticCurveTo(640, 250, 660, 300); c.quadraticCurveTo(640, 336, 470, 338); c.lineTo(40, 338); c.quadraticCurveTo(0, 336, 0, 296); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#1f4fb0'; c.fillRect(20, 312, 520, 8); c.fillStyle = '#c62828'; c.fillRect(20, 322, 520, 3);
        for (var i = 0; i < 12; i++) { c.fillStyle = '#26364f'; rr(c, 190 + i * 26, 268, 14, 18, 6); c.fill(); }
        c.fillStyle = '#26364f'; poly(c, [[590, 262], [640, 276], [636, 290], [590, 288]]); c.fill();
        c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(66, 262, 60, 68);                                                                        // open rear door
        c.strokeStyle = '#3a4258'; c.lineWidth = 3; c.strokeRect(66, 262, 60, 68);
        c.fillStyle = lg(c, 0, 300, 0, 380, [[0, '#a6adbb'], [1, '#6a7180']]); poly(c, [[66, 330], [126, 330], [190, 378], [140, 378]]); c.fill();       // airstair
        c.strokeStyle = '#4b5263'; c.lineWidth = 2; for (i = 0; i < 6; i++) { c.beginPath(); c.moveTo(78 + i * 12, 333 + i * 7.5); c.lineTo(126 + i * 12, 333 + i * 7.5 - 0); c.stroke(); }
        c.strokeStyle = '#333'; c.lineWidth = 3; c.beginPath(); c.moveTo(66, 300); c.lineTo(128, 300); c.lineTo(190, 350); c.stroke();
        c.fillStyle = lg(c, 0, 300, 0, 360, [[0, '#eef1f8'], [1, '#8d97ad']]); c.strokeStyle = '#59627a'; c.lineWidth = 2.5;                    // wing and engine
        c.beginPath(); c.moveTo(250, 320); c.lineTo(520, 322); c.lineTo(420, 350); c.lineTo(250, 344); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = lg(c, 0, 336, 0, 376, [[0, '#dfe5f2'], [1, '#7c869c']]); rr(c, 330, 340, 70, 34, 14); c.fill(); c.stroke(); c.fillStyle = '#1f2430'; circle(c, 398, 357, 12); c.fill();
        wheel(c, 300, 366, 12); wheel(c, 560, 366, 11);
        c.restore();
    }

    function ship(c, px, s) {                                                  // cargo ship facing right; the bridge window (perch) is at px + 130
        c.save(); c.translate(px, 0); c.scale(s, s);
        c.fillStyle = lg(c, 0, 320, 0, 392, [[0, '#8f2a22'], [0.5, '#5b1a15'], [1, '#2a0d0a']]); c.strokeStyle = '#1a0806'; c.lineWidth = 3;      // hull
        c.beginPath(); c.moveTo(0, 314); c.lineTo(700, 314); c.lineTo(650, 388); c.lineTo(30, 388); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = '#e8e8ee'; c.fillRect(6, 310, 690, 8); c.fillStyle = '#1f4fb0'; c.fillRect(20, 346, 640, 3);
        c.fillStyle = 'rgba(255,255,255,.55)'; c.font = 'bold 20px sans-serif'; c.textAlign = 'left'; c.fillText('BLACK PEARL', 50, 340);
        c.fillStyle = lg(c, 0, 180, 0, 312, [[0, '#ffffff'], [1, '#b8c0d0']]); c.strokeStyle = '#59627a'; c.lineWidth = 2.5;                          // superstructure
        rr(c, 70, 232, 200, 80, 4); c.fill(); c.stroke(); rr(c, 100, 190, 150, 44, 4); c.fill(); c.stroke(); rr(c, 130, 156, 80, 36, 4); c.fill(); c.stroke();
        c.fillStyle = '#24344f'; for (var i = 0; i < 6; i++) { c.fillRect(82 + i * 30, 256, 18, 14); } c.fillRect(140, 168, 60, 14);
        c.fillStyle = '#c62828'; rr(c, 178, 100, 26, 56, 3); c.fill(); c.fillStyle = '#111'; c.fillRect(178, 100, 26, 10);
        c.fillStyle = '#1b1e26'; c.fillRect(230, 130, 3, 26);
        [['#2f6fd0', 300], ['#e8a91e', 356], ['#2a9d6a', 412], ['#c9392f', 468], ['#7b3fb0', 524]].forEach(function (b) { container(c, b[1], 258, 54, 52, [b[0], 'rgba(0,0,0,.6)']); container(c, b[1], 206, 54, 52, [b[0], 'rgba(0,0,0,.55)']); });
        c.strokeStyle = '#d8dae2'; c.lineWidth = 2; c.beginPath(); c.moveTo(6, 296); c.lineTo(66, 296); c.moveTo(6, 296); c.lineTo(6, 314); c.stroke();
        c.restore();
    }
    function gangway(c, x0, y0, x1, y1) {                                     // plank from quay to ship
        c.strokeStyle = '#7a5a33'; c.lineWidth = 9; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
        c.strokeStyle = '#c99a5b'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0, y0 - 3); c.lineTo(x1, y1 - 3); c.stroke();
    }

    function runnerBody(c, x, yb, s, phase, flip) {                            // legs and money bag for a running bandit (the upper body is PO_ART.figure)
        c.save(); c.translate(x, yb); c.scale(flip * s, s);
        var sw = Math.sin(phase) * 22, sw2 = Math.sin(phase + Math.PI) * 22;
        [[sw, '#1a1e28'], [sw2, '#232936']].forEach(function (l) {
            c.fillStyle = l[1]; c.strokeStyle = '#0a0b0f'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-9, -4); c.lineTo(9, -4); c.lineTo(9 + l[0] * 0.9, 34); c.lineTo(-9 + l[0] * 0.9, 34); c.closePath(); c.fill(); c.stroke();
            c.fillStyle = '#0b0c10'; rr(c, -12 + l[0] * 0.9, 32, 26, 12, 5); c.fill();
        });
        c.restore();
    }
    function moneyBag(c, x, y, s) {
        c.fillStyle = lg(c, x - 16 * s, 0, x + 16 * s, 0, [[0, '#8d8577'], [0.5, '#d8d0bd'], [1, '#7d7568']]); c.strokeStyle = '#3a3428'; c.lineWidth = 2;
        c.beginPath(); c.ellipse(x, y, 17 * s, 20 * s, 0, 0, 6.2832); c.fill(); c.stroke(); c.fillStyle = '#3a3428'; c.fillRect(x - 5 * s, y - 24 * s, 10 * s, 6 * s);
        c.fillStyle = '#0d7a35'; c.font = 'bold ' + Math.round(20 * s) + 'px sans-serif'; c.textAlign = 'center'; c.fillText('$', x, y + 7 * s);
    }

    // hostage held by a bandit: the hostage stands in front, the bandit hides behind and holds a gun to the head
    function hostageGroup(c, x, yb, s, look) {
        var l2 = { aim: look.aim, flash: look.flash, hit: look.hit, dead: look.dead, variant: look.variant, t: look.t };
        c.save(); c.translate(x + 10 * s, yb - 6 * s); A.figure(c, 'b', 0, 0, s * 0.98, { aim: look.aim > 0 ? look.aim : 0, flash: 0, hit: look.hit, dead: 0, variant: look.variant, t: look.t }); c.restore();
        c.save(); c.translate(x - 22 * s, yb + 8 * s);
        A.figure(c, 'c', 0, 0, s * 0.9, { aim: 0, flash: 0, hit: 0, dead: 0, variant: look.variant ? 0 : 1, t: look.t }); c.restore();
        var gx = x + 6 * s, gy = yb - 94 * s;                                                               // gun at the hostage's temple
        c.fillStyle = '#15171c'; c.strokeStyle = '#000'; c.lineWidth = 1.5; rr(c, gx - 14 * s, gy - 4 * s, 26 * s, 9 * s, 2); c.fill(); c.stroke();
        if (look.flash > 0) { glow(c, gx - 16 * s, gy, 50 * s, 'rgba(255,230,120,.9)'); A.star(c, gx - 16 * s, gy, 24 * s * look.flash + 5 * s, 9, '#fff6c2'); }
    }

    // ---- the road (pseudo 3D) ------------------------------------------------------------------------------------------
    var HOR = 176, ROAD_BOTTOM = 450, LANE = 300;
    function roadSky(c, day) {
        var g = day === 'dusk' ? [['#3a2f78', 0], ['#e06a86', 0.6], ['#ffc08a', 1]] : [['#4c9fe8', 0], ['#a8d4f6', 0.7], ['#e6f3fc', 1]];
        c.fillStyle = lg(c, 0, 0, 0, HOR, g.map(function (a) { return [a[1], a[0]]; })); c.fillRect(0, 0, 800, HOR + 2);
        cloud(c, 130, 60, 1.1, 0.8); cloud(c, 560, 44, 0.9, 0.7); cloud(c, 380, 96, 0.7, 0.55);
        var r = rng(3); for (var x = 0; x < 800; x += 22) { var h = 20 + r() * 60; c.fillStyle = 'rgba(88,104,140,' + (0.55 + r() * 0.2) + ')'; c.fillRect(x, HOR - h, 24, h + 4); }
        c.fillStyle = lg(c, 0, HOR - 2, 0, HOR + 30, [[0, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(0, HOR - 2, 800, 32);
    }
    function proj(z, lane) { var q = 6 / z; return { q: q, x: 400 + lane * LANE * q, y: HOR + (ROAD_BOTTOM - HOR) * q }; }
    function quad(c, za, zb, l0, l1, col) { var a = proj(za, l0), b = proj(zb, l0), a2 = proj(za, l1), b2 = proj(zb, l1); c.fillStyle = col; poly(c, [[a.x, a.y], [a2.x, a2.y], [b2.x, b2.y], [b.x, b.y]]); c.fill(); }
    function drawRoadStatic(c, night) {                                        // ground, pavement, asphalt and the yellow edge lines: drawn once into the background
        c.fillStyle = lg(c, 0, HOR, 0, ROAD_BOTTOM, [[0, night ? '#4a5a44' : '#7ea35a'], [1, night ? '#2f3b2c' : '#4f7a3a']]); c.fillRect(0, HOR, 800, ROAD_BOTTOM - HOR);
        quad(c, 6, 200, -2.05, 2.05, '#9c9a94'); quad(c, 6, 200, -1.62, 1.62, '#d8d3c6'); quad(c, 6, 200, -1.5, 1.5, '#43454d');
        quad(c, 6, 200, -1.5, -1.47, '#f0d54a'); quad(c, 6, 200, 1.47, 1.5, '#f0d54a');
    }
    function drawDashes(c, scroll) {                                           // white dashes between the lanes, they scroll with the speed
        var phase = scroll % 4;
        for (var i = 0; i < 16; i++) {
            var z0 = 6 + (i * 4 - phase), z1 = z0 + 2; if (z1 < 6.5) continue; z0 = Math.max(6, z0);
            quad(c, z0, z1, -0.525, -0.475, '#e8e8ee'); quad(c, z0, z1, 0.475, 0.525, '#e8e8ee');
        }
    }
    function tree(c, x, y, s) { c.fillStyle = '#5a3d22'; c.fillRect(x - 5 * s, y - 60 * s, 10 * s, 60 * s); var g = rgr(c, x - 12 * s, y - 100 * s, 4 * s, 56 * s, [[0, '#57b04a'], [1, '#1f5c26']]); c.fillStyle = g; circle(c, x, y - 92 * s, 44 * s); c.fill(); circle(c, x - 26 * s, y - 72 * s, 30 * s); c.fill(); circle(c, x + 26 * s, y - 74 * s, 30 * s); c.fill(); }
    function lamp(c, x, y, s, side) { c.fillStyle = '#3a3d44'; c.fillRect(x - 3 * s, y - 150 * s, 6 * s, 150 * s); poly(c, [[x - 3 * s, y - 150 * s], [x + 3 * s, y - 150 * s], [x - side * 40 * s, y - 158 * s], [x - side * 40 * s, y - 152 * s]]); c.fill(); c.fillStyle = '#fff3b0'; rr(c, x - side * 50 * s, y - 160 * s, 16 * s, 7 * s, 3 * s); c.fill(); }
    function building(c, x, y, s, side, hue) {
        var w = 220 * s, h = 250 * s, bx = side < 0 ? x - w : x;
        c.fillStyle = lg(c, bx, 0, bx + w, 0, [[0, 'hsl(' + hue + ',22%,62%)'], [1, 'hsl(' + hue + ',22%,42%)']]); c.fillRect(bx, y - h, w, h);
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(bx, y - h, w, 6 * s);
        for (var r = 0; r < 5; r++) for (var k = 0; k < 4; k++) { c.fillStyle = (r * 3 + k) % 5 === 0 ? '#ffd97a' : '#26344a'; c.fillRect(bx + (16 + k * 50) * s, y - h + (22 + r * 44) * s, 28 * s, 28 * s); }
    }

    // rear views of vehicles; x = centre, yb = ground
    function sedan(c, x, yb, s, col, look) {
        look = look || {}; c.save(); c.translate(x, yb); c.scale(s, s);
        c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(0, 2, 108, 12, 0, 0, 6.2832); c.fill();
        c.fillStyle = '#0d0e12'; rr(c, -92, -44, 34, 46, 5); c.fill(); rr(c, 58, -44, 34, 46, 5); c.fill();
        var body = lg(c, 0, -84, 0, -20, [[0, col[0]], [1, col[1]]]);
        c.fillStyle = lg(c, 0, -128, 0, -80, [[0, col[0]], [1, col[1]]]); c.strokeStyle = 'rgba(0,0,0,.65)'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(-72, -80); c.lineTo(-54, -126); c.lineTo(54, -126); c.lineTo(72, -80); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = lg(c, 0, -122, 0, -84, [[0, '#8fd0ff'], [1, '#1f3a5c']]); poly(c, [[-58, -86], [-44, -120], [44, -120], [58, -86]]); c.fill();
        c.fillStyle = 'rgba(255,255,255,.18)'; poly(c, [[-50, -118], [-28, -118], [-44, -88], [-58, -88]]); c.fill();
        c.fillStyle = body; c.strokeStyle = 'rgba(0,0,0,.7)'; rr(c, -100, -84, 200, 62, 14); c.fill(); c.stroke();
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-96, -52, 192, 3); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-94, -82, 188, 3);
        c.fillStyle = '#d82020'; rr(c, -95, -76, 34, 18, 4); c.fill(); rr(c, 61, -76, 34, 18, 4); c.fill(); c.fillStyle = 'rgba(255,200,200,.7)'; c.fillRect(-92, -74, 28, 4); c.fillRect(64, -74, 28, 4);
        c.fillStyle = '#1a1c22'; rr(c, -102, -34, 204, 16, 6); c.fill(); c.fillStyle = '#f2f2f5'; rr(c, -26, -50, 52, 20, 3); c.fill(); c.fillStyle = '#222'; c.font = 'bold 12px monospace'; c.textAlign = 'center'; c.fillText('PO 1337', 0, -35);
        c.fillStyle = '#0d0e12'; rr(c, -88, -22, 30, 22, 4); c.fill(); rr(c, 58, -22, 30, 22, 4); c.fill();
        c.restore();
    }
    function sedanGun(c, x, yb, s, look) {                                     // the gunman leans out of a side window, tilted outward (dynamic, drawn over the cached car)
        var side = look.side || 1;
        c.save(); c.translate(x, yb); c.scale(s, s); c.beginPath(); c.rect(-190, -220, 380, 154); c.clip();       // his lower body stays inside the car
        c.translate(side * 84, -70 + (1 - look.pop) * 80); c.rotate(side * 0.26); A.figure(c, 'b', 0, 0, 0.66, look.fig); c.restore();
    }
    function bikeRider(c, x, yb, s, look) { c.save(); c.translate(x, yb); c.scale(s, s); c.translate(0, -70); A.figure(c, 'b', 0, 0, 0.6, look.fig); c.restore(); }
    function bike(c, x, yb, s, look) {
        c.save(); c.translate(x, yb); c.scale(s, s);
        c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(0, 2, 44, 7, 0, 0, 6.2832); c.fill();
        c.fillStyle = '#0d0e12'; rr(c, -14, -64, 28, 66, 12); c.fill(); c.fillStyle = '#3a3d46'; rr(c, -6, -58, 12, 54, 6); c.fill();
        c.fillStyle = lg(c, -34, 0, 34, 0, [[0, '#7a0f0f'], [0.5, '#e23a30'], [1, '#6a0b0b']]); rr(c, -30, -84, 60, 34, 12); c.fill(); c.strokeStyle = '#2a0505'; c.lineWidth = 2.5; c.stroke();
        c.fillStyle = '#ffd2d2'; rr(c, -8, -78, 16, 7, 3); c.fill();
        c.fillStyle = '#20222a'; rr(c, -42, -60, 10, 40, 5); c.fill(); rr(c, 32, -60, 10, 40, 5); c.fill();
        c.fillStyle = '#15171d'; rr(c, -34, -20, 14, 22, 4); c.fill(); rr(c, 20, -20, 14, 22, 4); c.fill();
        c.restore();
    }
    function truckGun(c, x, yb, s, look) {                                     // the gunner leans out of the cab window beside the box (dynamic)
        var side = look.side || 1;
        c.save(); c.translate(x, yb); c.scale(s, s); c.beginPath(); c.rect(-300, -300, 600, 204); c.clip();
        c.translate(side * 128, -96 + (1 - look.pop) * 90); c.rotate(side * 0.32); A.figure(c, 'B', 0, 0, 0.9, look.fig); c.restore();
    }
    function truck(c, x, yb, s, look) {
        c.save(); c.translate(x, yb); c.scale(s, s);
        c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(0, 2, 150, 14, 0, 0, 6.2832); c.fill();
        c.fillStyle = '#0d0e12'; rr(c, -124, -60, 44, 62, 6); c.fill(); rr(c, 80, -60, 44, 62, 6); c.fill();
        c.fillStyle = lg(c, -130, 0, 130, 0, [[0, '#4d535e'], [0.5, '#8d95a3'], [1, '#444a55']]); c.strokeStyle = '#15171c'; c.lineWidth = 3; rr(c, -132, -214, 264, 178, 8); c.fill(); c.stroke();
        c.fillStyle = '#0a0b0f'; rr(c, -110, -196, 220, 146, 4); c.fill();                                                              // opening
        var op = look.open || 0, lw = 14 + (1 - op) * 114;                                                                   // door leaves swing out to slivers at the edges
        c.fillStyle = lg(c, 0, -200, 0, -50, [[0, '#7b8390'], [1, '#535a66']]); c.strokeStyle = '#15171c'; c.lineWidth = 3;
        poly(c, [[-132, -214], [-132 + lw, -214], [-132 + lw, -44], [-132, -44]]); c.fill(); c.stroke();
        poly(c, [[132 - lw, -214], [132, -214], [132, -44], [132 - lw, -44]]); c.fill(); c.stroke();
        c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-132 + lw * 0.5, -200); c.lineTo(-132 + lw * 0.5, -60); c.moveTo(132 - lw * 0.5, -200); c.lineTo(132 - lw * 0.5, -60); c.stroke();
        c.fillStyle = '#c62828'; c.fillRect(-124, -60, 30, 12); c.fillRect(94, -60, 30, 12);
        c.fillStyle = '#1a1c22'; rr(c, -134, -42, 268, 14, 4); c.fill(); c.fillStyle = '#f2f2f5'; rr(c, -26, -40, 52, 14, 3); c.fill();
        c.fillStyle = '#e8e8ee'; c.font = 'bold 16px sans-serif'; c.textAlign = 'center'; c.fillText('OPANCERZONY', 0, -204 + 0);
        c.restore();
    }
    function barrelFace(c, rot) {
        c.save(); c.rotate(rot); c.fillStyle = rgr(c, -8, -10, 4, 40, [[0, '#ff6b5a'], [1, '#8a1410']]); c.strokeStyle = '#2a0503'; c.lineWidth = 3; circle(c, 0, 0, 32); c.fill(); c.stroke();
        c.strokeStyle = '#f4d03f'; c.lineWidth = 5; circle(c, 0, 0, 22); c.stroke();
        c.fillStyle = '#f4d03f'; c.beginPath(); c.moveTo(0, -12); c.quadraticCurveTo(10, -2, 5, 10); c.quadraticCurveTo(0, 4, -4, 10); c.quadraticCurveTo(-10, 0, 0, -12); c.fill(); c.restore();
    }
    function barrel(c, x, yb, s, rot) {
        c.save(); c.translate(x, yb - 34 * s); c.scale(s, s);
        c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(0, 34, 30, 7, 0, 0, 6.2832); c.fill();
        c.rotate(rot); c.fillStyle = rgr(c, -8, -10, 4, 40, [[0, '#ff6b5a'], [1, '#8a1410']]); c.strokeStyle = '#2a0503'; c.lineWidth = 3; circle(c, 0, 0, 32); c.fill(); c.stroke();
        c.strokeStyle = '#f4d03f'; c.lineWidth = 5; circle(c, 0, 0, 22); c.stroke();
        c.fillStyle = '#f4d03f'; c.beginPath(); c.moveTo(0, -12); c.quadraticCurveTo(10, -2, 5, 10); c.quadraticCurveTo(0, 4, -4, 10); c.quadraticCurveTo(-10, 0, 0, -12); c.fill();
        c.restore();
    }
    function explosion(c, x, y, s, t) {                                                                                            // t 0..1
        var r = (30 + 110 * Math.min(1, t * 1.6)) * s, a = Math.max(0, 1 - t);
        c.globalAlpha = a; glow(c, x, y, r * 1.5, 'rgba(255,170,60,.9)');
        c.fillStyle = rgr(c, x, y, r * 0.1, r, [[0, '#fffbe0'], [0.35, '#ffb02e'], [0.75, '#e5501b'], [1, 'rgba(90,30,10,0)']]); circle(c, x, y, r); c.fill();
        c.globalAlpha = Math.min(1, t * 1.5) * a; c.fillStyle = 'rgba(40,40,44,.75)'; for (var i = 0; i < 6; i++) { var an = i * 1.05 + t; circle(c, x + Math.cos(an) * r * 0.7, y - t * 70 * s + Math.sin(an) * r * 0.4, r * 0.35); c.fill(); }
        c.globalAlpha = a; for (i = 0; i < 12; i++) { var an2 = i * 0.5236 + 0.3; A.star(c, x + Math.cos(an2) * r * (0.9 + t), y + Math.sin(an2) * r * (0.7 + t), 6 * s, 4, '#ffe14d'); }
        c.globalAlpha = 1;
    }
    function signBoard(c, x, y, s, text, kind) {                                                                                     // gantry sign (fork in the road)
        c.save(); c.translate(x, y); c.scale(s, s);
        c.fillStyle = '#54585f'; c.fillRect(-6, 0, 12, 90); c.fillStyle = lg(c, 0, -110, 0, 0, [[0, '#1f8f4d'], [1, '#0e5a2c']]); c.strokeStyle = '#fff'; c.lineWidth = 4; rr(c, -130, -110, 260, 110, 10); c.fill(); c.stroke();
        c.fillStyle = '#fff'; c.font = 'bold 32px sans-serif'; c.textAlign = 'center'; c.fillText(text, 0, -20);
        c.save(); c.translate(0, -66); c.scale(0.9, 0.9);
        if (kind === 'plane') { c.beginPath(); c.moveTo(-40, 6); c.lineTo(34, -4); c.lineTo(40, 0); c.lineTo(34, 4); c.lineTo(-40, 14); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-6, -2); c.lineTo(-20, -24); c.lineTo(-10, -24); c.lineTo(14, -2); c.fill(); c.beginPath(); c.moveTo(-6, 10); c.lineTo(-20, 30); c.lineTo(-10, 30); c.lineTo(14, 10); c.fill(); }
        else { c.lineWidth = 6; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(0, -24); c.lineTo(0, 26); c.moveTo(-16, -8); c.lineTo(16, -8); c.moveTo(-28, 10); c.quadraticCurveTo(-24, 30, 0, 30); c.quadraticCurveTo(24, 30, 28, 10); c.stroke(); c.beginPath(); c.arc(0, -30, 6, 0, 6.2832); c.stroke(); }
        c.restore(); c.restore();
    }

    root.PC_ART = {
        backdrop: backdrop, cover: cover, vanSide: vanSide, plane: plane, ship: ship, gangway: gangway, runnerBody: runnerBody, moneyBag: moneyBag, hostageGroup: hostageGroup,
        roadSky: roadSky, drawRoadStatic: drawRoadStatic, drawDashes: drawDashes, proj: proj, tree: tree, lamp: lamp, building: building, sedan: sedan, sedanGun: sedanGun, bike: bike, bikeRider: bikeRider, truck: truck, truckGun: truckGun, barrel: barrel, barrelFace: barrelFace, explosion: explosion, signBoard: signBoard,
        HOR: HOR, LANE: LANE
    };
})(window);
