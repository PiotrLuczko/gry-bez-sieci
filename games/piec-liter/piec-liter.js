// Pięć liter: guess the 5-letter word in 6 tries. Any 5 letters are accepted as a guess (there is no dictionary check).
(function () {
    'use strict';
    var WORDS = window.FIVE_LETTER_WORDS, gridEl = document.getElementById('grid'), ov = document.getElementById('ov'), toastEl = document.getElementById('toast');
    var answer, row, col, guesses, over, tiles = [], lastAnswer = '';
    var m = /[?&]word=([^&]+)/.exec(location.search), forced = m ? decodeURIComponent(m[1]) : null;

    function toast(t) { toastEl.textContent = t; toastEl.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.classList.remove('show'); }, 1500); }

    function newGame() {
        do { answer = forced || WORDS[Math.floor(Math.random() * WORDS.length)]; } while (answer === lastAnswer && WORDS.length > 1 && !forced);
        lastAnswer = answer; row = 0; col = 0; guesses = []; over = false; ov.classList.remove('show');
        gridEl.innerHTML = ''; tiles = [];
        for (var r = 0; r < 6; r++) { tiles.push([]); for (var c = 0; c < 5; c++) { var t = document.createElement('div'); t.className = 'tile'; gridEl.appendChild(t); tiles[r].push(t); } }
        WordKeys.build(document.getElementById('kb'), { enter: true, onKey: type, onEnter: submit, onBack: back });
    }
    function type(ch) { if (over || col >= 5) return; tiles[row][col].textContent = ch; tiles[row][col].className = 'tile filled'; col++; }
    function back() { if (over || col === 0) return; col--; tiles[row][col].textContent = ''; tiles[row][col].className = 'tile'; }

    function score(guess) {                                       // two passes: exact letters first, then misplaced ones (handles repeated letters)
        var res = ['absent', 'absent', 'absent', 'absent', 'absent'], left = {}, i;
        for (i = 0; i < 5; i++) { if (guess[i] === answer[i]) res[i] = 'correct'; else left[answer[i]] = (left[answer[i]] || 0) + 1; }
        for (i = 0; i < 5; i++) if (res[i] !== 'correct' && left[guess[i]] > 0) { res[i] = 'present'; left[guess[i]]--; }
        return res;
    }
    function submit() {
        if (over) return;
        if (col < 5) { toast('Za mało liter'); return; }
        var guess = tiles[row].map(function (t) { return t.textContent; }).join(''), res = score(guess);
        res.forEach(function (cls, i) { tiles[row][i].className = 'tile ' + cls; WordKeys.mark(guess[i], cls); });
        guesses.push(guess);
        if (guess === answer) { finish(true); return; }
        row++; col = 0;
        if (row >= 6) finish(false);
    }
    function finish(won) {
        over = true;
        var id = ++finish.id;
        setTimeout(function () {
            if (id !== finish.id) return;
            ov.innerHTML = '<div>' + (won ? 'Brawo! Odgadłeś w ' + guesses.length + ' ' + (guesses.length === 1 ? 'próbie' : 'próbach') : 'Szukane słowo: ' + answer.toUpperCase()) + '<br><span style="font-size:24px;font-weight:normal">Dotknij, aby zagrać jeszcze raz</span></div>';
            ov.classList.add('show');
        }, 700);
    }
    finish.id = 0;
    ov.addEventListener('pointerdown', function (e) { e.preventDefault(); forced = null; newGame(); });
    KioskBar.addButton('Nowe słowo', function () { forced = null; newGame(); });
    window.PIEC_LITER = { answer: function () { return answer; }, state: function () { return { row: row, col: col, over: over, guesses: guesses }; }, score: score, type: type, submit: submit, back: back };
    newGame();
})();
