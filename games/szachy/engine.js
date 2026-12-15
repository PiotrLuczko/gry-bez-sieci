// Chess engine (no DOM): 0x88 board, legal move generation with castling / en passant / promotion, make/unmake,
// alpha-beta search with quiescence and a simple positional evaluation. Pieces: 1 P, 2 N, 3 B, 4 R, 5 Q, 6 K (white positive, black negative).
// Squares: sq = rank*16 + file with rank 0 at the top (black's back rank), so white pawns move by -16.
(function (root) {
    'use strict';
    var KNIGHT = [-33, -31, -18, -14, 14, 18, 31, 33], KING = [-17, -16, -15, -1, 1, 15, 16, 17], BISHOP = [-17, -15, 15, 17], ROOK = [-16, -1, 1, 16];
    var VAL = [0, 100, 320, 330, 500, 900, 0];
    var WK = 1, WQ = 2, BK = 4, BQ = 8;
    var FL_EP = 1, FL_CK = 2, FL_CQ = 4, FL_DBL = 8;

    var PST = {
        1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
        2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
        3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
        4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
        5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
        6: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20]
    };
    var KING_END = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];

    function onBoard(sq) { return (sq & 0x88) === 0; }
    function sqOf(file, rank) { return rank * 16 + file; }

    function newState() {
        var st = { b: new Int8Array(128), side: 1, castle: 15, ep: -1, half: 0, full: 1, king: [0, 0], stack: [], keys: [] };
        return st;
    }

    function fromFEN(fen) {
        var st = newState(), parts = fen.split(' '), rows = parts[0].split('/'), map = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
        rows.forEach(function (row, r) {
            var f = 0;
            row.split('').forEach(function (ch) {
                if (ch >= '1' && ch <= '8') { f += +ch; return; }
                var lower = ch.toLowerCase(), p = map[lower] * (ch === lower ? -1 : 1);
                st.b[sqOf(f, r)] = p; if (lower === 'k') st.king[p > 0 ? 0 : 1] = sqOf(f, r);
                f++;
            });
        });
        st.side = parts[1] === 'b' ? -1 : 1;
        st.castle = 0; (parts[2] || '-').split('').forEach(function (ch) { st.castle |= { K: WK, Q: WQ, k: BK, q: BQ }[ch] || 0; });
        st.ep = parts[3] && parts[3] !== '-' ? sqOf(parts[3].charCodeAt(0) - 97, 8 - +parts[3][1]) : -1;
        st.half = +(parts[4] || 0); st.full = +(parts[5] || 1);
        st.keys = [key(st)];
        return st;
    }
    var START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    function startState() { return fromFEN(START); }

    function key(st) {                                           // repetition key (position + rights)
        var s = '';
        for (var r = 0; r < 8; r++) for (var f = 0; f < 8; f++) s += String.fromCharCode(70 + st.b[r * 16 + f]);
        return s + st.side + st.castle + (st.ep >= 0 ? st.ep : '');
    }

    function attacked(st, sq, by) {                              // is `sq` attacked by side `by`?
        var b = st.b, i, t, p;
        var pw = by > 0 ? [sq + 15, sq + 17] : [sq - 15, sq - 17];
        for (i = 0; i < 2; i++) if (onBoard(pw[i]) && b[pw[i]] === by * 1) return true;
        for (i = 0; i < 8; i++) { t = sq + KNIGHT[i]; if (onBoard(t) && b[t] === by * 2) return true; }
        for (i = 0; i < 8; i++) { t = sq + KING[i]; if (onBoard(t) && b[t] === by * 6) return true; }
        for (i = 0; i < 4; i++) {
            for (t = sq + BISHOP[i]; onBoard(t); t += BISHOP[i]) { p = b[t]; if (p) { if (p === by * 3 || p === by * 5) return true; break; } }
            for (t = sq + ROOK[i]; onBoard(t); t += ROOK[i]) { p = b[t]; if (p) { if (p === by * 4 || p === by * 5) return true; break; } }
        }
        return false;
    }
    function inCheck(st, side) { return attacked(st, st.king[side > 0 ? 0 : 1], -side); }

    // ---- move generation ---------------------------------------------------------------------------------------------
    function gen(st, capsOnly) {
        var b = st.b, side = st.side, moves = [], sq, p, i, t, q, dir;
        function add(f, to, piece, cap, pr, fl) { moves.push({ f: f, t: to, p: piece, c: cap, pr: pr || 0, fl: fl || 0 }); }
        for (sq = 0; sq < 128; sq++) {
            if (sq & 0x88) { sq += 7; continue; }
            p = b[sq]; if (!p || (p > 0) !== (side > 0)) continue;
            var ap = Math.abs(p);
            if (ap === 1) {
                dir = side > 0 ? -16 : 16;
                var startRank = side > 0 ? 6 : 1, promoRank = side > 0 ? 0 : 7, r = sq >> 4;
                t = sq + dir;
                if (onBoard(t) && !b[t]) {
                    if ((t >> 4) === promoRank) [5, 4, 3, 2].forEach(function (pr) { add(sq, t, p, 0, pr * side); });
                    else if (!capsOnly) {
                        add(sq, t, p, 0);
                        if (r === startRank && !b[t + dir]) add(sq, t + dir, p, 0, 0, FL_DBL);
                    }
                }
                [dir - 1, dir + 1].forEach(function (d) {
                    var to = sq + d; if (!onBoard(to)) return;
                    var cp = b[to];
                    if (cp && (cp > 0) !== (side > 0)) {
                        if ((to >> 4) === promoRank) [5, 4, 3, 2].forEach(function (pr) { add(sq, to, p, cp, pr * side); }); else add(sq, to, p, cp);
                    } else if (to === st.ep) add(sq, to, p, -side, 0, FL_EP);
                });
            } else if (ap === 2 || ap === 6) {
                var offs = ap === 2 ? KNIGHT : KING;
                for (i = 0; i < 8; i++) {
                    t = sq + offs[i]; if (!onBoard(t)) continue;
                    q = b[t];
                    if (!q) { if (!capsOnly) add(sq, t, p, 0); } else if ((q > 0) !== (side > 0)) add(sq, t, p, q);
                }
                if (ap === 6 && !capsOnly) {                                   // castling
                    var home = side > 0 ? 0x74 : 0x04, ks = side > 0 ? WK : BK, qs = side > 0 ? WQ : BQ;
                    if (sq === home && !attacked(st, home, -side)) {
                        if ((st.castle & ks) && !b[home + 1] && !b[home + 2] && b[home + 3] === side * 4 && !attacked(st, home + 1, -side) && !attacked(st, home + 2, -side)) add(sq, home + 2, p, 0, 0, FL_CK);
                        if ((st.castle & qs) && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === side * 4 && !attacked(st, home - 1, -side) && !attacked(st, home - 2, -side)) add(sq, home - 2, p, 0, 0, FL_CQ);
                    }
                }
            } else {
                var dirs = ap === 3 ? BISHOP : ap === 4 ? ROOK : BISHOP.concat(ROOK);
                for (i = 0; i < dirs.length; i++) {
                    for (t = sq + dirs[i]; onBoard(t); t += dirs[i]) {
                        q = b[t];
                        if (!q) { if (!capsOnly) add(sq, t, p, 0); continue; }
                        if ((q > 0) !== (side > 0)) add(sq, t, p, q);
                        break;
                    }
                }
            }
        }
        return moves;
    }

    function make(st, m) {
        var b = st.b, side = st.side, u = { m: m, castle: st.castle, ep: st.ep, half: st.half, cap: m.c };
        st.stack.push(u);
        b[m.f] = 0;
        if (m.fl & FL_EP) { var capSq = m.t + (side > 0 ? 16 : -16); u.cap = b[capSq]; b[capSq] = 0; }
        b[m.t] = m.pr ? m.pr : m.p;
        if (Math.abs(m.p) === 6) {
            st.king[side > 0 ? 0 : 1] = m.t;
            if (m.fl & FL_CK) { b[m.t - 1] = b[m.t + 1]; b[m.t + 1] = 0; }
            if (m.fl & FL_CQ) { b[m.t + 1] = b[m.t - 2]; b[m.t - 2] = 0; }
        }
        // castling rights
        var c = st.castle;
        if (Math.abs(m.p) === 6) c &= side > 0 ? ~(WK | WQ) : ~(BK | BQ);
        [[0x74, WK | WQ], [0x77, WK], [0x70, WQ], [0x04, BK | BQ], [0x07, BK], [0x00, BQ]].forEach(function (e) { if (m.f === e[0] || m.t === e[0]) c &= ~e[1]; });
        st.castle = c;
        st.ep = (m.fl & FL_DBL) ? (m.f + m.t) >> 1 : -1;
        st.half = (Math.abs(m.p) === 1 || m.c) ? 0 : st.half + 1;
        if (side < 0) st.full++;
        st.side = -side;
    }
    function unmake(st) {
        var u = st.stack.pop(), m = u.m, b = st.b; st.side = -st.side; var side = st.side;
        if (side < 0) st.full--;
        b[m.f] = m.p; b[m.t] = 0;
        if (m.fl & FL_EP) b[m.t + (side > 0 ? 16 : -16)] = u.cap; else b[m.t] = m.c;
        if (Math.abs(m.p) === 6) {
            st.king[side > 0 ? 0 : 1] = m.f;
            if (m.fl & FL_CK) { b[m.t + 1] = b[m.t - 1]; b[m.t - 1] = 0; }
            if (m.fl & FL_CQ) { b[m.t - 2] = b[m.t + 1]; b[m.t + 1] = 0; }
        }
        st.castle = u.castle; st.ep = u.ep; st.half = u.half;
    }

    function legalMoves(st) {
        var out = [], all = gen(st, false), side = st.side;
        for (var i = 0; i < all.length; i++) { make(st, all[i]); if (!inCheck(st, side)) out.push(all[i]); unmake(st); }
        return out;
    }
    function playMove(st, m) { make(st, m); st.keys.push(key(st)); }
    function undoMove(st) { unmake(st); st.keys.pop(); }

    function perft(st, depth) {
        if (depth === 0) return 1;
        var moves = gen(st, false), n = 0, side = st.side;
        for (var i = 0; i < moves.length; i++) { make(st, moves[i]); if (!inCheck(st, side)) n += perft(st, depth - 1); unmake(st); }
        return n;
    }

    // ---- game state helpers ------------------------------------------------------------------------------------------
    function insufficient(st) {
        var minors = 0, other = false, b = st.b;
        for (var sq = 0; sq < 128; sq++) { if (sq & 0x88) { sq += 7; continue; } var p = Math.abs(b[sq]); if (p === 2 || p === 3) minors++; else if (p === 1 || p === 4 || p === 5) other = true; }
        return !other && minors <= 1;
    }
    function repetitions(st) { var k = st.keys[st.keys.length - 1], n = 0; for (var i = 0; i < st.keys.length; i++) if (st.keys[i] === k) n++; return n; }
    function status(st) {                                        // {over, result: 'mat'|'pat'|'remis...', winner}
        var moves = legalMoves(st);
        if (!moves.length) return inCheck(st, st.side) ? { over: true, result: 'mat', winner: -st.side } : { over: true, result: 'pat', winner: 0 };
        if (insufficient(st)) return { over: true, result: 'materiał', winner: 0 };
        if (st.half >= 100) return { over: true, result: '50 ruchów', winner: 0 };
        if (repetitions(st) >= 3) return { over: true, result: 'powtórzenia', winner: 0 };
        return { over: false, moves: moves };
    }

    // ---- evaluation and search ---------------------------------------------------------------------------------------
    function evaluate(st) {                                     // from the point of view of the side to move
        var b = st.b, s = 0, material = 0, sq;
        for (sq = 0; sq < 128; sq++) { if (sq & 0x88) { sq += 7; continue; } var p = Math.abs(b[sq]); if (p > 1 && p < 6) material += VAL[p]; }
        var endgame = material < 2600;
        for (sq = 0; sq < 128; sq++) {
            if (sq & 0x88) { sq += 7; continue; }
            var v = b[sq]; if (!v) continue;
            var a = Math.abs(v), side = v > 0 ? 1 : -1, r = sq >> 4, f = sq & 7, idx = (side > 0 ? r : 7 - r) * 8 + f;
            var pst = a === 6 && endgame ? KING_END[idx] : PST[a][idx];
            s += side * (VAL[a] + pst);
        }
        return s * st.side;
    }

    function moveScore(m) { return (m.c ? 10 * VAL[Math.abs(m.c)] - VAL[Math.abs(m.p)] / 10 : 0) + (m.pr ? 800 : 0); }

    function quiesce(st, alpha, beta, ctx, qd) {
        ctx.nodes++;
        var stand = evaluate(st);
        if (stand >= beta) return beta;
        if (stand > alpha) alpha = stand;
        if (qd <= 0) return alpha;
        var moves = gen(st, true).sort(function (a, c) { return moveScore(c) - moveScore(a); }), side = st.side;
        for (var i = 0; i < moves.length; i++) {
            make(st, moves[i]);
            if (inCheck(st, side)) { unmake(st); continue; }
            var sc = -quiesce(st, -beta, -alpha, ctx, qd - 1);
            unmake(st);
            if (sc >= beta) return beta;
            if (sc > alpha) alpha = sc;
        }
        return alpha;
    }

    function negamax(st, depth, alpha, beta, ply, ctx) {
        if ((ctx.nodes++ & 2047) === 0 && Date.now() > ctx.deadline) ctx.stop = true;
        if (ctx.stop) return 0;
        var checked = inCheck(st, st.side);
        if (checked) depth++;
        if (depth <= 0) return quiesce(st, alpha, beta, ctx, 5);
        if (st.half >= 100) return 0;
        var moves = gen(st, false), side = st.side, legal = 0, i;
        moves.sort(function (a, c) { return moveScore(c) - moveScore(a); });
        for (i = 0; i < moves.length; i++) {
            make(st, moves[i]);
            if (inCheck(st, side)) { unmake(st); continue; }
            legal++;
            var sc = -negamax(st, depth - 1, -beta, -alpha, ply + 1, ctx);
            unmake(st);
            if (ctx.stop) return 0;
            if (sc >= beta) return beta;
            if (sc > alpha) alpha = sc;
        }
        if (!legal) return checked ? -30000 + ply : 0;
        return alpha;
    }

    // Choose a move. maxDepth / timeMs limit the search; `noise` (in centipawns) lets weaker levels pick among near-best moves.
    function bestMove(st, maxDepth, timeMs, noise) {
        var moves = legalMoves(st);
        if (!moves.length) return null;
        if (moves.length === 1) return moves[0];
        moves.sort(function (a, c) { return moveScore(c) - moveScore(a); });
        var deadline = Date.now() + timeMs, scored = null;
        var slack = noise || 0;
        for (var d = 1; d <= maxDepth; d++) {
            var ctx = { nodes: 0, stop: false, deadline: deadline }, res = [], best = -1e9;
            for (var i = 0; i < moves.length; i++) {
                var lo = best - slack;                                  // only scores above `lo` are exact; the rest are just bounds
                make(st, moves[i]);
                var sc = -negamax(st, d - 1, -1e9, -lo, 1, ctx);
                unmake(st);
                if (ctx.stop) break;
                if (sc > lo) { res.push({ m: moves[i], s: sc }); if (sc > best) best = sc; }
                else res.push({ m: moves[i], s: -1e8 });
            }
            if (ctx.stop) break;
            res.sort(function (a, c) { return c.s - a.s; });
            scored = res; moves = res.map(function (r) { return r.m; });
            if (res[0].s > 20000) break;                                // forced mate found
        }
        if (!scored) return moves[Math.floor(Math.random() * moves.length)];
        var top = scored[0].s, pool = scored.filter(function (r) { return r.s >= top - (noise || 0); });
        return pool[Math.floor(Math.random() * pool.length)].m;
    }

    function toAlg(sq) { return String.fromCharCode(97 + (sq & 7)) + (8 - (sq >> 4)); }

    root.CHESS = { startState: startState, fromFEN: fromFEN, legalMoves: legalMoves, playMove: playMove, undoMove: undoMove, inCheck: inCheck, status: status,
        bestMove: bestMove, perft: perft, evaluate: evaluate, toAlg: toAlg, sqOf: sqOf, attacked: attacked };
})(typeof window !== 'undefined' ? window : globalThis);
