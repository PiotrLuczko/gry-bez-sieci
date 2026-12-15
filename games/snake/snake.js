// Snake: 20x20 board, walls kill, speed rises with the score. Steer with the pad or by swiping on the board.
(function () {
    'use strict';
    var N = 20;
    var canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
    var scoreEl = document.getElementById('score'), bestEl = document.getElementById('best'), ov = document.getElementById('ov');
    var size, cell;
    var snake, dir, nextDir, food, score, speed, timer = null, state = 'ready';   // ready | running | dead

    function loadBest() { try { return +localStorage.getItem('snake_best') || 0; } catch (e) { return 0; } }
    function saveBest(v) { try { localStorage.setItem('snake_best', String(v)); } catch (e) { /* ignore */ } }
    var best = loadBest();

    function fit() {
        cell = Math.max(10, Math.floor(Math.min(window.innerHeight - 64 - 24, window.innerWidth - 340) / N));
        size = cell * N;
        canvas.width = canvas.height = size;
        draw();
    }

    function reset() {
        snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
        dir = nextDir = { x: 1, y: 0 };
        score = 0; speed = 150;
        placeFood();
        showScore();
    }
    function placeFood() {
        do { food = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) }; }
        while (snake.some(function (s) { return s.x === food.x && s.y === food.y; }));
    }
    function showScore() { scoreEl.textContent = score; bestEl.textContent = best; }

    function overlay(text) { ov.innerHTML = '<div>' + text + '</div>'; ov.classList.add('show'); }

    function start() {
        if (state === 'running') return;
        reset(); state = 'running';
        ov.classList.remove('show');
        draw();
        schedule();
    }
    function schedule() { clearTimeout(timer); timer = setTimeout(step, speed); }

    function step() {
        dir = nextDir;
        var h = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        var hit = h.x < 0 || h.y < 0 || h.x >= N || h.y >= N ||
            snake.some(function (s, i) { return i < snake.length - 1 && s.x === h.x && s.y === h.y; });
        if (hit) return gameOver();
        snake.unshift(h);
        if (h.x === food.x && h.y === food.y) {
            score++; speed = Math.max(65, speed - 4);
            if (score > best) { best = score; saveBest(best); }
            placeFood(); showScore();
        } else snake.pop();
        draw();
        schedule();
    }
    function gameOver() {
        state = 'dead';
        overlay('Koniec gry<br>Wynik: ' + score + '<br><span style="font-size:26px;font-weight:normal">Dotknij, aby zagrać ponownie</span>');
    }

    function steer(dx, dy) {
        if (state !== 'running') return;
        if (dx === -dir.x && dy === -dir.y) return;          // no U-turn
        nextDir = { x: dx, y: dy };
    }

    function draw() {
        ctx.fillStyle = '#11151a'; ctx.fillRect(0, 0, size, size);
        ctx.strokeStyle = '#1c232c'; ctx.lineWidth = 1;
        for (var i = 1; i < N; i++) {
            ctx.beginPath(); ctx.moveTo(i * cell + .5, 0); ctx.lineTo(i * cell + .5, size); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, i * cell + .5); ctx.lineTo(size, i * cell + .5); ctx.stroke();
        }
        if (!snake) return;
        ctx.fillStyle = '#e5484d';
        ctx.beginPath(); ctx.arc(food.x * cell + cell / 2, food.y * cell + cell / 2, cell * .38, 0, 6.2832); ctx.fill();
        snake.forEach(function (s, i) {
            ctx.fillStyle = i === 0 ? '#9be564' : '#4caf50';
            ctx.fillRect(s.x * cell + 1, s.y * cell + 1, cell - 2, cell - 2);
        });
    }

    // Pad buttons
    var vec = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
    Array.prototype.forEach.call(document.querySelectorAll('.pad button'), function (b) {
        b.addEventListener('pointerdown', function (e) {
            e.preventDefault();
            var v = vec[b.getAttribute('data-d')];
            if (state !== 'running') start();
            steer(v[0], v[1]);
        });
    });
    // Swipes on the board; a tap starts / restarts
    var sx = 0, sy = 0, sid = null;
    canvas.addEventListener('pointerdown', function (e) { sid = e.pointerId; sx = e.clientX; sy = e.clientY; e.preventDefault(); });
    canvas.addEventListener('pointermove', function (e) {
        if (e.pointerId !== sid) return;
        var dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) + Math.abs(dy) < 28) return;
        if (Math.abs(dx) > Math.abs(dy)) steer(dx > 0 ? 1 : -1, 0); else steer(0, dy > 0 ? 1 : -1);
        sx = e.clientX; sy = e.clientY;
    });
    canvas.addEventListener('pointerup', function (e) { if (e.pointerId === sid) sid = null; });
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); start(); });
    window.addEventListener('keydown', function (e) {
        var m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
        if (m) { if (state !== 'running') start(); steer(m[0], m[1]); e.preventDefault(); }
    });
    window.addEventListener('resize', fit);

    reset(); fit();
    overlay('Wąż<br><span style="font-size:26px;font-weight:normal">Dotknij, aby zacząć</span>');
})();
