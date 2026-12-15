// Memory: find the matching pairs. Sizes 4x3, 4x4 and 6x4 (button in the top bar cycles them).
(function () {
    'use strict';
    var SYMBOLS = ['🐶', '🐱', '🐭', '🐰', '🐸', '🐵',
                   '🐷', '🐼', '🐯', '🐨', '🐮', '🐔'];
    var SIZES = [[4, 3], [4, 4], [6, 4]];     // columns x rows
    var sizeIdx = 1;
    var gridEl = document.getElementById('grid'), movesEl = document.getElementById('moves'), ov = document.getElementById('ov');
    var first = null, lock = false, moves = 0, pairsLeft = 0;

    function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

    function newGame() {
        var cols = SIZES[sizeIdx][0], rows = SIZES[sizeIdx][1], pairs = cols * rows / 2;
        var deck = [];
        shuffle(SYMBOLS.slice()).slice(0, pairs).forEach(function (s) { deck.push(s, s); });
        shuffle(deck);
        first = null; lock = false; moves = 0; pairsLeft = pairs; movesEl.textContent = '0';
        ov.classList.remove('show');
        // Card size so that the whole grid fits under the top bar
        var availH = window.innerHeight - 64 - 60, availW = window.innerWidth - 40;
        var s = Math.floor(Math.min((availH - 14 * (rows - 1)) / rows, (availW - 14 * (cols - 1)) / cols, 190));
        gridEl.style.gridTemplateColumns = 'repeat(' + cols + ',' + s + 'px)';
        gridEl.style.gridAutoRows = s + 'px';
        gridEl.innerHTML = '';
        deck.forEach(function (sym) {
            var c = document.createElement('div');
            c.className = 'card';
            c.setAttribute('data-s', sym);
            c.innerHTML = '<span>' + sym + '</span>';
            c.addEventListener('pointerdown', function (e) { e.preventDefault(); flip(c); });
            gridEl.appendChild(c);
        });
    }

    function flip(c) {
        if (lock || c.classList.contains('up') || c.classList.contains('done')) return;
        c.classList.add('up');
        if (!first) { first = c; return; }
        moves++; movesEl.textContent = moves;
        if (first.getAttribute('data-s') === c.getAttribute('data-s')) {
            first.classList.remove('up'); c.classList.remove('up');
            first.classList.add('done'); c.classList.add('done');
            first = null; pairsLeft--;
            if (!pairsLeft) {
                ov.innerHTML = '<div>Brawo!<br>Ruchy: ' + moves + '<br><span style="font-size:26px;font-weight:normal">Dotknij, aby zagrać ponownie</span></div>';
                ov.classList.add('show');
            }
        } else {
            lock = true;
            var a = first, b = c; first = null;
            setTimeout(function () { a.classList.remove('up'); b.classList.remove('up'); lock = false; }, 900);
        }
    }

    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); newGame(); });
    KioskBar.addButton('Nowa gra', newGame);
    KioskBar.addButton('Rozmiar 4×4', function () {
        sizeIdx = (sizeIdx + 1) % SIZES.length;
        this.textContent = 'Rozmiar ' + SIZES[sizeIdx][0] + '×' + SIZES[sizeIdx][1];
        newGame();
    });
    window.addEventListener('resize', newGame);
    newGame();
})();
