// Paseante: recorre los caminos de la plaza; a veces se para o tira basura.
import { CONFIG } from '../../../config.js';
import { PATHS } from '../../../world/layout.js';
import { rand, pick, chance } from '../../../core/utils.js';

export const walker = {
  home: 'walk',          // de noche se va a casa andando
  umbrella: true,        // abre paraguas si llueve

  spawn(mgr) {
    for (let i = 0; i < CONFIG.humans.walkers; i++) mgr.add('walker');
  },

  update(h, dt) {
    if (h.pause > 0) { h.pause -= dt; h.stand(dt); return; }
    if (h.crossingBlocked()) { h.stand(dt); return; }
    if (h.walk(dt)) {
      if (h.wantsHome() && PATHS.nodes[h.node]?.tag === 'sidewalk') { h.enCasa = true; return; }
      h.pickNext();
      if (chance(0.15)) h.pause = rand(2, 6);
      if (chance(0.06)) h.game.items.spawn(pick(['paper', 'butt', 'fry', 'crumb']), { x: h.pos.x, y: 1, z: h.pos.z }, true);
    }
  },
};
