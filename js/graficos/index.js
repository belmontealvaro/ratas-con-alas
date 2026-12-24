// Carga las piezas realistas en paralelo. Cada módulo exporta
//   async preparar(Q) → objeto que queda en G.<nombre>
// Si uno falla, se avisa y esa parte se ve en clásico: nunca tumba el juego.
// Para depurar: ?solo=paloma,cielo carga únicamente esas piezas.
import { G, Q } from './registro.js';

const MODULOS = ['superficies', 'fachadas', 'cielo', 'paloma', 'persona', 'vegetacion', 'vehiculos'];

export async function prepararGraficos(progreso = () => {}) {
  const solo = new URLSearchParams(location.search).get('solo')?.split(',');
  const lista = MODULOS.filter((m) => !solo || solo.includes(m));
  let hechos = 0;
  await Promise.all(lista.map(async (nombre) => {
    try {
      const pieza = await import(`./${nombre}/index.js`);
      // un segundo intento por si falló una descarga suelta
      G[nombre] = await pieza.preparar(Q).catch(() => pieza.preparar(Q));
    }
    catch (e) { console.warn(`[Gráficos] «${nombre}» no disponible, se usa lo clásico:`, e); }
    progreso(++hechos / lista.length);
  }));
}
