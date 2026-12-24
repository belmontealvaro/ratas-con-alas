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

const LAYOUT = {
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

  bins: [{ x: 9, z: 2.6 }, { x: -9, z: -2.6 }, { x: 2.6, z: -9 }, { x: 23.6, z: 20.5 }],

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
  carLane: { x0: -27.3, x1: 27.3, z0: -27.3, z1: 27.3, cornerR: 3.5 },

  busker: { x: -9.5, z: -34.6, ry: 0 },      // pegado a la fachada: por el centro de la acera pasa gente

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

// Distancia "cuadrada" al centro: la plaza y su calzada son cuadrados concéntricos
const lado = (x, z) => Math.max(Math.abs(x), Math.abs(z));

// Lo que niños y gato rodean: círculos. El primero es la fuente (kid.js cuenta con ello)
const OBSTACULOS = [
  { x: 0, z: 0, r: 4.6 }, { ...LAYOUT.statue, r: 2.2 }, { ...LAYOUT.kiosk, r: 2.1 },
  ...LAYOUT.flowerBeds.map((f) => ({ ...f, r: f.r + 0.25 })),
  ...LAYOUT.benches.map((b) => ({ ...b, r: 0.8 })),
  ...LAYOUT.cafe.tables.map((m) => ({ ...m, r: 1.2 })),
  ...[...LAYOUT.trees, ...LAYOUT.lamps, ...LAYOUT.bins].map((o) => ({ ...o, r: 0.5 })),
];
const cuadrado = (h) => ({ x0: -h, x1: h, z0: -h, z1: h });

export const plaza = {
  id: 'plaza',
  nombre: 'La plaza',
  layout: LAYOUT,
  caminos: buildPaths(),
  roles: ['walker', 'kid', 'feeder', 'reader', 'diner', 'tourist', 'busker'],

  // Tráfico
  enCalzada: (x, z) => lado(x, z) >= 24.8 && lado(x, z) <= 32.5,
  esperaCruce: (x, z) => { const r = lado(x, z); return (r >= 23.5 && r <= 25.2) || (r >= 32 && r <= 34); },

  // Zonas de la IA
  ninos: { nacen: { x0: -15, x1: 15, z0: 8, z1: 18 }, corren: cuadrado(20), persiguen: cuadrado(24), evitan: OBSTACULOS },
  gato: { casa: { x: -19.5, z: 9.5 }, pasea: cuadrado(22), limite: cuadrado(24.5), evita: OBSTACULOS },
  palomas: { nacen: [cuadrado(18)], suelo: [cuadrado(20)], limite: cuadrado(33), aproximacion: 3, bano: [2, 3.35] },
  fotos: (A) => [
    { name: 'la estatua', x: A.statue.x, y: A.statue.headY - 0.6, z: A.statue.z },
    { name: 'la fuente', x: 0, y: 2.2, z: 0 },
    { name: 'la iglesia', x: A.belfry.x - 6, y: 9, z: A.belfry.z + 3 },
  ],

  limite: cuadrado(95),
  camaraMenu: { x: 0, z: 0, radio: 30, alto: 14, mira: 3 },
  minimapa: {
    fondo: '#3d444c', alcance: 100,
    zonas: [[cuadrado(35), '#a9a091'], [cuadrado(32), '#3d444c'], [cuadrado(25), '#c9bfae']],
    puntos: (A) => [
      [0, 0, 8.82, '#e7dfcf'], [0, 0, 7.77, '#4b9fc4'],
      [A.statue.x, A.statue.z, 3, '#5f7d63'], [A.kiosk.x, A.kiosk.z, 3.5, '#2e5d4b'],
    ],
  },
  textos: {
    limite: 'Más allá no hay migas. Vuelve a la plaza.',
    nido: 'el campanario',
    todo: '¡Reina de la plaza!',
  },
  // Migas y restos que hay en el suelo al empezar
  objetos: {
    zonas: [{ x0: -21, x1: 21, z0: -21, z1: 21 }],
    sueltos: [['crumb', 25], ['butt', 6], ['paper', 4]],
    fijos: [['fry', 11, 3.6], ['churro', 14.5, -12]],
  },
  guardado: '',      // sufijo de localStorage: vacío para no perder partidas antiguas
};
