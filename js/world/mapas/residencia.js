// =============================================================
//  Mapa "La residencia": patio andaluz de una residencia de
//  estudiantes, con la residencia de mayores y el hospital de al lado.
//  Contornos sacados de OpenStreetMap (© colaboradores, ODbL) y girados
//  13° para que los edificios queden alineados con los ejes.
//  Origen = fuente del patio. Norte = -Z. Unidades = metros. Solo datos.
// =============================================================
import { crearGrafo, enRect } from './caminos.js';

// Manzana (con sus aceras) y borde exterior de las calles que la rodean
const MANZANA = { x0: -90, x1: 33, z0: -94, z1: 26 };
const CALLES = { x0: -97, x1: 40, z0: -101, z1: 33 };

const EDIFICIOS = {
  // Residencia: bloque de 3 plantas con patio cuadrado y ala este más ancha
  patio: { abierto: 5, muro: 8.2 },     // semilados: zona sin techo y paredes de la galería
  residencia: { x0: -18, x1: 27, z0: -15.6, z1: 18.6, zAla: 22, xAla: 8.2, alto: 9.9, galeria: 3.7, zaguan: 1.3 },
  mayores: { norte: { x0: -20, x1: 27, z0: -50, z1: -37 }, este: { x0: 14, x1: 27, z0: -37, z1: -15.6 }, alto: 16 },
  hospital: {
    zocalo: { x0: -83, x1: -42, z0: -39, z1: -11, alto: 7 },
    bajo: { x0: -78, x1: -46, z0: -11.5, z1: 15, alto: 7.5 },
    torres: [{ x0: -80, x1: -61, z0: -36, z1: -17 }, { x0: -61, x1: -42.5, z0: -28, z1: -11.5 }],
    alto: 36.7, planta: 3.3,
  },
  mural: { x: -21, z0: -55, z1: 21, xFondo: -42, alto: 3.4 },
};

const LAYOUT = {
  edificios: EDIFICIOS,
  manzana: MANZANA,
  calles: CALLES,
  parque: { x0: -84, x1: 27, z0: -89, z1: -57 },
  pista: { x0: 2, x1: 25, z0: -82, z1: -63 },
  juegos: { x0: -28, x1: -8, z0: -84, z1: -70 },
  terraza: { x0: -20.8, x1: 14, z0: -37, z1: -15.6 },
  aparcamiento: { x0: -42, x1: -21.2, z0: -54.8, z1: 22 },

  fountain: { x: 0, z: 0, lado: 1.65, rIn: 1.4, rOut: 2.2, rim: 0.42, water: 0.3, floor: 0.18 },

  benches: [
    { x: -15, z: -17.2, ry: Math.PI },           // terraza de los mayores
    { x: -9.5, z: 19.8, ry: 0 },                 // jardín de la entrada
    { x: -34, z: -64, ry: 0 }, { x: -46, z: -78, ry: Math.PI }, { x: -4, z: -66, ry: 0 }, { x: -62, z: -66, ry: 0 },
  ],
  feederBenches: [0, 1],

  // Árboles (bajo ellos caen las ramitas para el nido)
  trees: [
    { x: 11, z: 25.4 }, { x: 23, z: 25.4 }, { x: -13, z: 25.4 }, { x: -48, z: 25.4 }, { x: -64, z: 25.4 },
    { x: 31.5, z: -4 }, { x: 31.5, z: 12 }, { x: 31.5, z: -28 }, { x: 31.5, z: -44 },
    { x: -86.5, z: 14 }, { x: -86.5, z: -14 }, { x: -86.5, z: -34 },
    { x: -78, z: -62 }, { x: -70, z: -72 }, { x: -76, z: -83 }, { x: -58, z: -84 }, { x: -54, z: -62 }, { x: -50, z: -70 },
    { x: -40, z: -60 }, { x: -38, z: -72 }, { x: -36, z: -84 }, { x: -24, z: -64.5 }, { x: -16, z: -64.5 }, { x: -8, z: -58 },
    { x: -4, z: -74 }, { x: -2, z: -86 }, { x: 8, z: -58 }, { x: 18, z: -58 }, { x: 14, z: -86 },
  ],
  palmeras: [{ x: -15.5, z: 20.6 }, { x: 4.2, z: 20.6 }, { x: -66, z: -58.5 }, { x: -30, z: -58.8 }],

  lamps: [
    { x: -6, z: 25.4 }, { x: 17, z: 25.4 }, { x: -52, z: 25.4 }, { x: -76, z: 25.4 },
    { x: -19, z: -24 }, { x: 32.3, z: -20 }, { x: -40, z: -66 }, { x: -20, z: -66 }, { x: -22.4, z: -40 }, { x: 32.3, z: 20 },
  ],
  bins: [{ x: 4.2, z: 25.5 }, { x: -19.6, z: -35.6 }, { x: -44, z: 25.5 }, { x: -29.1, z: -64 }],

  mesasPatio: [{ x: -6.8, z: 0, giro: Math.PI / 2 }, { x: 6.8, z: -2.6, giro: Math.PI / 2 }, { x: 6.8, z: 2.6, giro: Math.PI / 2 }],
  mesasTerraza: [
    { x: -9, z: -31, giro: 0.4 }, { x: -3.5, z: -33.5, giro: 1.6 }, { x: -9.5, z: -21, giro: 2.2 }, { x: 8.5, z: -23, giro: 0.9 },
  ],
  pergolas: [{ x0: -18.5, x1: -12.5, z0: -34.5, z1: -28.5 }, { x0: 1.5, x1: 8, z0: -34.5, z1: -28.5 }, { x0: -4, x1: 3, z0: -23.5, z1: -18 }],

  carLane: { x0: -93.5, x1: 36.5, z0: -97.5, z1: 29.5, cornerR: 5 },
  busker: { x: -43.5, z: 22.5, ry: 0 },      // en la acera, sin tapar el paso ni la entrada del aparcamiento
  spawn: { x: 3.2, z: 3.2 },
};

// ---------- Caminos ----------
// 'square' = acera de la manzana, 'sidewalk' = acera de enfrente (por ahí se van a casa)
const CAMINOS = crearGrafo({
  s1: [-88, 24, 'square'], s2: [-60, 24, 'square'], s3: [-31, 24, 'square'], s4: [0, 24, 'square'], s5: [30, 24, 'square'],
  e1: [30, -10, 'square'], e2: [30, -52, 'square'], e3: [30, -91.5, 'square'],
  n1: [-31, -91.5, 'square'], n2: [-88, -91.5, 'square'],
  o1: [-88, -48, 'square'], o2: [-88, -5, 'square'],
  zs1: [0, 35, 'sidewalk'], zs2: [30, 35, 'sidewalk'], zs3: [-60, 35, 'sidewalk'],
  ze1: [42, -10, 'sidewalk'], ze2: [42, -52, 'sidewalk'], zo1: [-99, -5, 'sidewalk'], zo2: [-99, -48, 'sidewalk'],
  p1: [-31, -75, 'parque'], p2: [-31, -61, 'parque'], p3: [-60, -75, 'parque'], p4: [-1, -61, 'parque'], p5: [30, -61, 'square'],
  // Zaguán y patio (alrededor de la fuente)
  z1: [0, 13, 'patio'], z2: [0, 6.5, 'patio'], z3: [0, 3.6, 'patio'],
  pa: [-3.1, 3.1, 'patio'], pb: [-3.1, -3.1, 'patio'], pc: [3.1, -3.1, 'patio'], pd: [3.1, 3.1, 'patio'],
}, [
  ['s1', 's2'], ['s2', 's3'], ['s3', 's4'], ['s4', 's5'], ['s5', 'e1'], ['e1', 'e2'], ['e2', 'p5'], ['p5', 'e3'],
  ['e3', 'n1'], ['n1', 'n2'], ['n2', 'o1'], ['o1', 'o2'], ['o2', 's1'],
  ['s4', 'zs1'], ['zs1', 'zs2'], ['zs1', 'zs3'], ['s2', 'zs3'], ['e1', 'ze1'], ['ze1', 'ze2'], ['e2', 'ze2'],
  ['o2', 'zo1'], ['zo1', 'zo2'], ['zo2', 'o1'],
  ['n1', 'p1'], ['p1', 'p2'], ['p1', 'p3'], ['p2', 'p4'], ['p4', 'p5'],
  ['s4', 'z1'], ['z1', 'z2'], ['z2', 'z3'], ['z3', 'pa'], ['pa', 'pb'], ['pb', 'pc'], ['pc', 'pd'], ['pd', 'z3'],
]);

const enCalzada = (x, z) => enRect(CALLES, x, z) && !enRect(MANZANA, x, z);

export const residencia = {
  id: 'residencia',
  nombre: 'La residencia',
  enObras: true,        // se avisa en el menú de que aún no está terminado
  entradilla: 'Un patio andaluz lleno de estudiantes, una terraza de abuelos con merienda y un hospital altísimo. Sal por los tejados, conquista el barrio y no pierdas de vista al director.',
  layout: LAYOUT,
  caminos: CAMINOS,
  roles: ['walker', 'kid', 'feeder', 'reader', 'diner', 'tourist', 'busker', 'director'],
  coches: 6,

  // Tráfico
  enCalzada,
  esperaCruce: (x, z) => !enCalzada(x, z) && enRect(CALLES, x, z, 1.3) && !enRect(MANZANA, x, z, -1.3),

  // Zonas de la IA
  ninos: { nacen: LAYOUT.pista, corren: LAYOUT.pista, persiguen: LAYOUT.pista, evitan: [] },
  gato: { casa: { x: 11, z: -26 }, pasea: { x0: -18, x1: 12, z0: -28, z1: -24.5 }, limite: { x0: -19, x1: 12.5, z0: -35, z1: -17 }, evita: [] },
  palomas: {
    // el patio, en dos franjas: por medio está la fuente
    nacen: [{ x0: -3.8, x1: 3.8, z0: 1.9, z1: 3.8 }, { x0: -3.8, x1: 3.8, z0: -3.8, z1: -1.9 }, { x0: -18, x1: 12, z0: -28, z1: -24.5 }, { x0: -34, x1: -29, z0: -40, z1: 8 }],
    suelo: [{ x0: -3.8, x1: 3.8, z0: 1.9, z1: 3.8 }, { x0: -3.8, x1: 3.8, z0: -3.8, z1: -1.9 }, { x0: -18, x1: 12, z0: -28, z1: -24.5 }, { x0: -34, x1: -29, z0: -40, z1: 8 }, { x0: -14, x1: 22, z0: 22.8, z1: 25 }, { x0: -45, x1: -33, z0: -80, z1: -62 }],
    limite: MANZANA, aproximacion: 0.6, bano: [0.95, 1.25],
  },
  // alcance = desde cuántos metros se fotografía (corto en el patio, para no hacerlo a través de las paredes); desde = solo desde ese tipo de camino
  fotos: () => [
    { name: 'la fuente del patio', x: 0, y: 1.4, z: 0, alcance: 7 },
    { name: 'la residencia', x: 0, y: 6, z: 14, alcance: 12, desde: 'square' },
    { name: 'el mural', x: EDIFICIOS.mural.x, y: 2, z: 18 },
    { name: 'el hospital', x: -60, y: 16, z: 0, alcance: 26 },
  ],

  limite: { x0: -110, x1: 74, z0: -112, z1: 74 },
  camaraMenu: { x: -14, z: -8, radio: 52, alto: 30, mira: 6 },
  niebla: { near: 80, far: 260 },
  minimapa: {
    fondo: '#3d444c', alcance: 120,
    zonas: [
      [{ x0: -101, x1: 44, z0: -105, z1: 37 }, '#a9a091'], [CALLES, '#3d444c'], [MANZANA, '#b9b0a1'],
      [LAYOUT.parque, '#7f9a5c'], [LAYOUT.pista, '#4f9a5a'], [LAYOUT.aparcamiento, '#8d8a86'], [LAYOUT.terraza, '#d8c6ae'],
      [{ x0: -5, x1: 5, z0: -5, z1: 5 }, '#c27a58'],
    ],
    puntos: () => [[0, 0, 3.2, '#4b9fc4']],
  },
  textos: { limite: 'Más allá no hay migas. Vuelve a la residencia.', nido: 'la azotea del hospital', todo: '¡Reina de la residencia!' },
  // Migas y restos que hay en el suelo al empezar
  objetos: {
    zonas: [{ x0: -4, x1: 4, z0: 2.4, z1: 4 }, { x0: -4, x1: 4, z0: -4, z1: -2.4 }, { x0: -18, x1: 12, z0: -28, z1: -24.5 }, { x0: -14, x1: 22, z0: 22.8, z1: 25 }],
    sueltos: [['crumb', 28], ['butt', 6], ['paper', 4]],
    fijos: [['fry', 5.6, -1.6], ['churro', -7.5, -29.5]],
  },
  guardado: '.residencia',
};
