// Vegetación realista. Los builders del mapa van «plantando» (arbol, maceta, palmera, seto, parterre)
// y al terminar de construirse el mundo se montan las instancias, el césped y los hierbajos.
import { seeded } from '../../core/utils.js';
import { LAYOUT } from '../../world/layout.js';
import { crearMateriales, uni } from './material.js';
import { Grupo, alDibujar } from './instancias.js';
import { naranjo, ramaPosadero, alcorque, TRONCO, COPA_ALTA } from './arboles.js';
import { palmera, kentia } from './palmas.js';
import * as bajas from './bajas.js';
import { crearCesped } from './cesped.js';

const NARANJOS = [
  { sem: 11, fruta: 26, celdas: ['n0', 'n1', 'n2', 'n5'] }, { sem: 23, fruta: 0, celdas: ['n1', 'n2', 'n3', 'n4'] }, { sem: 37, fruta: 14, celdas: ['n0', 'n3', 'n5', 'n5'] },
];
const ARBUSTOS = [{ sem: 5, celdas: ['a0', 'a1', 'a2'] }, { sem: 8, celdas: ['vinca'], flores: 'rosa' }, { sem: 13, celdas: ['a2', 'n2', 'n5'] }];
const HOJAS_POR_ARBOL = 12, PASO_HIERBAJO = 2.4, ESTIRA_BASE = 2.9;
const DESPEJA_HASTA = 7;   // m de cámara a paloma: más lejos no se abren huecos en las copas
// Caminos de albero del parque: los mismos que pinta residencia/terreno.js
const ALBERO = [{ x0: -84, x1: 27, z0: -76.2, z1: -73.8 }, { x0: -32.4, x1: -29.6, z0: -89, z1: -57 }, { x0: -32.4, x1: 27, z0: -62.2, z1: -59.8 }];

export async function preparar(Q) {
  const M = await crearMateriales(Q), rnd = seeded(2024), detalle = Q.modelos > 1 ? 1 : 0.7, D = Q.modelos > 1 ? 1 : 0.6;
  const g = {
    naranjos: NARANJOS.map((n) => new Grupo(naranjo(n.sem, { ...n, detalle }), { distancia: 26 * D, tono: 0.7 })),
    ramas: new Grupo(ramaPosadero(), { hasta: 45, tono: 0 }), alcorques: new Grupo(alcorque(), { hasta: 90, sombra: false, tono: 0 }),
    palmeras: new Grupo(palmera(4), { distancia: 30 * D, tono: 0.5 }), kentias: new Grupo(kentia(6), { distancia: 15 * D, tono: 0.6 }),
    tiestos: new Grupo(bajas.tiesto(), { hasta: 110, tono: 0.8 }), arbustos: ARBUSTOS.map((a) => new Grupo(bajas.arbusto(a.sem, a.celdas, a.flores), { distancia: 14 * D, tono: 0.5 })),
    bolas: new Grupo(bajas.bola(3), { distancia: 14 * D, tono: 0.6 }), setos: new Grupo(bajas.seto(), { distancia: 24 * D, tono: 0.15 }),
    secas: new Grupo(bajas.hojaSeca(), { hasta: 28 * D, sombra: false, tono: 1 }), hierbajos: new Grupo(bajas.hierbajo(12), { hasta: 30 * D, sombra: false, tono: 0.7 }),
  };
  const todos = Object.values(g).flat(), arboles = [];
  let ctx = null, nArb = 0, nMac = 0;
  const plantar = (c) => { if (ctx) return; ctx = c; queueMicrotask(montar); };   // tras World.build()

  /** Altura del suelo pisable en un punto, o null si hay algo encima. */
  function suelo(x, z, r = 0.05) {
    let y = 0;
    for (const c of ctx.physics.colliders) {
      if (c.y0 > 0.4) continue;
      const b = ctx.physics._bounds(c); if (x < b.x0 - r || x > b.x1 + r || z < b.z0 - r || z > b.z1 + r) continue;
      if (c.tag === 'sidewalk') y = Math.max(y, c.y1); else if (!c.tag.startsWith('tree-')) return null;
    }
    return y;
  }

  function montar() {
    for (const { x, z, s } of arboles) {
      const y = suelo(x, z) ?? 0, enParque = LAYOUT.parque && y === 0;
      if (!enParque) g.alcorques.poner(x, y, z, {});
      for (let i = 0; i < HOJAS_POR_ARBOL * Q.follaje; i++) {
        const a = rnd() * 6.283, d = (0.5 + 2.6 * Math.sqrt(rnd())) * s, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = suelo(px, pz, 0.2);
        if (py !== null) g.secas.poner(px, py + 0.012, pz, { giro: rnd() * 6.283, escala: 0.8 + rnd() * 0.5, tono: rnd() });
      }
    }
    const aceras = ctx.physics.colliders.filter((c) => c.tag === 'sidewalk');
    for (const c of aceras) for (const [ax, az, bx, bz, nx, nz] of [[c.x0, c.z0, c.x1, c.z0, 0, -1], [c.x0, c.z1, c.x1, c.z1, 0, 1], [c.x0, c.z0, c.x0, c.z1, -1, 0], [c.x1, c.z0, c.x1, c.z1, 1, 0]]) {
      const L = Math.hypot(bx - ax, bz - az);
      for (let d = rnd() * PASO_HIERBAJO; d < L; d += PASO_HIERBAJO * (0.25 + rnd() * 1.6)) {
        const x = ax + (bx - ax) * d / L + nx * 0.03, z = az + (bz - az) * d / L + nz * 0.03, y = suelo(x, z, 0.0);
        if (y === 0) g.hierbajos.poner(x, 0.004, z, { giro: rnd() * 6.283, escala: 0.55 + rnd() * rnd() * 1.3, tono: rnd() });
      }
    }
    for (const q of todos) q.montar(ctx.root, M.planta, M.sombra);
    let cesped = null;
    if (LAYOUT.parque) {
      const P = LAYOUT.pista, ancha = { x0: P.x0 - 1.5, x1: P.x1 + 1.5, z0: P.z0 - 1.5, z1: P.z1 + 1.5 };
      cesped = crearCesped(ctx.root, M.cesped, { dentro: LAYOUT.parque, fuera: [ancha, LAYOUT.juegos, ...ALBERO], follaje: Q.follaje });
    }
    alDibujar(ctx.game, todos, (cam) => {
      uni.uT.value = performance.now() / 1000; uni.uViento.value = 1 + 1.3 * (ctx.game.weather?.rain || 0);
      const p = ctx.game.player?.pos;
      if (p) uni.uJugador.value.set(p.x, p.y + 0.15, p.z, ctx.game.started && cam.distanceTo(p) < DESPEJA_HASTA ? 1 : 0);
      cesped?.(cam);
    });
  }

  return {
    materiales: M,
    /** cima: altura del posadero más la copa; ramas: ángulos de las dos ramas donde se posan. */
    arbol(c, { x, z, s, cima, ramas }) {
      plantar(c); arboles.push({ x, z, s });
      const giro = rnd() * 6.283, estira = (cima / s - ESTIRA_BASE) / (COPA_ALTA - ESTIRA_BASE), tono = rnd();
      g.naranjos[nArb++ % NARANJOS.length].poner(x, 0, z, { giro, escala: s, estira, tono });
      ramas.forEach((a, i) => g.ramas.poner(x, TRONCO * s + 0.1 + i * 0.6, z, { giro: a, escala: s, tono }));
    },
    maceta(c, { x, z, tipo, s }) {
      plantar(c); const o = { giro: rnd() * 6.283, escala: s, tono: rnd() };
      g.tiestos.poner(x, 0, z, { ...o, tono: rnd() });
      (tipo === 'bola' ? g.bolas : tipo === 'palma' ? g.kentias : g.arbustos[nMac++ % ARBUSTOS.length]).poner(x, 0, z, o);
    },
    palmera(c, { x, z, alto }) { plantar(c); g.palmeras.poner(x, 0, z, { giro: rnd() * 6.283, escala: alto / 6.5, tono: rnd() }); },
    /** Seto a lo largo de X entre x0 y x1, centrado en z (0,5 × 0,7 m). */
    seto(c, { x0, x1, z }) {
      plantar(c); const n = Math.max(1, Math.round(x1 - x0)), w = (x1 - x0) / n;
      for (let i = 0; i < n; i++) g.setos.poner(x0 + (i + 0.5) * w, 0, z, { giro: i % 2 ? Math.PI : 0, tono: rnd() });
    },
    parterre(c, { x, z, r }) { plantar(c); const q = new Grupo(bajas.parterre(r, { detalle }), { hasta: 90, tono: 0 }); q.poner(x, 0, z); todos.push(q); },
  };
}
