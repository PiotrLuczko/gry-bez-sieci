// Posterunek: level data. World is 1200 x 450 logical units, the camera shows 800 of it. Slots are the hiding places.
(function (root) {
    'use strict';
    // window: y = top edge of the opening (the sill is at y + h); door: y = top of the doorway (floor at y + h, a barricade covers its lower part);
    // crate: y = top of the crate (the floor is at y + h). Enemies rise from behind the lower edge / the crate.
    var SLOTS = [
        { type: 'window', x: 130, y: 52, w: 110, h: 128 }, { type: 'window', x: 420, y: 52, w: 110, h: 128 },
        { type: 'window', x: 720, y: 52, w: 110, h: 128 }, { type: 'window', x: 1010, y: 52, w: 110, h: 128 },
        { type: 'door', x: 275, y: 180, w: 120, h: 200 }, { type: 'door', x: 570, y: 180, w: 120, h: 200 }, { type: 'door', x: 870, y: 180, w: 120, h: 200 },
        { type: 'crate', x: 130, y: 300, w: 130, h: 80 }, { type: 'crate', x: 420, y: 300, w: 130, h: 80 },
        { type: 'crate', x: 720, y: 300, w: 130, h: 80 }, { type: 'crate', x: 1010, y: 300, w: 130, h: 80 }
    ];
    var STAGES = [
        { name: 'Magazyn', theme: 'warehouse', aim: 1.25, gap: 1.6, counts: [4, 5, 6], civ: [1, 1, 1], shot: 0, bossHp: 8, bossAim: 1.1 },
        { name: 'Ulica', theme: 'street', aim: 1.05, gap: 1.35, counts: [5, 6, 7], civ: [1, 2, 1], shot: 0.25, bossHp: 10, bossAim: 0.95 },
        { name: 'Bank', theme: 'bank', aim: 0.9, gap: 1.15, counts: [6, 7, 8], civ: [2, 2, 2], shot: 0.35, bossHp: 12, bossAim: 0.8 }
    ];
    root.PO_SCENES = { SLOTS: SLOTS, STAGES: STAGES, CAMS: [0, 200, 400], WORLD_W: 1200, VIEW_W: 800, VIEW_H: 450 };
})(window);
