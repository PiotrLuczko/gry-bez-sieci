// Pinball engine (no DOM): one ball, fixed-step physics against line segments, circles and two swinging flippers, plus the rules
// (3 balls, bumpers, slingshots, stand-up targets, rollover lanes, a kick-out saucer, ball save, bonus multiplier).
// Units: table is 480 x 700, y points down, gravity pulls along +y (the table is tilted). Angles of flippers are in radians.
(function (root) {
    'use strict';
    var W = 480, H = 700, R = 10, G = 950, DT = 1 / 240, MAXV = 1500;
    var LANE_X = 444, LANE_REST = 672;

    function create() {
        var T = { W: W, H: H, R: R };
        var segs = [], bumpers = [], posts = [], lanes = [], targets = [], flippers = [], slings = [];

        function seg(x1, y1, x2, y2, o) { o = o || {}; var s = { x1: x1, y1: y1, x2: x2, y2: y2, e: o.e === undefined ? 0.4 : o.e, kind: o.kind || 'wall', id: o.id, kick: o.kick || 0, flash: 0 }; segs.push(s); return s; }
        function poly(pts, o) { for (var i = 0; i < pts.length - 1; i++) seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], o); }

        // ---- table geometry --------------------------------------------------------------------------------------------
        var arch = [], i, a;
        for (i = 0; i <= 44; i++) { a = Math.PI + (Math.PI * i) / 44; arch.push([240 + 220 * Math.cos(a), 250 + 220 * Math.sin(a)]); }   // top arch, left wall to right wall
        poly([[20, 596], [20, 250]]); poly(arch); poly([[460, 250], [460, 700]]);
        seg(460, 700, 428, 700, { kind: 'wall', e: 0.1 });                                                                      // plunger lane floor
        poly([[428, 300], [428, 700]]);                                                                                          // separator between the plunger lane and the table
        posts.push({ x: 428, y: 300, r: 4, e: 0.5 });
        // lower guides and outlanes (left, mirrored on the right around x = 224)
        function mirror(x) { return 448 - x; }
        [[1, 0], [-1, 0]].forEach(function (side) {
            var m = side[0], X = function (x) { return m === 1 ? x : mirror(x); };
            poly([[X(48), 470], [X(48), 548], [X(146), 618]], { e: 0.3 });                                                     // outlane divider + inlane guide
            posts.push({ x: X(48), y: 470, r: 5, e: 0.5 });
            var sl = { m: m, kickSeg: seg(X(72), 472, X(118), 546, { kind: 'sling', kick: 330, e: 0.6, id: m === 1 ? 'sl' : 'sr' }), id: m === 1 ? 'sl' : 'sr', flash: 0 };
            seg(X(72), 472, X(72), 530, { kind: 'rubber', e: 0.5 }); seg(X(72), 530, X(118), 546, { kind: 'rubber', e: 0.5 });
            slings.push(sl);
        });
        // bumpers
        [[170, 230, 'b1'], [278, 230, 'b2'], [224, 305, 'b3']].forEach(function (b) { bumpers.push({ x: b[0], y: b[1], r: 24, id: b[2], flash: 0, kick: 520 }); });
        // rubber posts
        [[122, 385], [326, 385], [200, 140], [248, 140]].forEach(function (p) { posts.push({ x: p[0], y: p[1], r: p[1] === 385 ? 8 : 5, e: 0.55 }); });
        // rollover lanes (lit by rolling over them)
        [[176, 120, 'l1'], [224, 108, 'l2'], [272, 120, 'l3']].forEach(function (l) { lanes.push({ x: l[0], y: l[1], r: 15, id: l[2], lit: false }); });
        // stand-up targets on both side walls
        [0, 1].forEach(function (sideIdx) {
            [300, 346, 392].forEach(function (y, k) {
                var x = sideIdx === 0 ? 34 : 414, id = (sideIdx === 0 ? 'tl' : 'tr') + k;
                var s = seg(x, y, x, y + 34, { kind: 'target', id: id, e: 0.5 }); s.side = sideIdx ? -1 : 1;
                targets.push({ id: id, seg: s, lit: false, cool: 0, bank: sideIdx });
            });
        });
        // saucer (kick-out hole)
        var saucer = { x: 224, y: 420, r: 17, state: 'idle', timer: 0, flash: 0 };
        // flippers
        function flipper(px, py, m) { return { px: px, py: py, m: m, len: 62, r0: 11, r1: 7, rest: 0.52, up: -0.44, angle: 0.52, omega: 0, on: false, speed: 19 }; }
        flippers.push(flipper(150, 632, 1), flipper(298, 632, -1));
        function tip(f) { return { x: f.px + f.m * f.len * Math.cos(f.angle), y: f.py + f.len * Math.sin(f.angle) }; }

        T.segs = segs; T.bumpers = bumpers; T.posts = posts; T.lanes = lanes; T.targets = targets; T.flippers = flippers; T.slings = slings; T.saucer = saucer; T.tip = tip;
        T.laneX = LANE_X; T.laneRest = LANE_REST; T.arch = arch;

        // ---- game state -------------------------------------------------------------------------------------------------
        T.events = []; T.score = 0; T.balls = 3; T.ballNo = 1; T.mult = 1; T.state = 'plunger'; T.charge = 0; T.charging = false; T.saveT = 0; T.saveUsed = false; T.over = false; T.extraGiven = false;
        T.ball = { x: LANE_X, y: LANE_REST, vx: 0, vy: 0 }; T.trail = []; T.stuckT = 0; T.playT = 0; T.bonusInfo = null; T.hits = 0; T.acc = 0; T.msgT = 0;
        function ev(name, data) { T.events.push({ name: name, data: data }); }
        T.ev = ev;
        function add(n, mul) { var v = Math.round(n * (mul ? T.mult : 1)); T.score += v; if (!T.extraGiven && T.score >= 30000) { T.extraGiven = true; T.balls++; ev('extra'); } return v; }

        function newBall() { T.ball.x = LANE_X; T.ball.y = LANE_REST; T.ball.vx = 0; T.ball.vy = 0; T.state = 'plunger'; T.charge = 0; T.charging = false; T.trail.length = 0; T.stuckT = 0; }
        T.reset = function () {
            T.score = 0; T.balls = 3; T.ballNo = 1; T.mult = 1; T.over = false; T.extraGiven = false; T.hits = 0; T.saveUsed = false;
            T.lanes.forEach(function (l) { l.lit = false; }); T.targets.forEach(function (t) { t.lit = false; }); T.saucer.state = 'idle'; newBall(); T.events.length = 0;
        };
        T.setFlipper = function (side, on) { var f = flippers[side === 'l' ? 0 : 1]; if (on && !f.on && !T.over) ev('flip', side); f.on = on && !T.over; };
        T.setCharge = function (on) {
            if (T.state !== 'plunger' || T.over) { T.charging = false; return; }
            if (on) { T.charging = true; } else if (T.charging) { launch(); }
        };
        function launch() {
            var p = Math.max(0.1, T.charge); T.charging = false; T.ball.vx = 0; T.ball.vy = -(700 + 900 * p); T.state = 'play'; T.saveT = T.saveUsed ? 0 : 9; T.playT = 0; T.charge = 0; ev('launch', p);
        }
        T.launch = function (p) { if (T.state !== 'plunger') return; T.charge = p === undefined ? 1 : p; launch(); };

        // ---- physics ------------------------------------------------------------------------------------------------------
        function closestOnSeg(px, py, s) {
            var dx = s.x2 - s.x1, dy = s.y2 - s.y1, l2 = dx * dx + dy * dy, t = l2 ? ((px - s.x1) * dx + (py - s.y1) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
            return { x: s.x1 + t * dx, y: s.y1 + t * dy, t: t };
        }
        function collideSegments(b) {
            for (var i = 0; i < segs.length; i++) {
                var s = segs[i], c = closestOnSeg(b.x, b.y, s), dx = b.x - c.x, dy = b.y - c.y, d2 = dx * dx + dy * dy;
                if (d2 >= R * R) continue;
                var d = Math.sqrt(d2), nx, ny;
                if (d > 1e-6) { nx = dx / d; ny = dy / d; } else { var ex = s.x2 - s.x1, ey = s.y2 - s.y1, el = Math.sqrt(ex * ex + ey * ey) || 1; nx = ey / el; ny = -ex / el; d = 0; }
                b.x += nx * (R - d); b.y += ny * (R - d);
                var vn = b.vx * nx + b.vy * ny;
                if (vn < 0) {
                    b.vx -= (1 + s.e) * vn * nx; b.vy -= (1 + s.e) * vn * ny;
                    if (s.kind === 'sling' && vn < -60) { b.vx += nx * s.kick; b.vy += ny * s.kick; s.flash = 1; slings.forEach(function (sl) { if (sl.kickSeg === s) { sl.flash = 1; } }); ev('sling', s.id); add(20, false); }
                    else if (s.kind === 'target' && vn < -40) hitTarget(s);
                }
            }
        }
        function hitTarget(s) {
            var t = targets.filter(function (q) { return q.seg === s; })[0]; if (!t || t.cool > 0) return;
            t.cool = 0.15; t.flash = 1; if (!t.lit) { t.lit = true; ev('target', t.id); add(500, true); } else { ev('target', t.id); add(100, true); }
            T.hits++;
            var bank = targets.filter(function (q) { return q.bank === t.bank; });
            if (bank.every(function (q) { return q.lit; })) { add(3000, true); ev('bank', t.bank); bank.forEach(function (q) { q.lit = false; }); T.msgT = 1.5; T.msg = 'Komplet celów! +' + 3000 * T.mult; }
        }
        function collideCircle(b, c, e, kick) {
            var dx = b.x - c.x, dy = b.y - c.y, d2 = dx * dx + dy * dy, rr = R + c.r;
            if (d2 >= rr * rr) return false;
            var d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d; b.x = c.x + nx * rr; b.y = c.y + ny * rr;
            var vn = b.vx * nx + b.vy * ny;
            if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
            if (kick) { var vout = b.vx * nx + b.vy * ny; if (vout < kick) { b.vx += nx * (kick - vout); b.vy += ny * (kick - vout); } }
            return true;
        }
        function collideFlipper(b, f) {
            var tp = tip(f), sx = tp.x - f.px, sy = tp.y - f.py, l2 = sx * sx + sy * sy, t = Math.max(0, Math.min(1, ((b.x - f.px) * sx + (b.y - f.py) * sy) / l2));
            var cx = f.px + sx * t, cy = f.py + sy * t, rad = f.r0 + (f.r1 - f.r0) * t, dx = b.x - cx, dy = b.y - cy, d2 = dx * dx + dy * dy, rr = R + rad;
            if (d2 >= rr * rr) return;
            var d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d; b.x = cx + nx * rr; b.y = cy + ny * rr;
            var vsx = f.omega * (-(cy - f.py) * f.m), vsy = f.omega * ((cx - f.px) * f.m);                  // velocity of the flipper surface at the contact point
            var rvx = b.vx - vsx, rvy = b.vy - vsy, vn = rvx * nx + rvy * ny;
            if (vn < 0) { rvx -= (1 + 0.32) * vn * nx; rvy -= (1 + 0.32) * vn * ny; b.vx = rvx + vsx; b.vy = rvy + vsy; if (Math.abs(f.omega) > 4) ev('flipperhit', f.m); }
        }
        function updateFlippers(h) {
            flippers.forEach(function (f) {
                var target = f.on ? f.up : f.rest, old = f.angle, step = f.speed * h;
                if (Math.abs(target - old) <= step) f.angle = target; else f.angle += target > old ? step : -step;
                f.omega = (f.angle - old) / h;
            });
        }
        function sub(h) {
            updateFlippers(h);
            T.targets.forEach(function (t) { if (t.cool > 0) t.cool -= h; });
            var b = T.ball;
            if (T.state === 'plunger') { if (T.charging) T.charge = Math.min(1, T.charge + h / 1.1); b.x = LANE_X; b.y = LANE_REST; b.vx = b.vy = 0; return; }
            if (T.state === 'saucer') { saucer.timer -= h; if (saucer.timer <= 0) { saucer.state = 'idle'; T.state = 'play'; var dir = (Math.random() < 0.5 ? -1 : 1); b.vx = dir * (140 + Math.random() * 120); b.vy = 260 + Math.random() * 120; b.x = saucer.x; b.y = saucer.y + saucer.r + R + 1; ev('eject'); } return; }
            if (T.state !== 'play') return;
            b.vy += G * h; b.x += b.vx * h; b.y += b.vy * h;
            var damp = 0.9997; b.vx *= damp; b.vy *= damp;
            var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy); if (sp > MAXV) { b.vx *= MAXV / sp; b.vy *= MAXV / sp; }
            for (var pass = 0; pass < 2; pass++) {
                collideSegments(b);
                for (var i = 0; i < posts.length; i++) collideCircle(b, posts[i], posts[i].e, 0);
                for (i = 0; i < bumpers.length; i++) { var bp = bumpers[i]; if (collideCircle(b, bp, 0.6, bp.kick)) { if (bp.flash < 0.6) { bp.flash = 1; ev('bumper', bp.id); add(100, true); T.hits++; } } }
                for (i = 0; i < flippers.length; i++) collideFlipper(b, flippers[i]);
            }
            sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy); if (sp > MAXV) { b.vx *= MAXV / sp; b.vy *= MAXV / sp; sp = MAXV; }
            // sensors
            for (i = 0; i < lanes.length; i++) { var l = lanes[i]; if (!l.lit && (b.x - l.x) * (b.x - l.x) + (b.y - l.y) * (b.y - l.y) < l.r * l.r) { l.lit = true; ev('lane', l.id); add(300, true); if (lanes.every(function (q) { return q.lit; })) { T.mult = Math.min(5, T.mult + 1); add(2500, false); ev('mult', T.mult); lanes.forEach(function (q) { q.lit = false; }); T.msgT = 1.5; T.msg = 'Mnożnik ×' + T.mult + '!'; } } }
            if (saucer.state === 'idle' && (b.x - saucer.x) * (b.x - saucer.x) + (b.y - saucer.y) * (b.y - saucer.y) < 13 * 13) {
                saucer.state = 'held'; saucer.timer = 1.1; T.state = 'saucer'; b.x = saucer.x; b.y = saucer.y; b.vx = b.vy = 0; ev('saucer'); add(2000, true); T.msgT = 1.2; T.msg = 'Kieszeń! +' + 2000 * T.mult;
            }
            // safety net: never leave the table sideways or upwards
            if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); } if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx); } if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); }
            // back in the plunger lane and resting: allow a new launch
            if (b.x > 430 && b.y > LANE_REST - 3 && Math.abs(b.vy) < 30 && Math.abs(b.vx) < 30) { T.state = 'plunger'; T.charge = 0; T.charging = false; ev('plunger'); return; }
            // stuck ball: gentle random kick
            if (sp < 12 && !(b.x > 430 && b.y > 640)) { T.stuckT += h; if (T.stuckT > 4) { b.vx += (Math.random() - 0.5) * 240; b.vy -= 160; T.stuckT = 0; ev('unstick'); } } else T.stuckT = 0;
            // drain
            if (b.y > H + 30) drain();
        }
        function drain() {
            // the ball save returns a ball once; the ball it gives back has no save of its own
            if (T.saveT > 0) { ev('save'); T.saveUsed = true; T.msgT = 1.4; T.msg = 'Ratunek kuli!'; newBall(); return; }
            ev('drain'); var bonus = 1000 * T.mult; T.bonusInfo = { bonus: bonus, mult: T.mult }; add(bonus, false);
            T.balls--; T.mult = 1; T.saveUsed = false; T.lanes.forEach(function (l) { l.lit = false; });
            if (T.balls <= 0) { T.over = true; T.state = 'over'; ev('over'); } else { T.ballNo++; newBall(); ev('nextball'); }
        }
        T.step = function (dt) {
            T.acc += Math.min(dt, 0.05); var n = 0;
            while (T.acc >= DT && n++ < 24) {
                sub(DT); T.acc -= DT;
            }
            if (T.state === 'play') { T.saveT = Math.max(0, T.saveT - dt); T.playT += dt; }
            var k = Math.min(1, dt * 6); bumpers.forEach(function (bp) { bp.flash = Math.max(0, bp.flash - dt * 5); }); slings.forEach(function (sl) { sl.flash = Math.max(0, sl.flash - dt * 5); });
            targets.forEach(function (t) { if (t.flash) t.flash = Math.max(0, t.flash - dt * 4); }); segs.forEach(function (s) { if (s.flash) s.flash = Math.max(0, s.flash - dt * 5); });
            if (T.msgT > 0) T.msgT -= dt;
            T.trail.push({ x: T.ball.x, y: T.ball.y }); if (T.trail.length > 7) T.trail.shift();
        };
        T.reset();
        return T;
    }
    root.PINBALL = { create: create, W: W, H: H, R: R };
})(typeof window !== 'undefined' ? window : globalThis);
