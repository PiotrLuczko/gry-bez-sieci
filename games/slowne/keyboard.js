// On-screen keyboard with the Polish letters, shared by Wisielec and Pięć liter.
// WordKeys.build(container, { enter: bool, onKey(ch), onEnter(), onBack() }); WordKeys.mark(ch, cls) / WordKeys.reset().
(function () {
    'use strict';
    var ROWS = ['ęóąśłżźćń', 'wertyuiop', 'asdfghjkl', 'zcbnm'];
    var keys = {}, opts = null;
    function build(container, o) {
        opts = o; keys = {}; container.innerHTML = ''; container.className = 'wk';
        ROWS.forEach(function (row, ri) {
            var div = document.createElement('div'); div.className = 'wkrow';
            if (ri === 3 && o.enter) div.appendChild(mk('Usuń', 'wide', function () { o.onBack(); }));
            row.split('').forEach(function (ch) { var b = mk(ch, '', function () { o.onKey(ch); }); keys[ch] = b; div.appendChild(b); });
            if (ri === 3 && o.enter) div.appendChild(mk('Zatwierdź', 'wide ok', function () { o.onEnter(); }));
            container.appendChild(div);
        });
    }
    function mk(label, cls, fn) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.className = 'wkey ' + cls;
        b.addEventListener('pointerdown', function (e) { e.preventDefault(); if (!b.disabled) fn(); });
        return b;
    }
    var RANK = { '': 0, absent: 1, present: 2, correct: 3, used: 1 };
    function mark(ch, cls) {
        var b = keys[ch]; if (!b) return;
        var cur = (/absent|present|correct|used/.exec(b.className) || [''])[0];
        if (RANK[cls] < RANK[cur]) return;
        b.className = b.className.replace(/ ?(absent|present|correct|used)/, '') + ' ' + cls;
    }
    function reset() { Object.keys(keys).forEach(function (k) { keys[k].className = 'wkey'; keys[k].disabled = false; }); }
    function disable(ch) { if (keys[ch]) keys[ch].disabled = true; }
    document.addEventListener('keydown', function (e) {
        if (!opts || e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.key === 'Enter' && opts.enter) opts.onEnter();
        else if (e.key === 'Backspace' && opts.enter) opts.onBack();
        else if (e.key.length === 1 && keys[e.key.toLowerCase()]) opts.onKey(e.key.toLowerCase());
    });
    window.WordKeys = { build: build, mark: mark, reset: reset, disable: disable };
})();
