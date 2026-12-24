// Niño: corretea persiguiendo palomas. Lleva un globo que se puede pinchar.
import { CONFIG, PHRASES } from '../../../config.js';
import { MAPA } from '../../../world/layout.js';
import { rand, damp, chance } from '../../../core/utils.js';
import { enRect, puntoEnRect } from '../../../world/mapas/caminos.js';

const Z = MAPA.ninos;

export const kid = {
  model: { kid: true },
  balloon: true,
  home: 'vanish',       // de noche, a casa (a dormir)

  spawn(mgr) {
    for (let i = 0; i < CONFIG.humans.kids; i++) { const p = puntoEnRect(Z.nacen), h = mgr.add('kid'); h.pos.set(p.x, 0, p.z); h.goal = null; }
  },

  update(h, dt) {
    const g = h.game;
    if (h.timer <= 0 || !h.goal) {
      h.timer = rand(1.5, 3);
      const cands = [...g.npcs.list.filter((n) => n.state !== 'fly' && n.pos.y < 0.5), ...(g.player.pos.y < 0.5 ? [g.player] : [])];
      let best = null, bd = 18;
      for (const c of cands) {
        const d = c.pos.distanceTo(h.pos);
        if (d < bd && enRect(Z.persiguen, c.pos.x, c.pos.z)) { bd = d; best = c; }
      }
      if (best) { h.goal = { x: best.pos.x, z: best.pos.z }; if (chance(0.3)) h.say(PHRASES.kid, 1.5); }
      else h.goal = puntoEnRect(Z.corren);
      const f = Z.evitan[0];     // que no elija como destino el centro de la fuente
      if (f && Math.hypot(h.goal.x - f.x, h.goal.z - f.z) < f.r + 0.2) h.goal = { x: f.x + (h.goal.x - f.x) * 1.6 + 1, z: f.z + (h.goal.z - f.z) * 1.6 + 1 };
    }
    if (h.walk(dt, h.timer > 0.8 ? 1 : 0.4)) { h.timer = Math.min(h.timer, rand(0.3, 1)); h.speed = damp(h.speed, 0, 6, dt); h.moving = false; }
    // ni atravesar árboles, bancos y mesas, ni meterse en la fuente, la estatua o el quiosco
    g.world.physics.resolve(h.pos, 0.2, 1.1, 0.3);
    for (const o of Z.evitan) {
      const d = Math.hypot(h.pos.x - o.x, h.pos.z - o.z);
      if (d < o.r && d > 1e-4) { h.pos.x = o.x + (h.pos.x - o.x) * o.r / d; h.pos.z = o.z + (h.pos.z - o.z) * o.r / d; }
    }
  },
};
