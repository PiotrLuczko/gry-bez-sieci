// Pictures for the jigsaw puzzle, all drawn with canvas code on a 1200 x 800 canvas.
(function (root) {
    'use strict';
    function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function lg(c, x0, y0, x1, y1, st) { var g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function rg(c, x, y, r0, r1, st) { var g = c.createRadialGradient(x, y, r0, x, y, r1); st.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
    function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, 6.2832); }
    function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, 6.2832); }
    function poly(c, pts) { c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); }
    function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    function glow(c, x, y, r, col) { c.fillStyle = rg(c, x, y, 0, r, [[0, col], [1, 'rgba(255,255,255,0)']]); c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    function cloud(c, x, y, s, a) { c.fillStyle = 'rgba(255,255,255,' + (a || 0.92) + ')'; [[0, 0, 50], [55, -22, 46], [110, 0, 52], [55, 12, 56], [-40, 14, 34], [150, 16, 34]].forEach(function (p) { circ(c, x + p[0] * s, y + p[1] * s, p[2] * s); c.fill(); }); }
    function shadowEll(c, x, y, rx, ry) { c.fillStyle = 'rgba(0,0,0,.25)'; ell(c, x, y, rx, ry); c.fill(); }
    function fir(c, x, y, s, col) {                                                     // fir tree with its base at y
        c.fillStyle = '#5a3a20'; c.fillRect(x - 8 * s, y - 26 * s, 16 * s, 30 * s);
        [[0, 170, 0.6], [1, 140, 0.8], [2, 108, 1.0]].forEach(function (t) { var yy = y - 20 * s - t[0] * 62 * s; c.fillStyle = col; poly(c, [[x - 60 * s * t[2] - 10 * s, yy], [x, yy - 100 * s * (0.7 + 0.15 * t[0])], [x + 60 * s * t[2] + 10 * s, yy]]); c.fill(); c.fillStyle = 'rgba(255,255,255,.12)'; poly(c, [[x, yy - 100 * s * (0.7 + 0.15 * t[0])], [x + 60 * s * t[2] + 10 * s, yy], [x + 10 * s, yy]]); c.fill(); });
    }
    function roundTree(c, x, y, s, col) { c.fillStyle = '#6b4523'; poly(c, [[x - 14 * s, y], [x - 8 * s, y - 120 * s], [x + 8 * s, y - 120 * s], [x + 14 * s, y]]); c.fill(); c.fillStyle = col; [[0, -150, 70], [-50, -120, 52], [50, -125, 54], [0, -195, 50]].forEach(function (p) { circ(c, x + p[0] * s, y + p[1] * s, p[2] * s); c.fill(); }); c.fillStyle = 'rgba(255,255,255,.14)'; circ(c, x - 20 * s, y - 170 * s, 44 * s); c.fill(); }

    var L = [];
    function pic(id, name, fn) { L.push({ id: id, name: name, draw: fn }); }

    // 1 Zagroda
    pic('zagroda', 'Zagroda', function (c) {
        var r = rng(1), i;
        c.fillStyle = lg(c, 0, 0, 0, 470, [[0, '#4fa9f5'], [1, '#e2f5ff']]); c.fillRect(0, 0, 1200, 800);
        glow(c, 1010, 110, 190, 'rgba(255,240,150,.85)'); c.fillStyle = '#fff3a6'; circ(c, 1010, 110, 58); c.fill(); cloud(c, 150, 120, 1.2); cloud(c, 560, 70, 0.9); cloud(c, 780, 200, 0.7, 0.8);
        c.fillStyle = '#9ad489'; c.beginPath(); c.moveTo(0, 430); c.bezierCurveTo(200, 340, 400, 400, 620, 360); c.bezierCurveTo(820, 330, 1000, 400, 1200, 350); c.lineTo(1200, 500); c.lineTo(0, 500); c.fill();
        c.fillStyle = '#77c36a'; c.beginPath(); c.moveTo(0, 470); c.bezierCurveTo(260, 410, 520, 470, 760, 420); c.bezierCurveTo(940, 390, 1080, 440, 1200, 420); c.lineTo(1200, 800); c.lineTo(0, 800); c.fill();
        for (i = 0; i < 14; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,60,0,.06)'; poly(c, [[600 + (i - 7) * 20, 470], [600 + (i - 7) * 20 + 20, 470], [600 + (i - 7) * 150 + 150, 800], [600 + (i - 7) * 150, 800]]); c.fill(); }
        // silo
        c.fillStyle = lg(c, 560, 0, 650, 0, [[0, '#8fa4b8'], [0.5, '#dfe8f0'], [1, '#7a8ea2']]); c.fillRect(560, 260, 90, 300); c.fillStyle = '#b6392e'; c.beginPath(); c.ellipse(605, 262, 45, 34, 0, Math.PI, 0); c.fill(); c.fillStyle = 'rgba(0,0,0,.12)'; for (i = 0; i < 5; i++) c.fillRect(560, 300 + i * 50, 90, 3);
        // barn
        c.fillStyle = '#5b2f1a'; poly(c, [[160, 352], [350, 226], [540, 352]]); c.fill(); c.fillStyle = 'rgba(255,255,255,.18)'; poly(c, [[350, 226], [540, 352], [520, 352], [350, 240]]); c.fill();
        c.fillStyle = lg(c, 0, 340, 0, 570, [[0, '#c6362d'], [1, '#8f1f18']]); c.fillRect(190, 340, 320, 230); c.fillStyle = 'rgba(0,0,0,.14)'; for (i = 0; i < 16; i++) c.fillRect(190 + i * 20, 340, 2, 230);
        c.fillStyle = '#f7efe4'; c.fillRect(280, 420, 140, 150); c.strokeStyle = '#8f1f18'; c.lineWidth = 8; c.strokeRect(284, 424, 132, 142); c.beginPath(); c.moveTo(284, 424); c.lineTo(416, 566); c.moveTo(416, 424); c.lineTo(284, 566); c.stroke();
        c.fillStyle = '#f7efe4'; rr(c, 322, 282, 56, 50, 6); c.fill(); c.fillStyle = '#f2c14e'; c.fillRect(328, 288, 44, 38); c.strokeStyle = '#8f1f18'; c.lineWidth = 4; c.strokeRect(322, 282, 56, 50);
        // fence
        for (i = 0; i < 18; i++) { c.fillStyle = '#efe0c0'; c.fillRect(30 + i * 70, 600, 16, 90); c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(38 + i * 70, 600, 8, 90); }
        c.fillStyle = '#e8d5aa'; c.fillRect(0, 622, 1200, 14); c.fillRect(0, 660, 1200, 14);
        // tree
        roundTree(c, 1020, 560, 1.15, '#3f9d4a');
        // cow
        shadowEll(c, 770, 742, 150, 22);
        c.fillStyle = '#f7f7f7'; [[690, 700], [730, 706], [830, 706], [870, 700]].forEach(function (p) { c.fillRect(p[0] - 12, p[1] - 20, 24, 62); c.fillStyle = '#2a2a2a'; c.fillRect(p[0] - 13, p[1] + 34, 26, 12); c.fillStyle = '#f7f7f7'; });
        c.fillStyle = '#fafafa'; ell(c, 780, 672, 128, 72); c.fill(); c.fillStyle = '#2b2b2b'; ell(c, 730, 650, 34, 28, 0.3); c.fill(); ell(c, 810, 690, 36, 22, -0.2); c.fill(); ell(c, 850, 640, 22, 26); c.fill();
        c.fillStyle = '#f6a8b8'; ell(c, 770, 735, 26, 14); c.fill();
        c.fillStyle = '#fafafa'; poly(c, [[890, 600], [960, 650], [950, 700], [880, 680]]); c.fill(); c.fillStyle = '#fafafa'; ell(c, 930, 650, 52, 42, 0.5); c.fill(); c.fillStyle = '#f6a8b8'; ell(c, 958, 668, 30, 22, 0.5); c.fill(); c.fillStyle = '#5a3a2a'; circ(c, 950, 668, 4); c.fill(); circ(c, 966, 676, 4); c.fill();
        c.fillStyle = '#fafafa'; ell(c, 900, 608, 22, 12, -0.5); c.fill(); c.fillStyle = '#e8d5aa'; poly(c, [[915, 612], [910, 585], [925, 600]]); c.fill(); c.fillStyle = '#111'; circ(c, 924, 637, 6); c.fill(); c.fillStyle = '#fff'; circ(c, 926, 635, 2); c.fill();
        c.strokeStyle = '#fafafa'; c.lineWidth = 10; c.beginPath(); c.moveTo(650, 650); c.quadraticCurveTo(620, 690, 640, 730); c.stroke();
        // sunflowers
        for (i = 0; i < 4; i++) { var fx = 60 + i * 60, fy = 610 + (i % 2) * 22; c.strokeStyle = '#3b8a3b'; c.lineWidth = 6; c.beginPath(); c.moveTo(fx, 780); c.lineTo(fx, fy); c.stroke(); for (var k = 0; k < 12; k++) { var a = k * 0.5236; c.fillStyle = '#ffd23c'; ell(c, fx + Math.cos(a) * 26, fy + Math.sin(a) * 26, 16, 7, a); c.fill(); } c.fillStyle = '#6b3d14'; circ(c, fx, fy, 16); c.fill(); }
        // chickens
        [[1080, 720], [1120, 745]].forEach(function (p) { c.fillStyle = '#fff5e6'; ell(c, p[0], p[1], 26, 20); c.fill(); circ(c, p[0] + 24, p[1] - 16, 12); c.fill(); c.fillStyle = '#e63946'; circ(c, p[0] + 24, p[1] - 30, 6); c.fill(); c.fillStyle = '#ffb703'; poly(c, [[p[0] + 34, p[1] - 16], [p[0] + 46, p[1] - 12], [p[0] + 34, p[1] - 8]]); c.fill(); c.fillStyle = '#111'; circ(c, p[0] + 28, p[1] - 18, 2); c.fill(); });
    });

    // 2 Kosmos
    pic('kosmos', 'Kosmos', function (c) {
        var r = rng(2), i;
        c.fillStyle = lg(c, 0, 0, 1200, 800, [[0, '#0a0a2e'], [0.5, '#1c1052'], [1, '#050518']]); c.fillRect(0, 0, 1200, 800);
        glow(c, 300, 250, 420, 'rgba(120,70,220,.5)'); glow(c, 900, 600, 420, 'rgba(40,150,255,.35)'); glow(c, 700, 180, 300, 'rgba(255,90,170,.25)');
        for (i = 0; i < 260; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.7) + ')'; var sz = r() < 0.08 ? 3 : 1.6; c.fillRect(r() * 1200, r() * 800, sz, sz); }
        // ringed planet
        var pg = rg(c, 880, 240, 10, 150, [[0, '#ffd08a'], [0.6, '#e08a4a'], [1, '#7a3a2a']]); c.fillStyle = pg; circ(c, 900, 250, 130); c.fill();
        c.strokeStyle = 'rgba(255,225,170,.8)'; c.lineWidth = 16; c.beginPath(); c.ellipse(900, 260, 230, 52, -0.3, 0, 6.2832); c.stroke(); c.strokeStyle = 'rgba(255,180,120,.5)'; c.lineWidth = 8; c.beginPath(); c.ellipse(900, 260, 262, 62, -0.3, 0, 6.2832); c.stroke();
        c.save(); c.beginPath(); c.rect(0, 0, 1200, 800); c.clip(); c.fillStyle = pg; circ(c, 900, 250, 130); c.clip(); c.strokeStyle = 'rgba(255,225,170,.9)'; c.lineWidth = 16; c.beginPath(); c.ellipse(900, 260, 230, 52, -0.3, 0, Math.PI); c.stroke(); c.restore();
        // blue planet with craters, moon
        c.fillStyle = rg(c, 150, 610, 10, 130, [[0, '#7fd3ff'], [0.7, '#2a78d6'], [1, '#0d2a6b']]); circ(c, 170, 620, 120); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; ell(c, 130, 600, 60, 14, -0.4); c.fill(); ell(c, 200, 660, 70, 10, -0.4); c.fill();
        c.fillStyle = rg(c, 520, 110, 5, 70, [[0, '#f3f3f3'], [1, '#8a8aa0']]); circ(c, 520, 120, 60); c.fill(); c.fillStyle = 'rgba(90,90,120,.4)'; [[500, 100, 12], [540, 140, 9], [530, 95, 7]].forEach(function (q) { circ(c, q[0], q[1], q[2]); c.fill(); });
        // comet
        c.strokeStyle = 'rgba(180,220,255,.7)'; c.lineWidth = 8; c.beginPath(); c.moveTo(80, 60); c.lineTo(230, 130); c.stroke(); c.strokeStyle = 'rgba(180,220,255,.3)'; c.lineWidth = 18; c.beginPath(); c.moveTo(60, 50); c.lineTo(230, 130); c.stroke(); c.fillStyle = '#e8f6ff'; circ(c, 236, 133, 12); c.fill();
        // rocket
        c.save(); c.translate(560, 470); c.rotate(0.5);
        glow(c, 0, 210, 150, 'rgba(255,170,60,.7)'); c.fillStyle = '#ff9f1c'; poly(c, [[-38, 150], [0, 290], [38, 150]]); c.fill(); c.fillStyle = '#fff3a0'; poly(c, [[-22, 150], [0, 235], [22, 150]]); c.fill();
        c.fillStyle = '#d33f49'; poly(c, [[-56, 60], [-98, 170], [-46, 150]]); c.fill(); poly(c, [[56, 60], [98, 170], [46, 150]]); c.fill();
        c.fillStyle = lg(c, -60, 0, 60, 0, [[0, '#c9d3e8'], [0.45, '#ffffff'], [1, '#9aa7c4']]); c.beginPath(); c.moveTo(0, -150); c.bezierCurveTo(80, -80, 66, 60, 56, 155); c.lineTo(-56, 155); c.bezierCurveTo(-66, 60, -80, -80, 0, -150); c.fill();
        c.fillStyle = '#d33f49'; c.beginPath(); c.moveTo(0, -150); c.bezierCurveTo(34, -122, 52, -96, 58, -70); c.lineTo(-58, -70); c.bezierCurveTo(-52, -96, -34, -122, 0, -150); c.fill();
        c.fillStyle = '#2a3f6b'; circ(c, 0, -10, 32); c.fill(); c.fillStyle = lg(c, -20, -30, 20, 10, [[0, '#8fd3ff'], [1, '#1f5fb0']]); circ(c, 0, -10, 25); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; ell(c, -8, -20, 8, 5, -0.6); c.fill();
        c.fillStyle = '#d33f49'; c.fillRect(-56, 95, 112, 14); c.restore();
        // UFO
        c.fillStyle = rg(c, 340, 270, 2, 60, [[0, 'rgba(180,255,220,.9)'], [1, 'rgba(120,255,200,0)']]); poly(c, [[300, 300], [380, 300], [420, 400], [260, 400]]); c.fill();
        c.fillStyle = lg(c, 0, 250, 0, 300, [[0, '#dfe6f5'], [1, '#7d8bb0']]); ell(c, 340, 285, 80, 20); c.fill(); c.fillStyle = 'rgba(120,220,255,.85)'; c.beginPath(); c.ellipse(340, 270, 36, 30, 0, Math.PI, 0); c.fill(); c.fillStyle = '#ffe14d'; [-50, -20, 10, 40].forEach(function (x) { circ(c, 350 + x, 288, 5); c.fill(); });
    });

    // 3 Podwodny świat
    pic('ocean', 'Podwodny świat', function (c) {
        var r = rng(3), i;
        c.fillStyle = lg(c, 0, 0, 0, 800, [[0, '#4fd0e8'], [0.5, '#1c7fc4'], [1, '#0a2f6b']]); c.fillRect(0, 0, 1200, 800);
        for (i = 0; i < 6; i++) { c.fillStyle = 'rgba(255,255,255,.07)'; poly(c, [[180 + i * 190, 0], [240 + i * 190, 0], [120 + i * 190 + 200, 800], [40 + i * 190 + 200, 800]]); c.fill(); }
        c.fillStyle = lg(c, 0, 640, 0, 800, [[0, '#f0d9a0'], [1, '#c8a865']]); c.beginPath(); c.moveTo(0, 690); c.bezierCurveTo(300, 640, 500, 720, 800, 670); c.bezierCurveTo(1000, 640, 1100, 690, 1200, 660); c.lineTo(1200, 800); c.lineTo(0, 800); c.fill();
        // seaweed and corals
        [[80, 720, 260, '#2fa84f'], [140, 730, 200, '#1f8a44'], [1060, 700, 280, '#2fa84f'], [1130, 720, 200, '#3bbf60'], [700, 700, 180, '#1f8a44']].forEach(function (w) { c.strokeStyle = w[3]; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(w[0], w[1]); for (var k = 1; k <= 6; k++) c.quadraticCurveTo(w[0] + (k % 2 ? 40 : -40), w[1] - w[2] * k / 6 + 20, w[0], w[1] - w[2] * k / 6); c.stroke(); });
        function coral(x, y, s, col) { c.strokeStyle = col; c.lineWidth = 14 * s; c.lineCap = 'round'; [[0, 0, -30, -90], [0, 0, 0, -120], [0, 0, 34, -90], [-30, -90, -60, -140], [34, -90, 64, -140], [0, -120, 16, -170]].forEach(function (l) { c.beginPath(); c.moveTo(x + l[0] * s, y + l[1] * s); c.lineTo(x + l[2] * s, y + l[3] * s); c.stroke(); }); c.fillStyle = col; [[-60, -140], [64, -140], [16, -170], [-30, -90]].forEach(function (p) { circ(c, x + p[0] * s, y + p[1] * s, 12 * s); c.fill(); }); }
        coral(300, 740, 1.5, '#ff6f91'); coral(880, 730, 1.3, '#ff9f45'); coral(460, 750, 1.0, '#c77dff');
        // treasure chest
        c.fillStyle = '#7a4a1e'; rr(c, 560, 690, 130, 70, 8); c.fill(); c.fillStyle = '#9a6028'; c.beginPath(); c.ellipse(625, 690, 65, 34, 0, Math.PI, 0); c.fill(); c.fillStyle = '#ffd23c'; c.fillRect(560, 700, 130, 10); c.fillRect(615, 690, 20, 40); c.fillStyle = '#ffe98a'; [[590, 680], [620, 672], [650, 682]].forEach(function (p) { circ(c, p[0], p[1], 9); c.fill(); });
        // fishes
        function fish(x, y, s, body, fin, flip) { c.save(); c.translate(x, y); c.scale(flip * s, s); c.fillStyle = fin; poly(c, [[-70, 0], [-120, -40], [-110, 0], [-120, 40]]); c.fill(); c.fillStyle = fin; poly(c, [[-10, -44], [20, -78], [40, -40]]); c.fill(); c.fillStyle = lg(c, 0, -50, 0, 50, [[0, body[0]], [1, body[1]]]); ell(c, 0, 0, 78, 50); c.fill(); c.fillStyle = '#fff'; circ(c, 42, -12, 13); c.fill(); c.fillStyle = '#111'; circ(c, 45, -12, 6); c.fill(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 9; c.beginPath(); c.moveTo(-10, -46); c.quadraticCurveTo(-24, 0, -10, 46); c.stroke(); c.beginPath(); c.moveTo(-40, -36); c.quadraticCurveTo(-52, 0, -40, 38); c.stroke(); c.restore(); }
        fish(880, 250, 1.2, ['#ff9a3c', '#e8571c'], '#ff7a1c', 1); fish(320, 200, 1.0, ['#4dabf7', '#1c60c4'], '#ffd23c', -1); fish(620, 420, 0.8, ['#ffe14d', '#e0a800'], '#ffb703', 1); fish(1020, 520, 0.7, ['#ff8fab', '#d6336c'], '#ff6b9d', -1); fish(200, 470, 0.6, ['#69db7c', '#2b9348'], '#2f9e44', 1);
        // submarine
        c.save(); c.translate(560, 300); c.fillStyle = '#ffc93c'; ell(c, 0, 0, 130, 56); c.fill(); c.fillStyle = '#e8a800'; rr(c, -30, -84, 70, 36, 10); c.fill(); c.fillRect(-4, -110, 8, 30); c.fillRect(-4, -110, 26, 8); c.fillStyle = '#e8a800'; poly(c, [[110, 0], [166, -40], [166, 40]]); c.fill(); c.fillStyle = '#c98a00'; ell(c, 156, 0, 10, 46); c.fill();
        [-70, -20, 30, 80].forEach(function (x) { c.fillStyle = '#7a5a00'; circ(c, x, 0, 20); c.fill(); c.fillStyle = lg(c, x - 16, -16, x + 16, 16, [[0, '#a6e9ff'], [1, '#2f8fd6']]); circ(c, x, 0, 15); c.fill(); }); c.restore();
        // bubbles
        for (i = 0; i < 36; i++) { var bx = r() * 1200, by = 60 + r() * 560, br = 5 + r() * 16; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2.5; circ(c, bx, by, br); c.stroke(); c.fillStyle = 'rgba(255,255,255,.15)'; c.fill(); }
        // starfish + jelly
        c.fillStyle = '#ff5d73'; var sx = 880, sy = 770; poly(c, (function () { var p = []; for (var k = 0; k < 10; k++) { var a = -1.5708 + k * 0.6283, rad = k % 2 ? 14 : 36; p.push([sx + Math.cos(a) * rad, sy + Math.sin(a) * rad]); } return p; })()); c.fill();
        c.fillStyle = 'rgba(255,150,255,.75)'; c.beginPath(); c.ellipse(180, 320, 46, 40, 0, Math.PI, 0); c.fill(); c.strokeStyle = 'rgba(255,150,255,.7)'; c.lineWidth = 5; for (i = 0; i < 5; i++) { c.beginPath(); c.moveTo(150 + i * 15, 320); c.quadraticCurveTo(140 + i * 15, 360, 154 + i * 15, 400); c.stroke(); }
    });

    // 4 Miasto o zmierzchu
    pic('miasto', 'Miasto o zmierzchu', function (c) {
        var r = rng(4), i, x;
        c.fillStyle = lg(c, 0, 0, 0, 560, [[0, '#2b1b5e'], [0.5, '#c2467a'], [1, '#ffb166']]); c.fillRect(0, 0, 1200, 800);
        for (i = 0; i < 70; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.6) + ')'; c.fillRect(r() * 1200, r() * 260, 2, 2); }
        glow(c, 900, 130, 200, 'rgba(255,240,200,.6)'); c.fillStyle = '#fff4d6'; circ(c, 900, 130, 56); c.fill(); c.fillStyle = 'rgba(210,190,150,.6)'; circ(c, 885, 120, 12); c.fill(); circ(c, 918, 148, 8); c.fill();
        function skyline(base, hmin, hmax, col, win, seed) { var q = rng(seed), xx = -20; while (xx < 1220) { var w = 70 + q() * 90, h = hmin + q() * (hmax - hmin); c.fillStyle = col; c.fillRect(xx, base - h, w, h + 300); if (win) { for (var yy = base - h + 16; yy < base - 10; yy += 26) for (var wx = xx + 10; wx < xx + w - 16; wx += 24) if (q() < 0.42) { c.fillStyle = q() < 0.8 ? '#ffd873' : '#8fd3ff'; c.fillRect(wx, yy, 12, 14); } } if (q() < 0.4) { c.fillStyle = col; c.fillRect(xx + w / 2 - 2, base - h - 40, 4, 40); } xx += w + 6; } }
        skyline(560, 120, 280, '#3a2a63', false, 10); skyline(600, 150, 340, '#241946', true, 11);
        // river with reflection
        c.fillStyle = lg(c, 0, 600, 0, 800, [[0, '#3a2a63'], [1, '#150e2e']]); c.fillRect(0, 600, 1200, 200);
        for (i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,200,120,' + (0.15 + r() * 0.3) + ')'; c.fillRect(r() * 1200, 610 + r() * 180, 20 + r() * 60, 3); }
        // bridge
        c.fillStyle = '#12101f'; c.fillRect(0, 610, 1200, 26); c.strokeStyle = '#12101f'; c.lineWidth = 6; for (x = 60; x < 1200; x += 120) { c.beginPath(); c.moveTo(x, 610); c.quadraticCurveTo(x + 60, 540, x + 120, 610); c.stroke(); }
        for (x = 30; x < 1200; x += 120) { c.fillStyle = '#12101f'; c.fillRect(x, 560, 6, 50); glow(c, x + 3, 556, 40, 'rgba(255,200,110,.8)'); c.fillStyle = '#ffe9a8'; circ(c, x + 3, 556, 6); c.fill(); }
        // cars on the bridge
        [[200, '#e63946'], [520, '#4dabf7'], [860, '#ffd23c']].forEach(function (cr) { c.fillStyle = cr[1]; rr(c, cr[0], 588, 80, 24, 8); c.fill(); rr(c, cr[0] + 16, 570, 44, 22, 8); c.fill(); c.fillStyle = '#ffe9a8'; circ(c, cr[0] + 76, 600, 6); c.fill(); c.fillStyle = '#111'; circ(c, cr[0] + 18, 612, 8); c.fill(); circ(c, cr[0] + 62, 612, 8); c.fill(); });
        // foreground tower with antenna
        c.fillStyle = '#0d0a1e'; c.fillRect(1030, 360, 70, 440); c.fillRect(1060, 300, 10, 60); for (i = 0; i < 12; i++) for (var wx = 0; wx < 3; wx++) if (r() < 0.6) { c.fillStyle = '#ffd873'; c.fillRect(1040 + wx * 20, 380 + i * 34, 12, 16); } glow(c, 1065, 296, 24, 'rgba(255,60,60,.9)');
    });

    // 5 Las
    pic('las', 'Las', function (c) {
        var r = rng(5), i;
        c.fillStyle = lg(c, 0, 0, 0, 800, [[0, '#bfe8a8'], [0.5, '#7cc47a'], [1, '#2f6b3a']]); c.fillRect(0, 0, 1200, 800);
        for (i = 0; i < 5; i++) { c.fillStyle = 'rgba(255,255,220,.13)'; poly(c, [[200 + i * 200, 0], [260 + i * 200, 0], [140 + i * 200 + 220, 620], [60 + i * 200 + 220, 620]]); c.fill(); }
        [[60, 470, 0.9, '#5fa86a'], [300, 450, 0.8, '#5fa86a'], [560, 470, 0.9, '#4f9a5c'], [860, 455, 0.85, '#5fa86a'], [1120, 470, 1.0, '#4f9a5c']].forEach(function (t) { fir(c, t[0], t[1], t[2], t[3]); });
        c.fillStyle = '#3f8a4a'; c.beginPath(); c.moveTo(0, 520); c.bezierCurveTo(300, 470, 700, 560, 1200, 500); c.lineTo(1200, 800); c.lineTo(0, 800); c.fill();
        [[150, 560, 1.4, '#2f7a3f'], [1000, 540, 1.5, '#2f7a3f'], [420, 590, 1.1, '#1f6a34'], [780, 600, 1.2, '#1f6a34']].forEach(function (t) { fir(c, t[0], t[1], t[2], t[3]); });
        // stream
        c.fillStyle = lg(c, 0, 620, 0, 800, [[0, '#7fd6f5'], [1, '#2f8fd6']]); c.beginPath(); c.moveTo(430, 800); c.bezierCurveTo(500, 700, 620, 660, 700, 610); c.lineTo(760, 610); c.bezierCurveTo(720, 680, 640, 720, 640, 800); c.fill(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; for (i = 0; i < 5; i++) { c.beginPath(); c.moveTo(500 + i * 26, 780 - i * 26); c.quadraticCurveTo(530 + i * 26, 740 - i * 26, 570 + i * 22, 750 - i * 30); c.stroke(); }
        // deer
        c.save(); c.translate(900, 690); c.fillStyle = '#b8743a'; [[-40, 0], [-10, 4], [40, 4], [66, 0]].forEach(function (l) { c.fillRect(l[0] - 6, l[1], 12, 70); }); c.fillStyle = '#c98444'; ell(c, 10, -10, 80, 40); c.fill(); c.fillStyle = '#f0d9b5'; ell(c, 10, 10, 60, 20); c.fill(); poly(c, [[70, -30], [110, -100], [130, -92], [96, -10]]); c.fill(); c.fillStyle = '#c98444'; poly(c, [[70, -30], [108, -104], [124, -96], [90, -14]]); c.fill(); ell(c, 128, -110, 26, 20, -0.4); c.fill(); c.fillStyle = '#f0d9b5'; ell(c, 146, -102, 12, 9, -0.4); c.fill(); c.fillStyle = '#3a2a1a'; circ(c, 152, -104, 4); c.fill(); circ(c, 124, -116, 4); c.fill();
        c.strokeStyle = '#7a4a22'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(118, -128); c.lineTo(112, -170); c.moveTo(112, -160); c.lineTo(92, -180); c.moveTo(112, -160); c.lineTo(134, -182); c.stroke(); c.fillStyle = '#c98444'; poly(c, [[-70, -28], [-96, -46], [-82, -10]]); c.fill(); c.fillStyle = '#fff'; [[-10, -30], [24, -34], [-34, -20], [50, -20]].forEach(function (p) { circ(c, p[0], p[1], 4); c.fill(); }); c.restore();
        // mushrooms and flowers
        [[200, 700, 1.3], [270, 740, 0.9], [1080, 730, 1.1]].forEach(function (m) { c.fillStyle = '#f5e6c8'; rr(c, m[0] - 9 * m[2], m[1], 18 * m[2], 36 * m[2], 6); c.fill(); c.fillStyle = '#e63946'; c.beginPath(); c.ellipse(m[0], m[1] + 4, 40 * m[2], 30 * m[2], 0, Math.PI, 0); c.fill(); c.fillStyle = '#fff'; [[-16, -14], [10, -20], [24, -8], [-4, -4]].forEach(function (p) { circ(c, m[0] + p[0] * m[2], m[1] + p[1] * m[2], 5 * m[2]); c.fill(); }); });
        for (i = 0; i < 26; i++) { var fx = r() * 1200, fy = 640 + r() * 150, col = ['#ffd23c', '#ff6f91', '#c77dff', '#fff'][i % 4]; c.fillStyle = col; for (var k = 0; k < 5; k++) { var a = k * 1.2566; circ(c, fx + Math.cos(a) * 7, fy + Math.sin(a) * 7, 5); c.fill(); } c.fillStyle = '#ffb703'; circ(c, fx, fy, 4); c.fill(); }
    });

    // 6 Zamek
    pic('zamek', 'Zamek', function (c) {
        var r = rng(6), i, x;
        c.fillStyle = lg(c, 0, 0, 0, 560, [[0, '#5b8fe8'], [1, '#ffd9a8']]); c.fillRect(0, 0, 1200, 800); cloud(c, 120, 110, 1.1); cloud(c, 880, 160, 1.0); glow(c, 1050, 90, 160, 'rgba(255,240,170,.8)'); c.fillStyle = '#fff3a6'; circ(c, 1050, 90, 46); c.fill();
        c.fillStyle = '#8f9fc8'; poly(c, [[0, 560], [200, 250], [420, 560]]); c.fill(); poly(c, [[760, 560], [1000, 210], [1200, 480], [1200, 560]]); c.fill(); c.fillStyle = '#fff'; poly(c, [[200, 250], [240, 320], [200, 300], [170, 330]]); c.fill(); poly(c, [[1000, 210], [1050, 290], [1010, 275], [975, 300]]); c.fill();
        c.fillStyle = '#6bb86a'; c.beginPath(); c.moveTo(0, 560); c.bezierCurveTo(300, 520, 800, 540, 1200, 520); c.lineTo(1200, 800); c.lineTo(0, 800); c.fill();
        function tower(tx, ty, w, h, roof, rh) { c.fillStyle = lg(c, tx, 0, tx + w, 0, [[0, '#c9c2b0'], [0.5, '#e8e2d2'], [1, '#a9a290']]); c.fillRect(tx, ty, w, h); c.fillStyle = 'rgba(0,0,0,.12)'; for (var yy = ty + 20; yy < ty + h; yy += 30) { c.fillRect(tx, yy, w, 2); } c.fillStyle = '#e8e2d2'; for (var k = 0; k < w / 26; k++) c.fillRect(tx + k * 26 + 2, ty - 16, 16, 18); c.fillStyle = roof; poly(c, [[tx - 14, ty], [tx + w / 2, ty - rh], [tx + w + 14, ty]]); c.fill(); c.fillStyle = 'rgba(255,255,255,.2)'; poly(c, [[tx + w / 2, ty - rh], [tx + w + 14, ty], [tx + w / 2 + 10, ty]]); c.fill(); c.fillStyle = '#2a3560'; rr(c, tx + w / 2 - 12, ty + 40, 24, 46, 12); c.fill(); }
        c.fillStyle = lg(c, 0, 400, 0, 640, [[0, '#d8d1bf'], [1, '#a9a290']]); c.fillRect(300, 400, 600, 240); c.fillStyle = 'rgba(0,0,0,.1)'; for (i = 0; i < 8; i++) c.fillRect(300, 430 + i * 28, 600, 2);
        for (x = 300; x < 900; x += 40) { c.fillStyle = '#d8d1bf'; c.fillRect(x + 4, 380, 24, 24); }
        tower(230, 300, 110, 340, '#c23b3b', 130); tower(860, 300, 110, 340, '#c23b3b', 130); tower(520, 180, 160, 460, '#3b6fc2', 160);
        c.fillStyle = '#4a2f1a'; c.beginPath(); c.moveTo(540, 640); c.lineTo(540, 540); c.quadraticCurveTo(600, 460, 660, 540); c.lineTo(660, 640); c.fill(); c.strokeStyle = '#2a190c'; c.lineWidth = 5; for (i = 0; i < 4; i++) { c.beginPath(); c.moveTo(552 + i * 26, 640); c.lineTo(552 + i * 26, 500 + Math.abs(i - 1.5) * 26); c.stroke(); }
        c.fillStyle = '#e8b323'; poly(c, [[600, 20], [600, 8], [690, 34], [600, 60]]); c.fill(); c.strokeStyle = '#777'; c.lineWidth = 4; c.beginPath(); c.moveTo(600, 20); c.lineTo(600, 140); c.stroke();
        [[290, 350], [910, 350], [600, 260]].forEach(function (w) { c.fillStyle = '#ffd873'; rr(c, w[0] - 8, w[1] - 8, 16, 30, 8); c.fill(); });
        // moat + bridge
        c.fillStyle = lg(c, 0, 640, 0, 720, [[0, '#59b7e6'], [1, '#2f80c2']]); c.fillRect(0, 640, 1200, 80); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; for (i = 0; i < 14; i++) { c.beginPath(); c.moveTo(20 + i * 86, 670 + (i % 3) * 14); c.quadraticCurveTo(40 + i * 86, 660 + (i % 3) * 14, 60 + i * 86, 670 + (i % 3) * 14); c.stroke(); }
        c.fillStyle = '#8a5a2a'; poly(c, [[530, 640], [670, 640], [700, 800], [500, 800]]); c.fill(); c.strokeStyle = '#5a3a1a'; c.lineWidth = 4; for (i = 0; i < 6; i++) { c.beginPath(); c.moveTo(526 + i * 8, 660 + i * 22); c.lineTo(674 - i * 8, 660 + i * 22); c.stroke(); }
        // dragon
        c.save(); c.translate(180, 200); c.fillStyle = '#3aa757'; c.beginPath(); c.moveTo(-40, 20); c.bezierCurveTo(-140, 10, -160, -60, -110, -100); c.bezierCurveTo(-120, -30, -60, -20, -30, -10); c.fill(); ell(c, 0, 20, 70, 32, -0.2); c.fill(); ell(c, 78, -6, 32, 22, -0.4); c.fill(); c.fillStyle = '#f5e6a0'; ell(c, 8, 34, 52, 16, -0.2); c.fill(); c.fillStyle = '#2f8f4a'; poly(c, [[-10, -4], [-50, -80], [-90, -40], [-40, 0]]); c.fill(); poly(c, [[20, -10], [40, -90], [80, -60], [50, -6]]); c.fill(); c.fillStyle = '#fff'; circ(c, 86, -12, 6); c.fill(); c.fillStyle = '#111'; circ(c, 88, -12, 3); c.fill(); c.fillStyle = '#ffb703'; poly(c, [[90, -34], [96, -52], [102, -32]]); c.fill(); glow(c, 118, 0, 42, 'rgba(255,150,40,.7)'); c.restore();
    });

    // 7 Pociąg
    pic('pociag', 'Pociąg', function (c) {
        var r = rng(7), i, x;
        c.fillStyle = lg(c, 0, 0, 0, 500, [[0, '#56a8f0'], [1, '#dff3ff']]); c.fillRect(0, 0, 1200, 800); cloud(c, 130, 110, 1.1); cloud(c, 640, 70, 0.9); cloud(c, 980, 190, 0.8);
        c.fillStyle = '#9db8de'; poly(c, [[0, 470], [180, 260], [360, 470]]); c.fill(); poly(c, [[260, 470], [500, 220], [760, 470]]); c.fill(); poly(c, [[640, 470], [900, 280], [1200, 470]]); c.fill(); c.fillStyle = '#fff'; poly(c, [[500, 220], [548, 290], [505, 268], [462, 296]]); c.fill(); poly(c, [[180, 260], [214, 310], [182, 296], [150, 316]]); c.fill();
        c.fillStyle = '#6dbb61'; c.beginPath(); c.moveTo(0, 470); c.bezierCurveTo(300, 430, 700, 500, 1200, 450); c.lineTo(1200, 800); c.lineTo(0, 800); c.fill();
        for (i = 0; i < 7; i++) roundTree(c, 60 + i * 190 + (i % 2) * 40, 470 + (i % 3) * 14, 0.5, '#3f9d4a');
        // river and bridge
        c.fillStyle = lg(c, 0, 520, 0, 620, [[0, '#7fd6f5'], [1, '#3a95d6']]); c.fillRect(0, 520, 1200, 90);
        c.fillStyle = '#7a5a3a'; for (x = 40; x < 1200; x += 150) { c.fillRect(x, 500, 22, 120); }
        c.fillStyle = '#5a5a66'; c.fillRect(0, 486, 1200, 20);
        // track
        c.fillStyle = '#4a3a2a'; for (x = 0; x < 1200; x += 34) c.fillRect(x, 500, 18, 16); c.fillStyle = '#c9ccd6'; c.fillRect(0, 486, 1200, 5); c.fillRect(0, 502, 1200, 4);
        // locomotive
        function wheel(cx, cy, rad) { c.fillStyle = '#20222b'; circ(c, cx, cy, rad); c.fill(); c.fillStyle = '#d33f49'; circ(c, cx, cy, rad - 8); c.fill(); c.fillStyle = '#20222b'; circ(c, cx, cy, rad * 0.3); c.fill(); c.strokeStyle = '#20222b'; c.lineWidth = 4; for (var k = 0; k < 6; k++) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(k * 1.047) * (rad - 8), cy + Math.sin(k * 1.047) * (rad - 8)); c.stroke(); } }
        c.fillStyle = 'rgba(255,255,255,.85)'; [[380, 300, 44], [330, 250, 36], [290, 200, 28], [260, 160, 22]].forEach(function (p) { circ(c, p[0], p[1], p[2]); c.fill(); });
        c.fillStyle = '#20222b'; poly(c, [[400, 330], [460, 330], [446, 380], [414, 380]]); c.fill(); c.fillRect(392, 322, 76, 12);
        c.fillStyle = lg(c, 0, 380, 0, 500, [[0, '#3a3f57'], [1, '#20222b']]); rr(c, 300, 390, 380, 96, 30); c.fill(); c.fillStyle = '#d33f49'; rr(c, 300, 430, 380, 24, 4); c.fill();
        c.fillStyle = '#d33f49'; rr(c, 560, 350, 140, 136, 8); c.fill(); c.fillStyle = '#20222b'; poly(c, [[548, 350], [712, 350], [700, 328], [560, 328]]); c.fill(); c.fillStyle = '#ffe9a8'; rr(c, 588, 372, 80, 52, 6); c.fill(); c.strokeStyle = '#20222b'; c.lineWidth = 5; c.strokeRect(588, 372, 80, 52);
        c.fillStyle = '#ffd23c'; poly(c, [[260, 480], [300, 440], [300, 486]]); c.fill(); glow(c, 296, 420, 60, 'rgba(255,240,150,.6)'); c.fillStyle = '#fff5b0'; circ(c, 300, 410, 14); c.fill();
        wheel(380, 480, 36); wheel(470, 486, 30); wheel(610, 482, 34);
        // wagons
        [['#3b82f6', 720], ['#ffb703', 930]].forEach(function (w) { c.fillStyle = w[0]; rr(c, w[1], 380, 190, 106, 10); c.fill(); c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(w[1], 384, 190, 8); c.fillStyle = '#ffe9a8'; [0, 1, 2].forEach(function (k) { rr(c, w[1] + 16 + k * 56, 404, 44, 40, 5); c.fill(); }); wheel(w[1] + 36, 490, 22); wheel(w[1] + 154, 490, 22); c.fillStyle = '#20222b'; c.fillRect(w[1] - 14, 466, 16, 8); });
        // signal
        c.fillStyle = '#444'; c.fillRect(1120, 380, 8, 110); c.fillStyle = '#222'; rr(c, 1104, 350, 40, 56, 6); c.fill(); c.fillStyle = '#4ade80'; circ(c, 1124, 366, 10); c.fill(); c.fillStyle = '#5a2a2a'; circ(c, 1124, 392, 10); c.fill();
        c.fillStyle = '#fff'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center';
        // flowers
        for (i = 0; i < 30; i++) { var fx = r() * 1200, fy = 650 + r() * 130; c.fillStyle = ['#ffd23c', '#ff6f91', '#c77dff', '#fff'][i % 4]; circ(c, fx, fy, 6); c.fill(); c.strokeStyle = '#2f8f3a'; c.lineWidth = 3; c.beginPath(); c.moveTo(fx, fy + 6); c.lineTo(fx, fy + 24); c.stroke(); }
    });

    // 8 Dinozaury
    pic('dino', 'Dinozaury', function (c) {
        var r = rng(8), i;
        c.fillStyle = lg(c, 0, 0, 0, 520, [[0, '#ff9a5a'], [0.5, '#ffd28a'], [1, '#ffeec2']]); c.fillRect(0, 0, 1200, 800); glow(c, 220, 180, 260, 'rgba(255,240,180,.9)'); c.fillStyle = '#fff6c9'; circ(c, 220, 180, 66); c.fill();
        cloud(c, 700, 120, 1.0, 0.7); cloud(c, 980, 60, 0.7, 0.7);
        // volcano
        c.fillStyle = '#6b4a3a'; poly(c, [[520, 560], [760, 210], [1000, 560]]); c.fill(); c.fillStyle = '#4a3226'; poly(c, [[700, 290], [760, 210], [820, 290], [780, 300], [740, 280]]); c.fill(); c.fillStyle = '#ff6b1a'; poly(c, [[720, 262], [760, 212], [800, 262], [770, 250], [742, 254]]); c.fill(); poly(c, [[730, 270], [745, 330], [728, 400], [712, 560], [736, 560], [752, 400], [762, 320]]); c.fill();
        glow(c, 760, 200, 160, 'rgba(255,120,30,.6)'); c.fillStyle = 'rgba(60,50,60,.7)'; [[760, 150, 46], [800, 100, 56], [740, 60, 44], [820, 30, 50]].forEach(function (p) { circ(c, p[0], p[1], p[2]); c.fill(); });
        c.fillStyle = '#8fbf4a'; c.beginPath(); c.moveTo(0, 560); c.bezierCurveTo(300, 520, 700, 590, 1200, 540); c.lineTo(1200, 800); c.lineTo(0, 800); c.fill(); c.fillStyle = '#6da53a'; c.beginPath(); c.moveTo(0, 660); c.bezierCurveTo(400, 620, 800, 700, 1200, 650); c.lineTo(1200, 800); c.lineTo(0, 800); c.fill();
        function palm(x, y, s) { c.strokeStyle = '#6b4a2a'; c.lineWidth = 18 * s; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 30 * s, y - 100 * s, x + 10 * s, y - 200 * s); c.stroke(); c.fillStyle = '#3f9d3a'; [[-150, -30], [-110, -70], [-40, -100], [100, -60], [150, -20], [70, -90]].forEach(function (l) { c.beginPath(); c.moveTo(x + 10 * s, y - 200 * s); c.quadraticCurveTo(x + 10 * s + l[0] * s * 0.6, y - 200 * s + l[1] * s * 1.5, x + 10 * s + l[0] * s, y - 200 * s + (l[1] + 60) * s); c.quadraticCurveTo(x + 10 * s + l[0] * s * 0.4, y - 200 * s + l[1] * s * 0.6, x + 10 * s, y - 200 * s); c.fill(); }); }
        palm(120, 600, 1.4); palm(1080, 590, 1.2); palm(440, 570, 0.8);
        // T-rex
        c.save(); c.translate(360, 640); c.fillStyle = '#4c9a3a'; c.beginPath(); c.moveTo(-150, 20); c.bezierCurveTo(-250, 30, -300, -20, -330, -50); c.bezierCurveTo(-250, -40, -190, -80, -110, -100); c.fill(); ell(c, -20, -40, 140, 100, -0.15); c.fill(); poly(c, [[70, -120], [110, -230], [190, -250], [230, -200], [210, -160], [110, -110]]); c.fill(); ell(c, 180, -210, 70, 44, 0.2); c.fill();
        c.fillStyle = '#3a8a2c'; rr(c, -80, 20, 44, 110, 14); c.fill(); rr(c, 20, 20, 44, 110, 14); c.fill(); ell(c, -54, 132, 34, 14); c.fill(); ell(c, 44, 132, 34, 14); c.fill(); c.fillStyle = '#e8e6a0'; ell(c, -10, -10, 90, 60, -0.15); c.fill(); c.fillStyle = '#3a8a2c'; ell(c, 120, -90, 20, 12, 0.4); c.fill(); rr(c, 100, -80, 14, 34, 6); c.fill();
        c.fillStyle = '#fff'; poly(c, [[206, -190], [214, -172], [222, -190]]); c.fill(); poly(c, [[230, -186], [236, -170], [244, -186]]); c.fill(); c.fillStyle = '#c0341f'; c.fillRect(150, -194, 80, 6); c.fillStyle = '#ffd23c'; circ(c, 200, -222, 12); c.fill(); c.fillStyle = '#111'; circ(c, 203, -222, 6); c.fill();
        c.fillStyle = '#2e7a22'; [[-100, -110], [-50, -130], [0, -136], [50, -128]].forEach(function (p) { poly(c, [[p[0] - 16, p[1] + 14], [p[0], p[1] - 24], [p[0] + 16, p[1] + 14]]); c.fill(); }); c.restore();
        // triceratops
        c.save(); c.translate(900, 690); c.fillStyle = '#c47a3a'; ell(c, 0, -10, 130, 70); c.fill(); rr(c, -100, 30, 40, 70, 12); c.fill(); rr(c, 50, 30, 40, 70, 12); c.fill(); poly(c, [[-120, -30], [-190, -20], [-130, 10]]); c.fill(); ell(c, 120, 0, 60, 48); c.fill(); c.fillStyle = '#e07a3a'; c.beginPath(); c.ellipse(96, -30, 66, 78, 0.2, Math.PI, 0); c.fill(); c.fillStyle = '#f2c14e'; [[64, -90], [96, -104], [128, -90]].forEach(function (p) { circ(c, p[0], p[1], 8); c.fill(); });
        c.fillStyle = '#f7f1dc'; poly(c, [[150, -40], [214, -110], [176, -30]]); c.fill(); poly(c, [[112, -36], [150, -120], [136, -30]]); c.fill(); poly(c, [[168, 8], [210, -4], [176, 24]]); c.fill(); c.fillStyle = '#111'; circ(c, 132, 0, 7); c.fill(); c.fillStyle = '#fff'; circ(c, 134, -2, 2); c.fill(); c.restore();
        // pterodactyl + eggs
        c.fillStyle = '#7b5ea7'; c.beginPath(); c.moveTo(560, 220); c.quadraticCurveTo(480, 130, 400, 190); c.quadraticCurveTo(460, 190, 510, 240); c.quadraticCurveTo(540, 260, 560, 250); c.quadraticCurveTo(600, 262, 640, 240); c.quadraticCurveTo(700, 190, 760, 130); c.quadraticCurveTo(650, 150, 590, 220); c.fill(); ell(c, 575, 240, 30, 16, 0.2); c.fill(); poly(c, [[600, 236], [660, 250], [604, 254]]); c.fill(); poly(c, [[556, 226], [536, 196], [572, 222]]); c.fill();
        [[200, 760], [240, 770], [280, 758]].forEach(function (e) { c.fillStyle = '#f5edd8'; ell(c, e[0], e[1], 22, 28); c.fill(); c.fillStyle = 'rgba(120,90,50,.3)'; circ(c, e[0] - 6, e[1] - 8, 5); c.fill(); circ(c, e[0] + 8, e[1] + 6, 4); c.fill(); });
    });

    // 9 Balony
    pic('balony', 'Balony', function (c) {
        var r = rng(9), i;
        c.fillStyle = lg(c, 0, 0, 0, 800, [[0, '#3f8ff0'], [0.7, '#a9dcff'], [1, '#e6f6ff']]); c.fillRect(0, 0, 1200, 800);
        cloud(c, 90, 150, 1.4); cloud(c, 500, 300, 1.0, 0.8); cloud(c, 900, 120, 1.2); cloud(c, 1010, 460, 0.9, 0.8); cloud(c, 300, 600, 1.1, 0.85);
        c.fillStyle = '#8fd07a'; c.beginPath(); c.moveTo(0, 720); c.bezierCurveTo(300, 660, 600, 740, 900, 680); c.bezierCurveTo(1050, 650, 1150, 690, 1200, 670); c.lineTo(1200, 800); c.lineTo(0, 800); c.fill(); c.fillStyle = '#6fbe5e'; c.beginPath(); c.moveTo(0, 770); c.bezierCurveTo(400, 730, 800, 790, 1200, 750); c.lineTo(1200, 800); c.lineTo(0, 800); c.fill();
        function balloon(x, y, s, cols) {
            c.save(); c.translate(x, y); c.scale(s, s);
            c.strokeStyle = '#5a3a20'; c.lineWidth = 3; [[-50, 110, -22, 200], [50, 110, 22, 200], [-20, 125, -14, 200], [20, 125, 14, 200]].forEach(function (l) { c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.stroke(); });
            c.fillStyle = '#9a6a30'; rr(c, -30, 200, 60, 44, 6); c.fill(); c.strokeStyle = '#6b4620'; c.lineWidth = 3; c.strokeRect(-30, 208, 60, 8);
            var n = cols.length; for (var k = 0; k < n; k++) { var a0 = Math.PI + (k / n) * 0 ; c.save(); c.beginPath(); c.moveTo(0, 130); c.bezierCurveTo(-120 + k * (240 / n) - 0, 60, -140 + k * (280 / n), -160, 0, -150); c.restore(); }
            for (k = 0; k < n; k++) { var xl = -100 + k * (200 / n), xr = -100 + (k + 1) * (200 / n); c.fillStyle = cols[k]; c.beginPath(); c.moveTo(xl * 0.35, 128); c.bezierCurveTo(xl * 1.3, 60, xl * 1.2, -140, 0, -150); c.bezierCurveTo(xr * 1.2, -140, xr * 1.3, 60, xr * 0.35, 128); c.closePath(); c.fill(); }
            c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 3; for (k = 1; k < n; k++) { var xx = -100 + k * (200 / n); c.beginPath(); c.moveTo(xx * 0.35, 128); c.bezierCurveTo(xx * 1.3, 60, xx * 1.2, -140, 0, -150); c.stroke(); }
            c.fillStyle = 'rgba(255,255,255,.28)'; ell(c, -40, -60, 22, 70, 0.4); c.fill(); c.fillStyle = '#8a5a2a'; poly(c, [[-26, 128], [26, 128], [18, 142], [-18, 142]]); c.fill(); c.restore();
        }
        balloon(300, 190, 1.35, ['#e63946', '#ffd23c', '#e63946', '#ffd23c', '#e63946']); balloon(820, 220, 1.15, ['#4dabf7', '#fff', '#4dabf7', '#fff', '#4dabf7']); balloon(600, 350, 0.75, ['#c77dff', '#ff8fab', '#c77dff', '#ff8fab']); balloon(1050, 330, 0.7, ['#69db7c', '#ffd23c', '#69db7c']); balloon(110, 440, 0.6, ['#ff9f45', '#fff', '#ff9f45']);
        for (i = 0; i < 6; i++) { var bx = 100 + i * 190, by = 700 + (i % 2) * 20; c.fillStyle = ['#ffd23c', '#ff6f91', '#c77dff'][i % 3]; for (var k = 0; k < 6; k++) { var a = k * 1.047; circ(c, bx + Math.cos(a) * 9, by + Math.sin(a) * 9, 7); c.fill(); } c.fillStyle = '#ff9f1c'; circ(c, bx, by, 6); c.fill(); }
        // birds
        c.strokeStyle = '#3a4a6a'; c.lineWidth = 4; c.lineCap = 'round'; [[430, 120], [470, 90], [520, 140], [1080, 200], [1120, 170]].forEach(function (b) { c.beginPath(); c.moveTo(b[0] - 18, b[1]); c.quadraticCurveTo(b[0] - 8, b[1] - 14, b[0], b[1]); c.quadraticCurveTo(b[0] + 8, b[1] - 14, b[0] + 18, b[1]); c.stroke(); });
    });

    root.PUZZLE_PICTURES = L;
})(window);
