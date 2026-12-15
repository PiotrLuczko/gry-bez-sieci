// Top bar shared by the games: back to the games menu, the title, optional extra buttons.
// Usage: <script src="../topbar.js" data-title="Snake"></script> in <head>; KioskBar.addButton(label, fn) later.
(function () {
    'use strict';
    var script = document.currentScript;
    var title = (script && script.getAttribute('data-title')) || document.title;
    var pending = [];
    var bar = null;

    function addNow(label, fn) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.addEventListener('click', fn);
        bar.appendChild(b);
        return b;
    }
    function link(text, href) {
        var a = document.createElement('a');
        a.href = href;
        a.textContent = text;
        return a;
    }
    function build() {
        bar = document.createElement('div');
        bar.id = 'kbar';
        if (!(script && script.hasAttribute('data-nogames'))) bar.appendChild(link('‹ Gry', '../index.html'));
        var t = document.createElement('div');
        t.className = 'ktitle';
        t.textContent = title;
        bar.appendChild(t);
        document.body.appendChild(bar);
        pending.forEach(function (p) { p.btn = addNow(p.label, p.fn); if (p.cb) p.cb(p.btn); });
        pending = [];
    }
    window.KioskBar = {
        addButton: function (label, fn, cb) {
            if (bar) { var b = addNow(label, fn); if (cb) cb(b); } else pending.push({ label: label, fn: fn, cb: cb });
        }
    };
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
