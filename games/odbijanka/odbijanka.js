// Odbijanka (bricks and a ball): drag a finger left/right anywhere to move the paddle, tap to launch the ball. 3 lives, levels get faster.
(function () {
    'use strict';
    var params = new URLSearchParams(window.location.search);
    function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    var rng = params.get('seed') ? mulberry32(+params.get('seed')) : Math.random;

    var GW = 800, GH = 500;                                  // logical game size
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d'), tableEl = document.getElementById('table'), ov = document.getElementById('ov');
    var ROW_COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#ec407a', '#26c6da', '#9ccc65'];
    var paddle, ball, bricks, lives, score, level, best = loadBest(), state = 'ready', paused = false, view = null, last = 0, dragStart = null;

    function loadBest() { try { return +localStorage.getItem('odbijanka_best') || 0; } catch (e) { return 0; } }
    function saveBest() { try { localStorage.setItem('odbijanka_best', String(best)); } catch (e) { /* ignore */ } }

    function buildLevel(l) {
        var rows = Math.min(4 + l, 9), cols = 10, w = 70, h = 24, gap = 6, x0 = (GW - (cols * w + (cols - 1) * gap)) / 2, list = [];
        for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
            if (l >= 3 && (r + c) % 7 === 0 && r < 2) { continue; }                  // a few gaps in later levels
            list.push({ x: x0 + c * (w + gap), y: 56 + r * (h + gap), w: w, h: h, color: ROW_COLORS[r % ROW_COLORS.length], hp: l >= 2 && r === 0 ? 2 : 1 });
        }
        return list;
    }

    function speed() { return 360 + (level - 1) * 30; }

    function resetBall() {
        ball = { x: paddle.x, y: paddle.y - 10, vx: 0, vy: 0, r: 8, stuck: true };
        state = 'ready';
    }

    function newGame() {
        paddle = { x: GW / 2, y: GH - 34, w: 120, h: 14 };
        lives = 3; score = 0; level = 1; bricks = buildLevel(1); paused = false;
        ov.classList.remove('show');
        resetBall(); updateTitle(); layout();
    }

    function nextLevel() {
        level++; bricks = buildLevel(level); paddle.w = Math.max(80, 120 - (level - 1) * 6);
        resetBall(); updateTitle();
    }

    function launch() {
        if (state !== 'ready') return;
        var a = -Math.PI / 2 + (rng() - 0.5) * 0.7, s = speed();
        ball.vx = Math.cos(a) * s; ball.vy = Math.sin(a) * s; ball.stuck = false; state = 'play';
    }

    function updateTitle() { var t = document.querySelector('#kbar .ktitle'); if (t) t.textContent = 'Poziom ' + level + ' · życia: ' + lives + ' · wynik: ' + score; }

    function endGame() {
        state = 'over';
        if (score > best) { best = score; saveBest(); }
        ov.innerHTML = '<div>Koniec gry<br>Wynik: ' + score + ' (rekord: ' + best + ')<br><span style="font-size:24px;font-weight:normal">Dotknij, aby zagrać ponownie</span></div>';
        ov.classList.add('show');
    }

    // ---- physics ---------------------------------------------------------------------------------------------------
    function step(dt) {
        if (state === 'ready') { ball.x = paddle.x; ball.y = paddle.y - 10; return; }
        if (state !== 'play') return;
        ball.x += ball.vx * dt; ball.y += ball.vy * dt;
        if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
        if (ball.x > GW - ball.r) { ball.x = GW - ball.r; ball.vx = -Math.abs(ball.vx); }
        if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); }

        // paddle
        if (ball.vy > 0 && ball.y + ball.r >= paddle.y && ball.y - ball.r <= paddle.y + paddle.h &&
            ball.x >= paddle.x - paddle.w / 2 - ball.r && ball.x <= paddle.x + paddle.w / 2 + ball.r) {
            var hitPos = Math.max(-1, Math.min(1, (ball.x - paddle.x) / (paddle.w / 2)));
            var ang = -Math.PI / 2 + hitPos * 1.05, s = speed() + Math.min(120, score / 40);
            ball.vx = Math.cos(ang) * s; ball.vy = Math.sin(ang) * s; ball.y = paddle.y - ball.r;
        }

        // bricks
        for (var i = 0; i < bricks.length; i++) {
            var b = bricks[i];
            var cx = Math.max(b.x, Math.min(ball.x, b.x + b.w)), cy = Math.max(b.y, Math.min(ball.y, b.y + b.h));
            var dx = ball.x - cx, dy = ball.y - cy;
            if (dx * dx + dy * dy > ball.r * ball.r) continue;
            // bounce on the axis with the smaller penetration
            var ox = ball.r - Math.abs(dx), oy = ball.r - Math.abs(dy);
            if (dx === 0 && dy === 0) { ball.vy = -ball.vy; }
            else if (Math.abs(dx) > Math.abs(dy) || (Math.abs(dx) === Math.abs(dy) && ox < oy)) { ball.vx = (dx > 0 ? 1 : -1) * Math.abs(ball.vx); ball.x += (dx > 0 ? ox : -ox); }
            else { ball.vy = (dy > 0 ? 1 : -1) * Math.abs(ball.vy); ball.y += (dy > 0 ? oy : -oy); }
            b.hp--; score += 10;
            if (b.hp <= 0) bricks.splice(i, 1);
            updateTitle();
            break;
        }
        if (!bricks.length) { nextLevel(); return; }

        if (ball.y - ball.r > GH) {
            lives--; updateTitle();
            if (lives <= 0) endGame(); else resetBall();
        }
    }

    // ---- drawing ---------------------------------------------------------------------------------------------------
    function layout() {
        var dpr = window.devicePixelRatio || 1, W = tableEl.clientWidth, H = tableEl.clientHeight;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        var s = Math.min(W / GW, H / GH);
        view = { dpr: dpr, W: W, H: H, s: s, ox: (W - GW * s) / 2, oy: (H - GH * s) / 2 };
    }

    function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

    function draw() {
        if (!view) return;
        var c = ctx; c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
        c.fillStyle = '#10141a'; c.fillRect(0, 0, view.W, view.H);
        c.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, view.dpr * view.ox, view.dpr * view.oy);
        c.fillStyle = '#1a212b'; c.fillRect(0, 0, GW, GH);
        c.strokeStyle = '#3a4656'; c.lineWidth = 3; c.strokeRect(0, 0, GW, GH);
        bricks.forEach(function (b) {
            c.fillStyle = b.hp > 1 ? '#cfd8dc' : b.color; rr(c, b.x, b.y, b.w, b.h, 4); c.fill();
            c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(b.x + 3, b.y + 2, b.w - 6, 4);
        });
        c.fillStyle = '#eceff1'; rr(c, paddle.x - paddle.w / 2, paddle.y, paddle.w, paddle.h, 7); c.fill();
        var g = c.createRadialGradient(ball.x - 2, ball.y - 2, 1, ball.x, ball.y, ball.r);
        g.addColorStop(0, '#fff'); g.addColorStop(1, '#ffca28'); c.fillStyle = g; c.beginPath(); c.arc(ball.x, ball.y, ball.r, 0, 6.2832); c.fill();
        if (state === 'ready') { c.fillStyle = 'rgba(255,255,255,.85)'; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.fillText('Dotknij, aby wystrzelić piłkę · przeciągaj, aby ruszać paletką', GW / 2, GH - 90); }
        if (paused) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, 0, GW, GH); c.fillStyle = '#fff'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillText('Pauza', GW / 2, GH / 2); }
    }

    function frame(t) {
        var dt = Math.min(0.03, (t - last) / 1000 || 0); last = t;
        if (!paused && state !== 'over') { step(dt / 2); step(dt / 2); }
        draw();
        requestAnimationFrame(frame);
    }

    // ---- input: relative dragging moves the paddle, a tap launches ------------------------------------------------
    var moved = 0;
    canvas.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (state === 'over') return;
        dragStart = { x: e.clientX, px: paddle.x, id: e.pointerId }; moved = 0;
        if (paused) paused = false;
    });
    canvas.addEventListener('pointermove', function (e) {
        if (!dragStart || e.pointerId !== dragStart.id || !view) return;
        var dx = (e.clientX - dragStart.x) / view.s; moved = Math.max(moved, Math.abs(e.clientX - dragStart.x));
        paddle.x = Math.max(paddle.w / 2, Math.min(GW - paddle.w / 2, dragStart.px + dx * 1.15));
    });
    function up(e) { if (dragStart && e.pointerId === dragStart.id) { if (moved < 10) launch(); dragStart = null; } }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    window.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') paddle.x = Math.max(paddle.w / 2, paddle.x - 30); else if (e.key === 'ArrowRight') paddle.x = Math.min(GW - paddle.w / 2, paddle.x + 30);
        else if (e.key === ' ') launch(); else return; e.preventDefault();
    });
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); newGame(); });

    KioskBar.addButton('Pauza', function () { if (state === 'play') paused = !paused; });
    KioskBar.addButton('Nowa gra', newGame);
    window.addEventListener('resize', layout);
    window.addEventListener('load', updateTitle);
    window.ODBIJANKA = { state: function () { return { state: state, lives: lives, score: score, level: level, bricks: bricks.length, ball: ball, paddle: paddle }; }, step: step, launch: launch, setPaddle: function (x) { paddle.x = x; } };
    newGame(); requestAnimationFrame(frame);
})();
