// =============================================================
//  LAYOUT — dónde está cada cosa en la plaza. Solo datos.
//  Norte = -Z. Unidades = metros. La plaza peatonal va de -25 a 25.
// =============================================================

const R = (deg) => (deg * Math.PI) / 180;

const ring = (r, n, start = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = R(start + (360 / n) * i);
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  });

// Bancos alrededor de la fuente, mirando hacia ella
const fountainBenches = [30, 90, 150, 210, 270, 330].map((deg) => {
  const a = R(deg), r = 8.2;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r, ry: -a - Math.PI / 2 };
});

export const LAYOUT = {
  fountain: { x: 0, z: 0, rIn: 3.75, rOut: 4.2, rim: 0.6, water: 0.42, floor: 0.18 },

  statue: { x: -14, z: -14, ry: R(45) },

  church: { x: 0, z: -41, w: 18, d: 12, h: 15, towerW: 5.5, towerH: 30, towerX: 9 },

  benches: [
    ...fountainBenches,
    { x: 6, z: 23.6, ry: Math.PI },
    { x: -6, z: 23.6, ry: Math.PI },
    { x: 23.6, z: 7, ry: -Math.PI / 2 },
    { x: -23.6, z: -7, ry: Math.PI / 2 },
  ],

  // Índice del banco donde se sienta la señora que da de comer a las palomas
  feederBenches: [0, 3],

  trees: [
    { x: 19, z: 19 }, { x: -19.5, z: 19.5 }, { x: 19, z: -19.5 }, { x: -19, z: -20 },
    { x: 8, z: 18 }, { x: -18, z: 4 }, { x: 18, z: -6 }, { x: -6, z: -19 },
  ],

  lamps: [
    { x: 24, z: 13 }, { x: 24, z: -13 }, { x: -24, z: 13 }, { x: -24, z: -13 },
    { x: 13, z: 24 }, { x: -13, z: 24 }, { x: 13, z: -24 }, { x: -13, z: -24 },
    { x: 6.5, z: 6.5 }, { x: -6.5, z: -6.5 },
  ],

  bins: [{ x: 10.5, z: 3 }, { x: -10.5, z: -3 }, { x: 3, z: -10.5 }, { x: 23.6, z: 20.5 }],

  kiosk: { x: 14, z: -14, ry: R(-45) },

  cafe: {
    x: -15, z: 15,
    tables: [{ x: -16.5, z: 12.5 }, { x: -13, z: 16.5 }, { x: -17.5, z: 17.5 }],
  },

  flowerBeds: [{ x: 15, z: 14, r: 2.2 }],

  // Paso de cebra: centro y orientación (eje por el que se cruza)
  crossings: [
    { x: 0, z: 28.5, axis: 'z' }, { x: 0, z: -28.5, axis: 'z' },
    { x: 28.5, z: 0, axis: 'x' }, { x: -28.5, z: 0, axis: 'x' },
  ],

  // Carril de coches: rectángulo con esquinas redondeadas (sentido antihorario)
  carLane: { half: 27.3, cornerR: 3.5 },

  busker: { x: -9.5, z: -33.6, ry: 0 },

  spawn: { x: 6, z: 12 },
};

// ---------- Grafo de caminos para peatones ----------
// Anillo alrededor de la fuente (r=12), cuadrado exterior (±22), y aceras (±33.5)
function buildPaths() {
  const nodes = [];
  const edges = [];
  const add = (x, z, tag = '') => nodes.push({ x, z, tag }) - 1;
  const link = (a, b) => { edges.push([a, b]); };

  const ringIds = ring(12, 8).map((p) => add(p.x, p.z, 'ring'));
  for (let i = 0; i < 8; i++) link(ringIds[i], ringIds[(i + 1) % 8]);

  const sq = [[22, 0], [22, 22], [0, 22], [-22, 22], [-22, 0], [-22, -22], [0, -22], [22, -22]];
  const sqIds = sq.map(([x, z]) => add(x, z, 'square'));
  for (let i = 0; i < 8; i++) link(sqIds[i], sqIds[(i + 1) % 8]);
  // radiales: mitades del cuadrado al anillo
  link(sqIds[0], ringIds[0]); link(sqIds[2], ringIds[2]);
  link(sqIds[4], ringIds[4]); link(sqIds[6], ringIds[6]);

  const sw = [[33.5, 0], [33.5, 33.5], [0, 33.5], [-33.5, 33.5], [-33.5, 0], [-33.5, -33.5], [0, -33.5], [33.5, -33.5]];
  const swIds = sw.map(([x, z]) => add(x, z, 'sidewalk'));
  for (let i = 0; i < 8; i++) link(swIds[i], swIds[(i + 1) % 8]);
  // pasos de cebra
  for (const i of [0, 2, 4, 6]) link(sqIds[i], swIds[i]);

  const adj = nodes.map(() => []);
  for (const [a, b] of edges) { adj[a].push(b); adj[b].push(a); }
  return { nodes, edges, adj };
}

export const PATHS = buildPaths();
