// Wisielec: guess the Polish word letter by letter; ten wrong letters complete the gallows.
(function () {
    'use strict';
    var DATA = window.HANG_WORDS, cats = Object.keys(DATA);
    var canvas = document.getElementById('c'), c = canvas.getContext('2d'), wordEl = document.getElementById('word'), catEl = document.getElementById('cat'), ov = document.getElementById('ov'), scoreEl = document.getElementById('score');
    var word, cat, guessed, wrong, over, wins = 0, losses = 0, last = '';
    var m = /[?&]word=([^&]+)/.exec(location.search), forced = m ? decodeURIComponent(m[1]) : null;
    var MAX = 10;

    function pick() {
        var all = [];
        cats.forEach(function (k) { DATA[k].forEach(function (w) { all.push([k, w]); }); });
        var p; do { p = all[Math.floor(Math.random() * all.length)]; } while (p[1] === last && all.length > 1);
        return p;
    }
    function newGame() {
        var p = pick(); cat = p[0]; word = forced || p[1]; if (forced) cat = '?'; last = word; guessed = {}; wrong = 0; over = false; ov.classList.remove('show');
        WordKeys.build(document.getElementById('kb'), { enter: false, onKey: guess });
        render();
    }
    function guess(ch) {
        if (over || guessed[ch]) return;
        guessed[ch] = true; WordKeys.disable(ch);
        if (word.indexOf(ch) >= 0) WordKeys.mark(ch, 'correct'); else { wrong++; WordKeys.mark(ch, 'used'); }
        var solved = word.split('').every(function (x) { return guessed[x]; });
        if (solved) finish(true); else if (wrong >= MAX) finish(false);
        render();
    }
    function finish(won) {
        over = true; if (won) wins++; else losses++;
        setTimeout(function () {
            if (!over) return;
            ov.innerHTML = '<div>' + (won ? 'Brawo! Odgadłeś: ' : 'Przegrana. Szukane słowo: ') + word.toUpperCase() + '<br><span style="font-size:24px;font-weight:normal">Dotknij, aby zagrać dalej</span></div>';
            ov.classList.add('show'); render();
        }, 800);
    }

    function render() {
        catEl.textContent = 'Kategoria: ' + cat + ' · ' + word.length + ' liter';
        wordEl.innerHTML = '';
        var w = Math.min(42, Math.floor(570 / word.length) - 6);
        word.split('').forEach(function (ch) {
            var s = document.createElement('div'); s.className = 'slot' + (over && !guessed[ch] ? ' miss' : ''); s.style.width = w + 'px';
            s.textContent = guessed[ch] || over ? ch : ''; wordEl.appendChild(s);
        });
        scoreEl.textContent = 'Wygrane: ' + wins + ' · przegrane: ' + losses + ' · błędy: ' + wrong + '/' + MAX;
        draw();
    }

    function line(x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
    function draw() {
        c.clearRect(0, 0, 300, 360); c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = '#c9a66b';
        var parts = [
            function () { line(30, 330, 200, 330); },                                  // ground
            function () { line(70, 330, 70, 40); },                                    // pole
            function () { line(70, 40, 190, 40); },                                    // beam
            function () { line(70, 100, 130, 40); },                                   // brace
            function () { c.strokeStyle = '#ddd'; c.lineWidth = 4; line(190, 40, 190, 82); },                   // rope
            function () { c.strokeStyle = '#f2f2f2'; c.lineWidth = 5; c.beginPath(); c.arc(190, 106, 24, 0, 6.2832); c.stroke(); },  // head
            function () { line(190, 130, 190, 220); },                                 // body
            function () { line(190, 150, 155, 190); },                                 // left arm
            function () { line(190, 150, 225, 190); },                                 // right arm
            function () { line(190, 220, 160, 280); },                                 // left leg
            function () { line(190, 220, 220, 280); }                                  // right leg
        ];
        for (var i = 0; i < wrong + 1 && i < parts.length; i++) {
            c.save(); parts[i](); c.restore(); c.strokeStyle = '#c9a66b'; c.lineWidth = 6;
        }
        if (over && wrong >= MAX) { c.strokeStyle = '#e57373'; c.lineWidth = 3; line(178, 98, 186, 106); line(186, 98, 178, 106); line(194, 98, 202, 106); line(202, 98, 194, 106); }
    }
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); forced = null; newGame(); });
    KioskBar.addButton('Nowe słowo', function () { forced = null; newGame(); });
    window.WISIELEC = { state: function () { return { word: word, wrong: wrong, over: over, wins: wins, losses: losses, guessed: guessed }; }, guess: guess };
    newGame();
})();
