// Comensal de la terraza: tiene comida en la mesa que se puede robar.
// A los 30 s el camarero le trae otra.
import { CONFIG, PHRASES } from '../../../config.js';
import { pick, rand } from '../../../core/utils.js';

export const diner = {
  spawn(mgr) {
    for (const T of mgr.game.world.anchors.cafeTables) {
      const s = T.seats[0];
      mgr.add('diner', { seat: { ...s, fwd: [Math.sin(s.ry), Math.cos(s.ry)] }, table: T, model: T.model });
    }
  },

  init(h) { serve(h); },

  update(h, dt) {
    h.stand(dt);
    const g = h.game;
    if (!h.food || h.food.removed || h.food.carriedBy) {
      if (h.food && !h.foodGoneAt) {
        // ¡le han robado!
        h.foodGoneAt = g.time;
        h.food.keep = false;
        const byPlayer = h.food.carriedBy === g.player;
        if (byPlayer) {
          h.angry = CONFIG.humans.angryTime; h.shooing = true; h.model.anim.shoo = 1;
          h.say(PHRASES.stolen);
          g.audio?.yell(false);
          setTimeout(() => { h.shooing = false; h.model.anim.shoo = 0; }, 2000);
        }
        g.events.emit('steal', { human: h, by: byPlayer ? 'player' : 'other' });
      }
      if (!h.food || g.time - h.foodGoneAt > 30) serve(h);
      return;
    }
    if (h.timer <= 0) { h.timer = rand(3, 7); h.model.anim.eat = 1; }
  },
};

function serve(h) {
  const T = h.table;
  const toward = { x: h.pos.x + (T.x - h.pos.x) * 0.55, z: h.pos.z + (T.z - h.pos.z) * 0.55 };
  h.food = h.game.items.spawn(pick(['croissant', 'churro', 'fry']), { x: toward.x, y: T.topY + 0.05, z: toward.z });
  if (h.food) { h.food.keep = true; h.food.owner = h; }
  h.foodGoneAt = 0;
}
