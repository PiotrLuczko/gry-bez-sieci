// Jigsaw engine (no DOM needed except for drawing helpers): a grid of pieces with classic tabs and blanks, free-floating pieces that snap together
// into groups when they are put next to a neighbour, and a check for the finished picture.
// Positions are table coordinates of the top-left corner of each piece's base rectangle (without its tabs).
(function (root) {
    'use strict';
    function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

    // One edge from A to B with a tab bulging to the side of the unit vector n (or flat when n is null). `ctx` only needs moveTo/lineTo/quadraticCurveTo.
    function edge(ctx, ax, ay, bx, by, nx, ny, first) {
        var dx = bx - ax, dy = by - ay, L = Math.sqrt(dx * dx + dy * dy);
        if (first) ctx.moveTo(ax, ay);
        if (nx === null) { ctx.lineTo(bx, by); return; }
        function P(u, v) { return [ax + u * dx + v * L * nx, ay + u * dy + v * L * ny]; }
        var p;
        p = P(0.34, 0); ctx.lineTo(p[0], p[1]);
        var c = P(0.42, 0.0), e = P(0.44, 0.07); ctx.quadraticCurveTo(c[0], c[1], e[0], e[1]);
        var a0 = Math.atan2(-0.08, -0.06) + 2 * Math.PI, a1 = Math.atan2(-0.08, 0.06), steps = 14;      // exact mirror image, so neighbouring edges coincide
        for (var i = 1; i <= steps; i++) { var a = a0 + (a1 - a0) * i / steps; p = P(0.5 + 0.1 * Math.cos(a), 0.15 + 0.1 * Math.sin(a)); ctx.lineTo(p[0], p[1]); }
        c = P(0.58, 0.0); e = P(0.66, 0); ctx.quadraticCurveTo(c[0], c[1], e[0], e[1]);
        ctx.lineTo(bx, by);
    }

    function create(o) {
        var cols = o.cols, rows = o.rows, pw = o.pw, ph = o.ph, r = rng(o.seed || 1);
        var J = { cols: cols, rows: rows, pw: pw, ph: ph, pieces: [], groups: {}, order: [], nextGroup: 0, tol: Math.max(9, 0.3 * Math.min(pw, ph)) };
        // tab directions: hs[r][c] between (r,c) and (r+1,c): +1 = the upper piece has the tab; vs[r][c] between (r,c) and (r,c+1): +1 = the left piece has the tab
        var hs = [], vs = [], i, j;
        for (i = 0; i < rows; i++) { hs.push([]); vs.push([]); for (j = 0; j < cols; j++) { hs[i].push(r() < 0.5 ? 1 : -1); vs[i].push(r() < 0.5 ? 1 : -1); } }
        J.hs = hs; J.vs = vs;
        for (i = 0; i < rows; i++) for (j = 0; j < cols; j++) { var id = i * cols + j; J.pieces.push({ id: id, r: i, c: j, x: j * pw, y: i * ph, g: id }); J.groups[id] = [id]; J.order.push(id); }
        J.nextGroup = rows * cols;
        // the outline of a piece whose base rectangle is at (ox, oy)
        J.path = function (ctx, ri, ci, ox, oy) {
            ctx.beginPath();
            edge(ctx, ox, oy, ox + pw, oy, ri === 0 ? null : 0, ri === 0 ? null : hs[ri - 1][ci], true);
            edge(ctx, ox + pw, oy, ox + pw, oy + ph, ci === cols - 1 ? null : vs[ri][ci], ci === cols - 1 ? null : 0);
            edge(ctx, ox + pw, oy + ph, ox, oy + ph, ri === rows - 1 ? null : 0, ri === rows - 1 ? null : hs[ri][ci]);
            edge(ctx, ox, oy + ph, ox, oy, ci === 0 ? null : vs[ri][ci - 1], ci === 0 ? null : 0);
            ctx.closePath();
        };
        J.scatter = function (x0, y0, x1, y1, rnd) {                                      // random positions inside the box (top-left corners)
            rnd = rnd || r;
            J.pieces.forEach(function (p) { p.x = x0 + rnd() * Math.max(1, x1 - x0 - pw); p.y = y0 + rnd() * Math.max(1, y1 - y0 - ph); });
        };
        J.moveGroup = function (g, dx, dy) { J.groups[g].forEach(function (id) { J.pieces[id].x += dx; J.pieces[id].y += dy; }); };
        J.bringToFront = function (g) { var k = J.order.indexOf(g); if (k >= 0) { J.order.splice(k, 1); J.order.push(g); } };
        function union(a, b) {                                                             // merge group b into a
            J.groups[b].forEach(function (id) { J.pieces[id].g = a; J.groups[a].push(id); }); delete J.groups[b]; J.order.splice(J.order.indexOf(b), 1);
        }
        // after a drop: snap the group to any neighbour that is (almost) in its right place relative to it; returns the number of merges
        J.settle = function (g) {
            var merged = 0, again = true;
            while (again) {
                again = false;
                var ids = J.groups[g].slice();
                for (var k = 0; k < ids.length && !again; k++) {
                    var p = J.pieces[ids[k]];
                    var nb = [[0, 1], [0, -1], [1, 0], [-1, 0]];
                    for (var n = 0; n < 4; n++) {
                        var rr = p.r + nb[n][0], cc = p.c + nb[n][1]; if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
                        var q = J.pieces[rr * cols + cc]; if (q.g === g) continue;
                        var ex = q.x - (p.x + nb[n][1] * pw), ey = q.y - (p.y + nb[n][0] * ph);
                        if (Math.abs(ex) < J.tol && Math.abs(ey) < J.tol) {
                            var big = J.groups[q.g].length >= J.groups[g].length;
                            if (big) { J.moveGroup(g, ex, ey); var old = g; g = q.g; union(g, old); } else { var og = q.g; J.moveGroup(og, -ex, -ey); union(g, og); }
                            merged++; again = true; break;
                        }
                    }
                }
            }
            return { merged: merged, group: g };
        };
        J.solved = function () { return Object.keys(J.groups).length === 1; };
        J.hit = function (ctx, x, y) {                                                     // topmost piece under the point, or -1
            for (var k = J.order.length - 1; k >= 0; k--) {
                var ids = J.groups[J.order[k]];
                for (var m = ids.length - 1; m >= 0; m--) { var p = J.pieces[ids[m]]; if (x < p.x - pw * 0.3 || x > p.x + pw * 1.3 || y < p.y - ph * 0.3 || y > p.y + ph * 1.3) continue; J.path(ctx, p.r, p.c, p.x, p.y); if (ctx.isPointInPath(x, y)) return p.id; }
            }
            return -1;
        };
        return J;
    }
    root.JIGSAW = { create: create, edge: edge };
})(typeof window !== 'undefined' ? window : globalThis);
