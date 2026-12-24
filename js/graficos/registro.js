// Nivel de gráficos elegido (Q) y piezas realistas ya cargadas (G).
// El resto del juego solo pregunta «¿hay G.loquesea?»; si no, usa lo clásico.
import { NIVELES, NIVEL_INICIAL } from '../data/calidad.js';

function elegido() {
  const url = new URLSearchParams(location.search).get('graficos');
  if (NIVELES[url]) return url;
  try { const s = JSON.parse(localStorage.getItem('palomas.settings') || '{}').graficos; if (NIVELES[s]) return s; } catch (_) {}
  return NIVEL_INICIAL;
}

const id = elegido();
export const Q = { id, ...NIVELES[id] };
export const G = {};

/** Guarda el nivel y recarga: texturas y modelos se eligen al arrancar. */
export function cambiarGraficos(game, nuevo) {
  if (nuevo === Q.id || !NIVELES[nuevo]) return;
  game.settings.graficos = nuevo;
  game.saveSettings();
  const u = new URL(location.href); u.searchParams.delete('graficos'); u.hash = '';
  location.href = u.href;
}
