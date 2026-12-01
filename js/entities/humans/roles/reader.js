// Lector de periódico en un banco. Si le llevas un periódico, te da las gracias (y migas).
import * as THREE from 'three';
import { PHRASES } from '../../../config.js';
import { LAYOUT } from '../../../world/layout.js';
import { rand } from '../../../core/utils.js';

export const reader = {
  home: 'vanish',
  leavesInRain: true,

  spawn(mgr) {
    const game = mgr.game;
    const b = game.world.anchors.benches[LAYOUT.feederBenches[1]];
    mgr.add('reader', { seat: { x: b.seat.x, z: b.seat.z, ry: b.ry, fwd: b.fwd } });
    game.events.on('drop', ({ item, by }) => {
      if (by !== 'player' || item.type !== 'newspaper') return;
      const r = mgr.list.find((h) => h.seat?.fwd && (h.role === 'reader' || h.role === 'feeder') && !h.away && h.pos.distanceTo(item.pos) < 1.8);
      if (!r) return;
      game.items.remove(item);
      r.say(PHRASES.thanks, 2.6);
      r.model.anim.throw = 1;
      game.addScore(25, 'reparto');
      game.events.emit('deliver', { human: r });
      // propina: unas migas
      for (let i = 0; i < 5; i++) {
        game.items.spawn('crumb', { x: r.pos.x, y: 1, z: r.pos.z }, false,
          new THREE.Vector3(r.seat.fwd[0] * rand(0.5, 1.5) + rand(-0.5, 0.5), 2, r.seat.fwd[1] * rand(0.5, 1.5) + rand(-0.5, 0.5)));
      }
    });
  },

  update(h, dt) { h.stand(dt); },
};
