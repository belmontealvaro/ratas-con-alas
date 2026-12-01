// La señora de las migas: sentada en un banco, lanza migas y pipas.
// Si arrullas cerca, te las tira a ti. Se va de noche o si llueve.
import * as THREE from 'three';
import { CONFIG, PHRASES } from '../../../config.js';
import { LAYOUT } from '../../../world/layout.js';
import { rand, chance } from '../../../core/utils.js';

export const feeder = {
  model: { granny: true },
  home: 'vanish',
  leavesInRain: true,

  spawn(mgr) {
    const b = mgr.game.world.anchors.benches[LAYOUT.feederBenches[0]];
    const f = mgr.add('feeder', { seat: { x: b.seat.x, z: b.seat.z, ry: b.ry, fwd: b.fwd } });
    mgr.game.events.on('coo', ({ pos, by }) => {
      if (by !== 'player' || f.away) return;
      if (f.pos.distanceTo(pos) > 4.5 || (f._cooReply || 0) > mgr.game.time) return;
      f._cooReply = mgr.game.time + 6;
      f.timer = 0;
      f.aimAt = pos.clone();
      f.say(['¡Ay, qué mimosa!', 'Toma, toma, guapa', '¿Tienes hambre, eh?'], 2);
    });
  },

  update(h, dt) {
    h.stand(dt);
    if (h.timer > 0) return;
    h.timer = rand(...CONFIG.humans.feederThrowEvery);
    h.model.anim.throw = 1;
    const fwd = h.seat.fwd;
    let dir = new THREE.Vector3(fwd[0], 0, fwd[1]), dist = null;
    if (h.aimAt) {
      dir = new THREE.Vector3(h.aimAt.x - h.pos.x, 0, h.aimAt.z - h.pos.z);
      dist = Math.min(4, dir.length()); dir.normalize(); h.aimAt = null;
    }
    const n = 4 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) {
      // velocidad horizontal ≈ distancia / tiempo de vuelo (~0.5 s)
      const v = dir.clone().multiplyScalar(dist !== null ? dist / 0.5 * rand(0.8, 1.1) : rand(1.2, 3.2));
      v.x += rand(-1.2, 1.2); v.z += rand(-1.2, 1.2); v.y = rand(1.5, 2.8);
      h.game.items.spawn(chance(0.5) ? 'crumb' : 'seeds', { x: h.pos.x, y: 1.0, z: h.pos.z }, false, v);
    }
    if (chance(0.25)) h.say(PHRASES.feeder, 2);
    h.game.events.emit('feeder-throw', { pos: h.pos.clone() });
  },
};
