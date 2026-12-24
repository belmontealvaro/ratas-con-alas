// Rutas por el grafo de caminos del mapa y cómo apartarse de lo que hay en medio.
import { CONFIG } from '../../config.js';
import { PATHS } from '../../world/layout.js';
import { pick } from '../../core/utils.js';

const H = CONFIG.humans;

// Primer cruce del camino más corto desde `desde` hasta el más cercano que cumpla `esMeta`
function haciaMeta(desde, esMeta) {
  const primero = new Map([[desde, desde]]), cola = [desde];
  while (cola.length) {
    const n = cola.shift();
    if (n !== desde && esMeta(n)) return primero.get(n);
    for (const v of PATHS.adj[n]) if (!primero.has(v)) { primero.set(v, n === desde ? v : primero.get(n)); cola.push(v); }
  }
  return pick(PATHS.adj[desde]);
}

export const siguiente = (desde, hasta) => haciaMeta(desde, (n) => n === hasta);

/** Hacia la acera de enfrente más cercana: por ahí se van a casa. */
export const haciaCasa = (desde) => haciaMeta(desde, (n) => PATHS.nodes[n].tag === 'sidewalk');

// Cuánto apartarse (-1..1, + = a su derecha) de la gente y los postes que tiene delante yendo hacia (ux, uz)
export function esquivar(yo, ux, uz) {
  let lado = 0;
  const mira = (x, z, r) => {
    const dx = x - yo.pos.x, dz = z - yo.pos.z, delante = dx * ux + dz * uz;
    if (delante < -0.2 || delante > H.mirarDelante) return;
    const derecha = dz * ux - dx * uz, libre = H.hueco + r - Math.abs(derecha);
    if (libre <= 0) return;
    // de frente, cada uno por su derecha
    lado += (derecha > 0.08 ? -1 : 1) * Math.min(1, libre / H.hueco) * (1 - Math.max(0, delante) / H.mirarDelante * 0.6);
  };
  for (const h of yo.mgr.list) if (h !== yo && !h.away) mira(h.pos.x, h.pos.z, 0);
  for (const c of yo.game.world.physics._near(yo.pos.x, yo.pos.z, H.mirarDelante))
    if (c.solid && c.type === 'cyl' && c.r < 1 && c.y0 < 1 && c.y1 > yo.pos.y + 0.4) mira(c.x, c.z, c.r - 0.2);
  return Math.max(-1, Math.min(1, lado));
}
