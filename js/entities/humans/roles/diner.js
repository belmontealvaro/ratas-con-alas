// Comensal de la terraza: tiene comida en la mesa que se puede robar.
// Al rato (CONFIG.humans.reponerComida) el camarero le trae otra.
import { CONFIG, PHRASES } from '../../../config.js';
import { pick, rand } from '../../../core/utils.js';

const CARTA = ['croissant', 'churro', 'fry'];

export const diner = {
  spawn(mgr) {
    // en el acto, aunque esté enfadado y aunque se la coman o la suelten enseguida
    mgr.game.events.on('pickup', ({ item }) => { if (item.owner?.food === item) robada(item.owner, true); });
    for (const T of mgr.game.world.anchors.cafeTables) {
      const s = T.seats[0];
      mgr.add('diner', { seat: { ...s, fwd: [Math.sin(s.ry), Math.cos(s.ry)] }, table: T, model: T.model });
    }
  },

  init(h) { serve(h); },

  update(h, dt) {
    h.stand(dt);
    const g = h.game;
    if (h.food?.removed) robada(h, false);
    if (!h.food) {
      if (g.time > h.reponer) serve(h);
      return;
    }
    if (h.timer <= 0) { h.timer = rand(3, 7); h.model.anim.eat = 1; }
  },
};

// ¡Le han robado!
function robada(h, delJugador) {
  h.food.keep = false;
  h.food = null;
  h.reponer = h.game.time + CONFIG.humans.reponerComida;
  if (delJugador) {
    h.angry = CONFIG.humans.angryTime; h.espantar(2);
    h.say(PHRASES.stolen);
    h.game.audio?.yell(false, h.pos);
  }
  h.game.events.emit('steal', { human: h, by: delJugador ? 'player' : 'other' });
}

function serve(h) {
  const T = h.table;
  const toward = { x: h.pos.x + (T.x - h.pos.x) * 0.55, z: h.pos.z + (T.z - h.pos.z) * 0.55 };
  // mejor algo que no esté ya en otra mesa: hay misiones que piden probarlo todo
  const servidos = new Set(h.game.humans?.list.map((o) => o.food?.type));
  const nuevos = CARTA.filter((t) => !servidos.has(t));
  h.food = h.game.items.spawn(pick(nuevos.length ? nuevos : CARTA), { x: toward.x, y: T.topY + 0.05, z: toward.z });
  if (h.food) { h.food.keep = true; h.food.owner = h; }
}
