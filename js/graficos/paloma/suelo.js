// El pavimento se dibuja unos milímetros por encima del suelo físico (y = 0). En una paloma
// eso tapa los dedos: aquí se dice cuánto subir el dibujo del animal en cada sitio.
import { LAYOUT } from '../../world/layout.js';

export function sueloVisible(x, y, z) {
  if (y > 0.004 || y < -0.004) return 0;                 // aceras, bancos, tejados: exactos
  const p = LAYOUT.edificios?.patio;
  if (!p) return 0.012;
  const d = Math.max(Math.abs(x), Math.abs(z));
  return d < p.abierto ? 0.024 : d < p.muro ? 0.018 : 0.010;
}
