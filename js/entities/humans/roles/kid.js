// Niño: corretea persiguiendo palomas. Lleva un globo que se puede pinchar.
import { CONFIG, PHRASES } from '../../../config.js';
import { LAYOUT } from '../../../world/layout.js';
import { rand, damp, chance } from '../../../core/utils.js';

export const kid = {
  model: { kid: true },
  balloon: true,
  home: 'vanish',       // de noche, a casa (a dormir)

  spawn(mgr) {
    for (let i = 0; i < CONFIG.humans.kids; i++) mgr.add('kid').pos.set(rand(-15, 15), 0, rand(8, 18));
  },

  update(h, dt) {
    const g = h.game;
    if (h.timer <= 0 || !h.goal) {
      h.timer = rand(1.5, 3);
      const cands = [...g.npcs.list.filter((n) => n.state !== 'fly' && n.pos.y < 0.5), ...(g.player.pos.y < 0.5 ? [g.player] : [])];
      let best = null, bd = 18;
      for (const c of cands) {
        const d = c.pos.distanceTo(h.pos);
        if (d < bd && Math.abs(c.pos.x) < 24 && Math.abs(c.pos.z) < 24) { bd = d; best = c; }
      }
      if (best) { h.goal = { x: best.pos.x, z: best.pos.z }; if (chance(0.3)) h.say(PHRASES.kid, 1.5); }
      else h.goal = { x: rand(-20, 20), z: rand(-20, 20) };
      if (Math.hypot(h.goal.x, h.goal.z) < 4.8) h.goal = { x: h.goal.x * 1.6 + 1, z: h.goal.z * 1.6 + 1 };
    }
    if (h.walk(dt, h.timer > 0.8 ? 1 : 0.4)) { h.timer = Math.min(h.timer, rand(0.3, 1)); h.speed = damp(h.speed, 0, 6, dt); h.moving = false; }
    // no meterse en la fuente, la estatua ni el quiosco
    const r = Math.hypot(h.pos.x, h.pos.z);
    if (r < 4.6) { h.pos.x *= 4.6 / r; h.pos.z *= 4.6 / r; }
    for (const o of [LAYOUT.statue, LAYOUT.kiosk]) {
      const d = Math.hypot(h.pos.x - o.x, h.pos.z - o.z);
      if (d < 2.1) { h.pos.x = o.x + (h.pos.x - o.x) * 2.1 / d; h.pos.z = o.z + (h.pos.z - o.z) * 2.1 / d; }
    }
  },
};
