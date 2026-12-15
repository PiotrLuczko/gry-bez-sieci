// Generates Sokoban levels: rooms are built at random, boxes start on the goals and are pulled around at random (reverse play), so every
// level is solvable by construction. A separate solver (BFS over pushes with dead-square pruning) then finds the shortest push solution;
// levels are graded by it. Output: games/sokoban/levels.js   (node make_sokoban.mjs [seed])
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let seed = +(process.argv[2] || 12345);
const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const DIRS = [[0, -1, 'u'], [-1, 0, 'l'], [0, 1, 'd'], [1, 0, 'r']];

function makeRoom(W, H) {
    const wall = new Array(W * H).fill(false);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x === 0 || y === 0 || x === W - 1 || y === H - 1) wall[y * W + x] = true;
    const blocks = 3 + Math.floor(rnd() * (W * H / 5));
    for (let i = 0; i < blocks; i++) {
        const bw = 1 + Math.floor(rnd() * 2), bh = 1 + Math.floor(rnd() * 2), bx = 1 + Math.floor(rnd() * (W - 2)), by = 1 + Math.floor(rnd() * (H - 2));
        for (let y = by; y < by + bh && y < H - 1; y++) for (let x = bx; x < bx + bw && x < W - 1; x++) wall[y * W + x] = true;
    }
    return wall;
}
function connected(W, H, wall) {
    let start = wall.findIndex((w) => !w); if (start < 0) return false;
    const seen = new Set([start]), q = [start];
    while (q.length) { const c = q.pop(), x = c % W, y = (c / W) | 0; for (const [dx, dy] of DIRS) { const n = (y + dy) * W + x + dx; if (!wall[n] && !seen.has(n)) { seen.add(n); q.push(n); } } }
    return seen.size === wall.filter((w) => !w).length;
}

// ---- solver ------------------------------------------------------------------------------------------------------
function solve(W, H, wall, goals, boxes0, player0, cap = 1500000) {
    const N = W * H, isGoal = new Array(N).fill(false); goals.forEach((g) => (isGoal[g] = true));
    // dead squares: cells from which a lone box can never reach a goal (reverse pulls ignoring other boxes)
    const alive = new Array(N).fill(false), st = [];
    goals.forEach((g) => { alive[g] = true; st.push(g); });
    while (st.length) {
        const c = st.pop(), x = c % W, y = (c / W) | 0;
        for (const [dx, dy] of DIRS) { const b = (y + dy) * W + x + dx, p = (y + 2 * dy) * W + x + 2 * dx; if (!wall[b] && !wall[p] && !alive[b]) { alive[b] = true; st.push(b); } }
    }
    const key = (boxes, pr) => boxes.join(',') + '|' + pr;
    function region(boxes, p, blockedSet) {                      // player reachable cells; returns {mark, rep}
        const mark = new Uint8Array(N), q = [p]; mark[p] = 1; let rep = p;
        while (q.length) { const c = q.pop(); if (c < rep) rep = c; const x = c % W, y = (c / W) | 0; for (const [dx, dy] of DIRS) { const n = (y + dy) * W + x + dx; if (!wall[n] && !mark[n] && !blockedSet.has(n)) { mark[n] = 1; q.push(n); } } }
        return { mark, rep };
    }
    const start = boxes0.slice().sort((a, b) => a - b), r0 = region(start, player0, new Set(start));
    const seen = new Map(); seen.set(key(start, r0.rep), null);
    let frontier = [{ boxes: start, p: player0, rep: r0.rep, parent: null, push: null }], depth = 0, visited = 1;
    const isWin = (boxes) => boxes.every((b) => isGoal[b]);
    if (isWin(start)) return { pushes: 0, moves: '' };
    while (frontier.length) {
        depth++; const next = [];
        for (const node of frontier) {
            const bset = new Set(node.boxes), r = region(node.boxes, node.p, bset);
            for (let bi = 0; bi < node.boxes.length; bi++) {
                const b = node.boxes[bi], bx = b % W, by = (b / W) | 0;
                for (const [dx, dy, ch] of DIRS) {
                    const from = (by - dy) * W + bx - dx, to = (by + dy) * W + bx + dx;
                    if (wall[from] || !r.mark[from] || wall[to] || bset.has(to) || !alive[to]) continue;
                    const nb = node.boxes.slice(); nb[bi] = to; nb.sort((a, c) => a - c);
                    const rr = region(nb, b, new Set(nb)), k = key(nb, rr.rep);
                    if (seen.has(k)) continue;
                    const child = { boxes: nb, p: b, rep: rr.rep, parent: node, push: { from: node.p, box: b, dir: ch } };
                    seen.set(k, 1); visited++;
                    if (isWin(nb)) return { pushes: depth, moves: buildMoves(child, W, H, wall, player0, start) };
                    next.push(child);
                    if (visited > cap) return null;
                }
            }
        }
        frontier = next;
    }
    return null;
}
function walkPath(W, H, wall, blocked, from, to) {              // shortest walking path as 'udlr' letters
    if (from === to) return '';
    const prev = new Map([[from, null]]), q = [from];
    for (let i = 0; i < q.length; i++) { const c = q[i], x = c % W, y = (c / W) | 0; for (const [dx, dy, ch] of DIRS) { const n = (y + dy) * W + x + dx; if (wall[n] || blocked.has(n) || prev.has(n)) continue; prev.set(n, [c, ch]); if (n === to) { let s = ''; let cur = n; while (prev.get(cur)) { const [pc, pch] = prev.get(cur); s = pch + s; cur = pc; } return s; } q.push(n); } }
    return null;
}
function buildMoves(last, W, H, wall, player0, start) {
    const chain = []; for (let n = last; n && n.push; n = n.parent) chain.unshift(n);
    let boxes = start.slice(), p = player0, out = '';
    for (const node of chain) {
        const { box, dir } = node.push, d = DIRS.find((x) => x[2] === dir), step = d[1] * W + d[0];
        const stand = box - step, post = box + step;                                    // `box` is where the crate stood BEFORE this push
        const walk = walkPath(W, H, wall, new Set(boxes), p, stand);
        if (walk === null) throw new Error('solution walk not found');
        out += walk + dir.toUpperCase();
        boxes = boxes.map((x) => (x === box ? post : x)); p = box;
    }
    return out;
}

// ---- generator ---------------------------------------------------------------------------------------------------
function generate(W, H, k) {
    const wall = makeRoom(W, H); if (!connected(W, H, wall)) return null;
    const free = []; wall.forEach((w, i) => { if (!w) free.push(i); });
    if (free.length < k * 3 + 6 || free.length > 12 + 7 * k) return null;                  // small rooms only: tight puzzles are the interesting ones
    const pick = () => free[Math.floor(rnd() * free.length)], goals = [];
    while (goals.length < k) { const g = pick(); if (!goals.includes(g)) goals.push(g); }
    let boxes = goals.slice(), p;
    do { p = pick(); } while (boxes.includes(p));
    const steps = 120 + Math.floor(rnd() * 90 * k * 2);
    for (let s = 0; s < steps; s++) {
        const x = p % W, y = (p / W) | 0, opts = [];
        for (const d of DIRS) {
            const n = (y + d[1]) * W + x + d[0]; if (wall[n] || boxes.includes(n)) continue;
            const behind = (y - d[1]) * W + x - d[0];
            if (boxes.includes(behind)) opts.push({ d, pull: true, n, behind });
            opts.push({ d, pull: false, n });
        }
        if (!opts.length) break;
        const pulls = opts.filter((o) => o.pull), o = pulls.length && rnd() < 0.55 ? pulls[Math.floor(rnd() * pulls.length)] : opts[Math.floor(rnd() * opts.length)];
        if (o.pull) { boxes = boxes.map((b) => (b === o.behind ? p : b)); }
        p = o.n;
    }
    if (boxes.every((b) => goals.includes(b))) return null;
    if (boxes.some((b) => goals.includes(b) && rnd() < 0.5)) { /* allow some boxes that already stand on goals */ }
    return { W, H, wall, goals, boxes, player: p };
}
function toRows(L) {
    const rows = [];
    for (let y = 0; y < L.H; y++) {
        let r = ''; for (let x = 0; x < L.W; x++) {
            const i = y * L.W + x, w = L.wall[i], g = L.goals.includes(i), b = L.boxes.includes(i), pl = L.player === i;
            r += w ? '#' : b ? (g ? '*' : '$') : pl ? (g ? '+' : '@') : g ? '.' : ' ';
        } rows.push(r);
    }
    return rows;
}
function trim(rows) {                                                                    // drop unreachable outside area rows/cols made only of walls/spaces
    let minY = rows.findIndex((r) => /[^ #]/.test(r)), maxY = rows.length - 1 - [...rows].reverse().findIndex((r) => /[^ #]/.test(r));
    return rows.slice(Math.max(0, minY - 1), Math.min(rows.length, maxY + 2));
}

function verify(rows, moves, pushes) {                                                  // replays the solution on the printed level, independent of the solver
    const H = rows.length, W = Math.max(...rows.map((r) => r.length)), at = (x, y) => (rows[y] && rows[y][x]) || ' ';
    const boxes = new Set(), goals = new Set(); let player = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const ch = at(x, y), c = y * W + x; if (ch === '$' || ch === '*') boxes.add(c); if ('.*+'.includes(ch)) goals.add(c); if (ch === '@' || ch === '+') player = c; }
    const D = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }; let pc = 0;
    for (const m of moves) {
        const d = D[m.toLowerCase()]; if (!d) return false; const x = (player % W) + d[0], y = Math.floor(player / W) + d[1]; if (at(x, y) === '#') return false;
        const n = y * W + x;
        if (boxes.has(n)) { const n2 = (y + d[1]) * W + x + d[0]; if (at(x + d[0], y + d[1]) === '#' || boxes.has(n2)) return false; boxes.delete(n); boxes.add(n2); pc++; }
        player = n;
    }
    return pc === pushes && [...boxes].every((b) => goals.has(b)) && boxes.size === goals.size;
}
const pool = {};                                                                        // by box count
const t0 = Date.now(), seen = new Set();
for (let attempt = 0; attempt < 4000000 && Date.now() - t0 < (+process.env.SECS || 330) * 1000; attempt++) {
    const kk = rnd(), k = kk < 0.1 ? 1 : kk < 0.3 ? 2 : kk < 0.55 ? 3 : kk < 0.8 ? 4 : 5, W = 7 + Math.floor(rnd() * 4), H = 6 + Math.floor(rnd() * 3);
    const L = generate(W, H, k); if (!L) continue;
    const sol = solve(W, H, L.wall, L.goals, L.boxes, L.player, 250000);
    if (!sol || sol.pushes < [0, 6, 10, 14, 18, 22][k] || !sol.moves) continue;
    const rows = toRows(L), id = rows.join('/'); if (seen.has(id)) continue;
    if (!verify(rows, sol.moves, sol.pushes)) { console.log('solution did not verify, skipped'); continue; }
    seen.add(id);
    (pool[k] = pool[k] || []).push({ rows, boxes: k, pushes: sol.pushes, moves: sol.moves, W, H });
}
console.log('pool sizes:', Object.entries(pool).map(([k, v]) => k + ':' + v.length).join(' '), 'in', Math.round((Date.now() - t0) / 1000), 's');

if (process.env.POOL) { fs.writeFileSync(process.env.POOL, JSON.stringify(pool)); console.log('pool written', process.env.POOL); process.exit(0); }
const PLAN = { 1: 8, 2: 14, 3: 16, 4: 14, 5: 8 }, levels = [];
for (const k of [1, 2, 3, 4, 5]) {
    const list = (pool[k] || []).sort((a, b) => a.pushes - b.pushes), want = PLAN[k];
    if (list.length <= want) { levels.push(...list); continue; }
    for (let i = 0; i < want; i++) levels.push(list[Math.floor(i * (list.length - 1) / (want - 1))]);
}
levels.sort((a, b) => a.boxes - b.boxes || a.pushes - b.pushes);
const out = levels.map((l) => ({ map: l.rows, pushes: l.pushes, sol: l.moves }));
const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../games/sokoban/levels.js');
fs.writeFileSync(file, '// Generated by tools/make_sokoban.mjs: own levels, solvable by construction and graded by a solver (pushes = shortest solution).\nwindow.SOKOBAN_LEVELS = ' + JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{') + ';\n');
console.log('levels:', out.length, 'pushes:', out.map((l) => l.pushes).join(','));
