// Draughts engine (no DOM). Variants: 8x8 (Russian rules: a man that reaches the last row in the middle of a capture becomes a king
// and continues, free choice of capture) and 10x10 (Polish / international: promotion only when the move ends there, and the
// capture that takes the most pieces is mandatory). Men capture backwards, kings fly. Capturing is mandatory.
// Board: array of N*N, index y*N+x; 0 empty, 1/2 white man/king, -1/-2 black man/king. White starts at the bottom (larger y).
(function (root) {
    'use strict';
    var DIRS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];

    function rulesFor(n) { return { n: n, promoteMid: n === 8, majority: n === 10, rowsPer: n === 8 ? 3 : 4 }; }

    function initial(rules) {
        var n = rules.n, b = new Array(n * n).fill(0);
        for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
            if ((x + y) % 2 !== 1) continue;
            if (y < rules.rowsPer) b[y * n + x] = -1; else if (y >= n - rules.rowsPer) b[y * n + x] = 1;
        }
        return b;
    }

    function lastRow(side, n) { return side > 0 ? 0 : n - 1; }

    // ---- capture search -----------------------------------------------------------------------------------------
    function captureSeqs(b, rules, x0, y0) {
        var n = rules.n, piece = b[y0 * n + x0], side = piece > 0 ? 1 : -1, out = [];
        b[y0 * n + x0] = 0;                                    // the moving piece leaves its square while it jumps
        function enemy(v) { return v !== 0 && (v > 0) !== (side > 0); }

        function dfs(x, y, king, caps, path) {                // returns the number of sequences it added
            var added = 0;
            DIRS.forEach(function (d) {
                var options = [];                              // {cap: idx, landings: [[x,y]...]}
                if (king) {
                    var k = 1, cx, cy;
                    for (; ; k++) {
                        cx = x + d[0] * k; cy = y + d[1] * k;
                        if (cx < 0 || cy < 0 || cx >= n || cy >= n) return;
                        if (b[cy * n + cx] === 0) continue;
                        break;
                    }
                    var v = b[cy * n + cx];
                    if (!enemy(v) || caps.indexOf(cy * n + cx) >= 0) return;
                    var lands = [], lx = cx + d[0], ly = cy + d[1];
                    while (lx >= 0 && ly >= 0 && lx < n && ly < n && b[ly * n + lx] === 0) { lands.push([lx, ly]); lx += d[0]; ly += d[1]; }
                    if (lands.length) options.push({ cap: cy * n + cx, landings: lands });
                } else {
                    var mx = x + d[0], my = y + d[1], lx2 = x + 2 * d[0], ly2 = y + 2 * d[1];
                    if (lx2 < 0 || ly2 < 0 || lx2 >= n || ly2 >= n) return;
                    var mv = b[my * n + mx];
                    if (enemy(mv) && caps.indexOf(my * n + mx) < 0 && b[ly2 * n + lx2] === 0) options.push({ cap: my * n + mx, landings: [[lx2, ly2]] });
                }
                options.forEach(function (o) {
                    var subs = [], newCaps = caps.concat(o.cap);
                    var hasCont = false, perLanding = o.landings.map(function (L) {
                        var nk = king || (rules.promoteMid && L[1] === lastRow(side, n));
                        var mark = out.length;
                        var c = dfs(L[0], L[1], nk, newCaps, path.concat([L]));
                        var got = out.splice(mark);            // sequences found beyond this landing
                        if (c > 0) hasCont = true;
                        return { L: L, nk: nk, got: got };
                    });
                    perLanding.forEach(function (pl) {
                        if (hasCont) { if (pl.got.length) { pl.got.forEach(function (s) { out.push(s); }); added += pl.got.length; } }
                        else { out.push({ from: [x0, y0], path: path.concat([pl.L]), caps: newCaps, king: pl.nk }); added++; }
                    });
                });
            });
            return added;
        }
        dfs(x0, y0, Math.abs(piece) === 2, [], []);
        b[y0 * n + x0] = piece;
        return out;
    }

    function genMoves(b, side, rules) {
        var n = rules.n, caps = [], quiet = [], x, y;
        for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
            var p = b[y * n + x];
            if (!p || (p > 0) !== (side > 0)) continue;
            var c = captureSeqs(b, rules, x, y);
            for (var i = 0; i < c.length; i++) caps.push(c[i]);
        }
        if (caps.length) {
            if (rules.majority) { var mx = 0; caps.forEach(function (m) { mx = Math.max(mx, m.caps.length); }); caps = caps.filter(function (m) { return m.caps.length === mx; }); }
            return caps;
        }
        for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
            var q = b[y * n + x];
            if (!q || (q > 0) !== (side > 0)) continue;
            DIRS.forEach(function (d) {
                if (Math.abs(q) === 1) {
                    if (d[1] !== -side) return;                // men only move forward
                    var nx = x + d[0], ny = y + d[1];
                    if (nx >= 0 && ny >= 0 && nx < n && ny < n && b[ny * n + nx] === 0) quiet.push({ from: [x, y], path: [[nx, ny]], caps: [], king: ny === lastRow(side, n) });
                } else {
                    var k = 1;
                    for (; ; k++) {
                        var kx = x + d[0] * k, ky = y + d[1] * k;
                        if (kx < 0 || ky < 0 || kx >= n || ky >= n || b[ky * n + kx] !== 0) break;
                        quiet.push({ from: [x, y], path: [[kx, ky]], caps: [], king: true });
                    }
                }
            });
        }
        return quiet;
    }

    function apply(b, m, rules) {
        var n = rules.n, b2 = b.slice(), p = b2[m.from[1] * n + m.from[0]], side = p > 0 ? 1 : -1;
        b2[m.from[1] * n + m.from[0]] = 0;
        m.caps.forEach(function (i) { b2[i] = 0; });
        var end = m.path[m.path.length - 1];
        var king = Math.abs(p) === 2 || m.king || end[1] === lastRow(side, n);
        b2[end[1] * n + end[0]] = side * (king ? 2 : 1);
        return b2;
    }

    // ---- evaluation and search (used by the computer player) ---------------------------------------------------------
    function evaluate(b, rules) {                              // positive = good for white
        var n = rules.n, s = 0;
        for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
            var p = b[y * n + x]; if (!p) continue;
            var side = p > 0 ? 1 : -1, v;
            if (Math.abs(p) === 2) v = 320 + (2 - Math.abs(x - (n - 1) / 2) / 2 - Math.abs(y - (n - 1) / 2) / 2) * 3;
            else { var adv = side > 0 ? (n - 1 - y) : y; v = 100 + adv * 4 + (adv === 0 ? 8 : 0) + (x === 0 || x === n - 1 ? -2 : 0); }
            s += side * v;
        }
        return s;
    }

    function search(b, side, depth, alpha, beta, rules, ctx, ply) {
        if (ctx.stop || (ctx.nodes++ & 1023) === 0 && Date.now() > ctx.deadline) { ctx.stop = true; return 0; }
        var moves = genMoves(b, side, rules);
        if (!moves.length) return side > 0 ? -100000 + ply : 100000 - ply;
        if (depth <= 0) return evaluate(b, rules);
        moves.sort(function (a, c) { return c.caps.length - a.caps.length; });
        var best = side > 0 ? -1e9 : 1e9;
        for (var i = 0; i < moves.length; i++) {
            var v = search(apply(b, moves[i], rules), -side, depth - 1, alpha, beta, rules, ctx, ply + 1);
            if (ctx.stop) return 0;
            if (side > 0) { if (v > best) best = v; if (best > alpha) alpha = best; } else { if (v < best) best = v; if (best < beta) beta = best; }
            if (beta <= alpha) break;
        }
        return best;
    }

    // choose a move: iterative deepening up to maxDepth within timeMs; randomness (0..1) picks among near-equal moves for weaker levels
    function bestMove(b, side, rules, maxDepth, timeMs, randomness) {
        var moves = genMoves(b, side, rules);
        if (!moves.length) return null;
        if (moves.length === 1) return moves[0];
        var chosen = moves[0], scored = null, deadline = Date.now() + timeMs;
        for (var d = 1; d <= maxDepth; d++) {
            var ctx = { nodes: 0, stop: false, deadline: deadline }, res = [];
            for (var i = 0; i < moves.length; i++) {
                var v = search(apply(b, moves[i], rules), -side, d - 1, -1e9, 1e9, rules, ctx, 1);
                if (ctx.stop) break;
                res.push({ m: moves[i], v: v });
            }
            if (ctx.stop) break;
            scored = res;
            res.sort(function (p, q) { return side > 0 ? q.v - p.v : p.v - q.v; });
            moves = res.map(function (r) { return r.m; });
        }
        if (!scored) return moves[Math.floor(Math.random() * moves.length)];
        var top = scored[0].v, margin = randomness * 60;
        var pool = scored.filter(function (r) { return side > 0 ? r.v >= top - margin : r.v <= top + margin; });
        return pool[Math.floor(Math.random() * pool.length)].m;
    }

    function perft(b, side, depth, rules) {
        if (depth === 0) return 1;
        var moves = genMoves(b, side, rules), t = 0;
        for (var i = 0; i < moves.length; i++) t += perft(apply(b, moves[i], rules), -side, depth - 1, rules);
        return t;
    }

    root.DRAUGHTS = { rulesFor: rulesFor, initial: initial, genMoves: genMoves, apply: apply, evaluate: evaluate, bestMove: bestMove, perft: perft, lastRow: lastRow };
})(typeof window !== 'undefined' ? window : globalThis);
