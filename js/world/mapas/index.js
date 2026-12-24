// =============================================================
//  Mapas disponibles. Un mapa son solo datos: posiciones, caminos,
//  zonas y textos. Sus "builders" se registran en World.js y sus
//  misiones en data/missions.js, con el mismo id.
//  Se elige en el menú (ajustes) o con ?mapa=<id> en la dirección.
// =============================================================
import { plaza } from './plaza.js';
import { residencia } from './residencia.js';

export const MAPAS = { __proto__: null, plaza, residencia };   // sin prototipo: ?mapa=constructor no cuela

function elegir() {
  const porUrl = new URLSearchParams(location.search).get('mapa');
  if (MAPAS[porUrl]) return porUrl;
  try { return JSON.parse(localStorage.getItem('palomas.settings') || '{}').mapa; } catch (_) { return null; }
}

export const MAPA = MAPAS[elegir()] || plaza;

/** Guarda el mapa elegido y recarga el juego con él. */
export function cambiarMapa(game, id) {
  if (!MAPAS[id] || id === MAPA.id) return;
  game.settings.mapa = id;
  game.saveSettings();
  const url = new URL(location.href);
  url.searchParams.delete('mapa');
  url.hash = '';   // con #algo el navegador no recargaría
  location.href = url.href;
}
