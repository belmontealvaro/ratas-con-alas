// La figura de D. Anselmo esculpida: un campo de distancias con volúmenes
// fundidos entre sí (levita, brazos, barba, chistera…) pasado a malla con
// cubos de marcha. Mismas medidas que la figura clásica.
import * as THREE from 'three';
import { edgeTable, triTable } from 'three/addons/objects/MarchingCubes.js';

const MIN = [-0.95, -0.02, -0.72], MAX = [1.35, 3.5, 0.8];
const { sqrt, abs, max, min, hypot, sin, atan2 } = Math;
const une = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const elip = (x, y, z, a, b, c) => { const k = hypot(x / a, y / b, z / c); return (k - 1) * min(a, b, c); };
function capsula(x, y, z, a, b, r0, r1) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = min(1, max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return hypot(px - bx * t, py - by * t, pz - bz * t) - (r0 + (r1 - r0) * t);
}
const caja = (x, y, z, a, b, c, r) => { const dx = max(abs(x) - a, 0), dy = max(abs(y) - b, 0), dz = max(abs(z) - c, 0); return hypot(dx, dy, dz) - r; };
const disco = (x, y, z, r, h) => max(hypot(x, z) - r, abs(y) - h);

function figura(x, y, z) {
  const m = abs(x);
  // piernas y zapatos
  let d = une(capsula(m, y, z, [0.17, 0.12, 0], [0.15, 1.4, 0], 0.11, 0.17), elip(m - 0.18, y - 0.07, z - 0.12, 0.11, 0.1, 0.25), 0.08);
  // faldón de la levita, abierto por delante y con pliegues
  const ang = atan2(x, z), vuelo = max(0, 1.75 - y), pliegue = 1 + 0.045 * vuelo * sin(ang * 11 + y * 1.5) + 0.03 * vuelo * sin(ang * 5);
  const rf = (0.33 + vuelo * 0.17) * pliegue, falda = max((hypot(x, z * 1.22) - rf) * 0.8, 0.62 - y, y - 1.95);
  d = une(d, max(falda, 0.05 + (y < 1.6 ? (1.6 - y) * 0.16 : -0.05) - (z > 0 ? m : 9)), 0.05);
  // torso, hombros, solapas, chaleco y corbata
  d = une(d, elip(x, y - 2.02, z, 0.38, 0.5, 0.27), 0.12);
  d = une(d, capsula(m, y, z, [0, 2.4, -0.02], [0.37, 2.34, -0.01], 0.17, 0.14), 0.1);
  d = une(d, capsula(m, y, z, [0.05, 1.8, 0.27], [0.19, 2.4, 0.17], 0.03, 0.055), 0.02);
  for (let i = 0; i < 4; i++) d = min(d, hypot(x, y - 1.86 - i * 0.11, z - 0.275 + i * 0.012) - 0.022);
  d = une(d, elip(m - 0.07, y - 2.44, z - 0.2, 0.085, 0.05, 0.05), 0.02);
  // brazo que señala y brazo del libro
  d = une(d, capsula(x, y, z, [0.41, 2.34, 0], [0.78, 2.66, 0.05], 0.14, 0.11), 0.09);
  d = une(d, capsula(x, y, z, [0.78, 2.66, 0.05], [0.98, 3.0, 0.01], 0.11, 0.085), 0.04);
  d = une(d, elip(x - 1.035, y - 3.1, z, 0.075, 0.1, 0.06), 0.03);
  d = une(d, capsula(x, y, z, [1.07, 3.13, 0.01], [1.2, 3.2, 0.03], 0.03, 0.022), 0.03);
  d = une(d, capsula(x, y, z, [-0.41, 2.34, 0], [-0.6, 1.92, 0.02], 0.14, 0.115), 0.09);
  d = une(d, capsula(x, y, z, [-0.6, 1.92, 0.02], [-0.4, 1.68, 0.3], 0.11, 0.08), 0.04);
  d = une(d, elip(x + 0.35, y - 1.66, z - 0.36, 0.09, 0.07, 0.07), 0.03);
  d = min(d, caja(x + 0.36, y - 1.72, z - 0.43, 0.13, 0.19, 0.03, 0.012));
  // cuello, cabeza, nariz, cejas, orejas, bigote y barba
  d = une(d, capsula(x, y, z, [0, 2.45, 0], [0, 2.68, 0.02], 0.12, 0.1), 0.05);
  let c = elip(x, y - 2.82, z - 0.02, 0.17, 0.24, 0.2);
  c = max(c, 0.045 - hypot(m - 0.07, y - 2.85, z - 0.215));                         // cuencas de los ojos
  c = une(c, capsula(x, y, z, [0, 2.86, 0.205], [0, 2.785, 0.245], 0.018, 0.03), 0.02);
  c = une(c, capsula(m, y, z, [0.03, 2.895, 0.2], [0.11, 2.89, 0.165], 0.016, 0.014), 0.02);
  c = min(c, hypot(m - 0.07, y - 2.852, z - 0.178) - 0.026);
  c = une(c, elip(m - 0.17, y - 2.82, z + 0.01, 0.025, 0.06, 0.04), 0.02);
  c = une(c, capsula(m, y, z, [0.015, 2.745, 0.225], [0.12, 2.72, 0.17], 0.03, 0.014), 0.015);
  c = une(c, elip(x, y - 2.63, z - 0.14, 0.12 + 0.008 * sin(x * 90), 0.13, 0.09), 0.03);
  d = une(d, c, 0.03);
  // chistera
  const ala = 0.02 * (x * x) / 0.1;
  d = min(d, disco(x, y - 3.0 - ala, z, 0.35, 0.02) - 0.008);
  const rc = 0.215 + abs(y - 3.18) * 0.09;
  d = min(d, disco(x, y - 3.2, z, rc, 0.19) - 0.012, disco(x, y - 3.06, z, rc + 0.012, 0.035));
  return d;
}

// Esquinas y aristas del cubo en el orden de las tablas de three
const ESQ = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const ARI = [[0, 1], [1, 2], [3, 2], [0, 3], [4, 5], [5, 6], [7, 6], [4, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Geometría de la figura. paso: tamaño del cubo en metros. */
export function esculpir(paso) {
  const n = MIN.map((v, i) => Math.ceil((MAX[i] - v) / paso) + 1), [nx, ny, nz] = n, campo = new Float32Array(nx * ny * nz);
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) campo[q++] = figura(MIN[0] + i * paso, MIN[1] + j * paso, MIN[2] + k * paso);
  const pos = [], ind = [], hechos = new Map(), v = new Array(12);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let caso = 0;
    for (let e = 0; e < 8; e++) if (campo[id(i + ESQ[e][0], j + ESQ[e][1], k + ESQ[e][2])] < 0) caso |= 1 << e;
    const aristas = edgeTable[caso]; if (!aristas) continue;
    for (let a = 0; a < 12; a++) if (aristas & (1 << a)) {
      const A = ESQ[ARI[a][0]], B = ESQ[ARI[a][1]], ia = id(i + A[0], j + A[1], k + A[2]), ib = id(i + B[0], j + B[1], k + B[2]), clave = ia * 4 + (B[0] - A[0] ? 0 : B[1] - A[1] ? 1 : 2);
      if (!hechos.has(clave)) {
        const t = campo[ia] / (campo[ia] - campo[ib]);
        hechos.set(clave, pos.length / 3);
        pos.push(MIN[0] + (i + A[0] + (B[0] - A[0]) * t) * paso, MIN[1] + (j + A[1] + (B[1] - A[1]) * t) * paso, MIN[2] + (k + A[2] + (B[2] - A[2]) * t) * paso);
      }
      v[a] = hechos.get(clave);
    }
    for (let q = caso * 16; triTable[q] !== -1; q += 3) ind.push(v[triTable[q]], v[triTable[q + 1]], v[triTable[q + 2]]);
  }
  const nor = new Float32Array(pos.length), h = paso * 0.4;
  for (let q = 0; q < pos.length; q += 3) {
    const x = pos[q], y = pos[q + 1], z = pos[q + 2];
    const a = figura(x + h, y, z) - figura(x - h, y, z), b = figura(x, y + h, z) - figura(x, y - h, z), c = figura(x, y, z + h) - figura(x, y, z - h), l = sqrt(a * a + b * b + c * c) || 1;
    nor.set([a / l, b / l, c / l], q);
  }
  // que las caras miren hacia fuera, venga como venga la tabla
  const p = (i) => new THREE.Vector3().fromArray(pos, i * 3), s = p(ind[1]).sub(p(ind[0])).cross(p(ind[2]).sub(p(ind[0])));
  if (s.dot(new THREE.Vector3().fromArray(nor, ind[0] * 3)) < 0) for (let q = 0; q < ind.length; q += 3) [ind[q], ind[q + 1]] = [ind[q + 1], ind[q]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(ind);
  return g;
}
