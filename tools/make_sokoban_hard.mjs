// Hard Sokoban levels: for a random tight room the solved position is explored BACKWARDS (BFS over "pulls"); the states farthest away are the
// hardest set-ups, and their distance is exactly the minimum number of pushes. The solution is read back from the search tree and every level is
// replayed independently before it is accepted.   POOL=file SECS=240 node make_sokoban_hard.mjs <seed>
import fs from 'node:fs';
let seed = +(process.argv[2] || 1);
const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const DIRS = [[0, -1, 'u'], [-1, 0, 'l'], [0, 1, 'd'], [1, 0, 'r']];

function makeRoom(W, H) {
    const wall = new Array(W * H).fill(false);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x === 0 || y === 0 || x === W - 1 || y === H - 1) wall[y * W + x] = true;
    const blocks = 4 + Math.floor(rnd() * (W * H / 4));
    for (let i = 0; i < blocks; i++) {
        const bw = 1 + Math.floor(rnd() * 3), bh = 1 + Math.floor(rnd() * 2), bx = 1 + Math.floor(rnd() * (W - 2)), by = 1 + Math.floor(rnd() * (H - 2));
        for (let y = by; y < by + bh && y < H - 1; y++) for (let x = bx; x < bx + bw && x < W - 1; x++) wall[y * W + x] = true;
    }
    return wall;
}
function components(W, H, wall, blocked) {                                       // regions of free cells, as arrays
    const seen = new Set(), out = [];
    for (let i = 0; i < W * H; i++) {
        if (wall[i] || blocked.has(i) || seen.has(i)) continue;
        const comp = [], q = [i]; seen.add(i);
        while (q.length) { const c = q.pop(); comp.push(c); const x = c % W, y = (c / W) | 0; for (const [dx, dy] of DIRS) { const n = (y + dy) * W + x + dx; if (!wall[n] && !blocked.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } } }
        out.push(comp);
    }
    return out;
}
function region(W, wall, boxSet, p) {
    const mark = new Set([p]), q = [p]; let rep = p;
    while (q.length) { const c = q.pop(); if (c < rep) rep = c; const x = c % W, y = (c / W) | 0; for (const [dx, dy] of DIRS) { const n = (y + dy) * W + x + dx; if (!wall[n] && !boxSet.has(n) && !mark.has(n)) { mark.add(n); q.push(n); } } }
    return { mark, rep };
}
function farthest(W, H, wall, goals, cap) {
    const start = goals.slice().sort((a, b) => a - b), gset = new Set(start), seen = new Map(), roots = [];
    const comps = components(W, H, wall, gset);
    for (const comp of comps) { const r = region(W, wall, gset, comp[0]); const key = start.join(',') + '|' + r.rep; if (!seen.has(key)) { seen.set(key, 1); roots.push({ boxes: start, p: comp[0], depth: 0, parent: null, fwd: null }); } }
    let frontier = roots, visited = roots.length, last = roots, depth = 0;
    while (frontier.length && visited < cap) {
        depth++; const next = [];
        for (const node of frontier) {
            const bset = new Set(node.boxes), reg = region(W, wall, bset, node.p);
            for (let bi = 0; bi < node.boxes.length; bi++) {
                const c = node.boxes[bi], cx = c % W, cy = (c / W) | 0;
                for (const [dx, dy, ch] of DIRS) {
                    const b = (cy - dy) * W + cx - dx, s = (cy - 2 * dy) * W + cx - 2 * dx;               // the box is pulled from c to b, the player ends on s
                    if (wall[b] || bset.has(b) || !reg.mark.has(b) || wall[s] || bset.has(s)) continue;
                    const nb = node.boxes.slice(); nb[bi] = b; nb.sort((x, y) => x - y);
                    const nset = new Set(nb), r2 = region(W, wall, nset, s), key = nb.join(',') + '|' + r2.rep;
                    if (seen.has(key)) continue; seen.set(key, 1); visited++;
                    next.push({ boxes: nb, p: s, depth, parent: node, fwd: { box: b, dir: ch } });     // forward: push the crate on b in direction ch (it lands on c)
                }
            }
        }
        if (!next.length) break; last = next; frontier = next;
    }
    return { nodes: last, depth: last[0] ? last[0].depth : 0, visited };
}
function walkPath(W, wall, blocked, from, to) {
    if (from === to) return '';
    const prev = new Map([[from, null]]), q = [from];
    for (let i = 0; i < q.length; i++) { const c = q[i], x = c % W, y = (c / W) | 0; for (const [dx, dy, ch] of DIRS) { const n = (y + dy) * W + x + dx; if (wall[n] || blocked.has(n) || prev.has(n)) continue; prev.set(n, [c, ch]); if (n === to) { let s = '', cur = n; while (prev.get(cur)) { const [pc, pch] = prev.get(cur); s = pch + s; cur = pc; } return s; } q.push(n); } }
    return null;
}
function movesFrom(node, W, wall) {                                                // forward solution: follow the parent chain from the far state to the solved one
    let boxes = node.boxes.slice(), p = node.p, out = '';
    for (let n = node; n.parent; n = n.parent) {
        const { box, dir } = n.fwd, d = DIRS.find((x) => x[2] === dir), step = d[1] * W + d[0], stand = box - step, post = box + step;
        const walk = walkPath(W, wall, new Set(boxes), p, stand); if (walk === null) return null;
        out += walk + dir.toUpperCase(); boxes = boxes.map((x) => (x === box ? post : x)); p = box;
    }
    return out;
}
function toRows(W, H, wall, goals, boxes, player) {
    const rows = [];
    for (let y = 0; y < H; y++) { let r = ''; for (let x = 0; x < W; x++) { const i = y * W + x, w = wall[i], g = goals.includes(i), b = boxes.includes(i), pl = player === i; r += w ? '#' : b ? (g ? '*' : '$') : pl ? (g ? '+' : '@') : g ? '.' : ' '; } rows.push(r); }
    return rows;
}
function verify(rows, moves, pushes) {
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

const pool = {}, seen = new Set(), t0 = Date.now();
let evals = 0;
function evalRoom(W, H, wall, goals, k) {
    const free = []; wall.forEach((w, i) => { if (!w) free.push(i); });
    if (free.length < 2 * k + 4 || free.length > 18 + 6 * k || components(W, H, wall, new Set()).length !== 1 || new Set(goals).size !== k || goals.some((g) => wall[g])) return null;
    evals++; const res = farthest(W, H, wall, goals, 250000); return res;
}
const SECS = +process.env.SECS || 240;
while (Date.now() - t0 < SECS * 1000) {
    const k = 3 + Math.floor(rnd() * 4), W = 7 + Math.floor(rnd() * 4), H = 6 + Math.floor(rnd() * 4);
    let wall = makeRoom(W, H), goals = [], cur = null, tries = 0;
    while (!cur && tries++ < 60) {
        wall = makeRoom(W, H); const free = []; wall.forEach((w, i) => { if (!w) free.push(i); });
        if (free.length < 2 * k + 4) continue; goals = []; while (goals.length < k) { const g = free[Math.floor(rnd() * free.length)]; if (!goals.includes(g)) goals.push(g); }
        cur = evalRoom(W, H, wall, goals, k);
    }
    if (!cur) continue;
    let best = { res: cur, wall: wall.slice(), goals: goals.slice() };
    const steps = 260;
    for (let it = 0; it < steps && Date.now() - t0 < SECS * 1000; it++) {                  // hill climbing on the room itself
        const w2 = wall.slice(), g2 = goals.slice(), r = rnd();
        if (r < 0.55) { const x = 1 + Math.floor(rnd() * (W - 2)), y = 1 + Math.floor(rnd() * (H - 2)), c = y * W + x; if (g2.includes(c)) continue; w2[c] = !w2[c]; }
        else if (r < 0.85) { const gi = Math.floor(rnd() * k), free = []; w2.forEach((w, i) => { if (!w && !g2.includes(i)) free.push(i); }); g2[gi] = free[Math.floor(rnd() * free.length)]; }
        else { const x = 1 + Math.floor(rnd() * (W - 3)), y = 1 + Math.floor(rnd() * (H - 2)), c = y * W + x; if (g2.includes(c) || g2.includes(c + 1)) continue; w2[c] = !w2[c]; w2[c + 1] = !w2[c + 1]; }
        const res = evalRoom(W, H, w2, g2, k); if (!res) continue;
        if (res.depth >= cur.depth) { cur = res; wall = w2; goals = g2; if (res.depth > best.res.depth) best = { res, wall: w2.slice(), goals: g2.slice() }; }
    }
    const res = best.res; if (res.depth < 24 + 3 * k) continue;
    const node = res.nodes[Math.floor(rnd() * res.nodes.length)], moves = movesFrom(node, W, best.wall); if (!moves) continue;
    const rows = toRows(W, H, best.wall, best.goals, node.boxes, node.p), id = rows.join('/'); if (seen.has(id)) continue;
    if (!verify(rows, moves, res.depth)) { console.log('did not verify'); continue; }
    seen.add(id); (pool[k] = pool[k] || []).push({ rows, boxes: k, pushes: res.depth, moves, W, H });
    console.log('level', k, 'boxes', res.depth, 'pushes', Math.round((Date.now() - t0) / 1000) + 's');
}
console.log('evals', evals, 'pool:', Object.entries(pool).map(([k, v]) => k + ':' + v.length + ' (max ' + Math.max(...v.map((x) => x.pushes)) + ')').join(' '));
if (process.env.POOL) fs.writeFileSync(process.env.POOL, JSON.stringify(pool));
