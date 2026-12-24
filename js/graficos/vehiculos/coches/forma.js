// Carrocería como superficie implícita: perfil de lado, anchura según la altura y
// curva en planta, unidos con aristas redondeadas. Se malla con «surface nets» y se
// proyecta sobre la superficie exacta, con normales analíticas: curvas limpias.
import * as THREE from 'three';
import { EJE, ARCO } from './datos.js';
import { uvDe } from './piel.js';

const FINO = 0.0125, Z0 = -2.35, Y0 = -0.1, NZ = 376, NY = 144;      // tabla 2D del perfil
const suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const campana = (x, c, a) => Math.exp(-(((x - c) / a) ** 2));

// Semianchura de la carrocería según la altura (sobre la cintura arranca la cabina, inclinada)
const ANCHOS = [[0.15, 0.75], [0.28, 0.8], [0.42, 0.832], [0.6, 0.848], [0.76, 0.845], [0.86, 0.828], [0.93, 0.79], [1.05, 0.752], [1.2, 0.7], [1.35, 0.632], [1.5, 0.55]];
function ancho(y) {
  let i = 0;
  while (i < ANCHOS.length - 2 && ANCHOS[i + 1][0] < y) i++;
  const p = (k) => ANCHOS[Math.max(0, Math.min(ANCHOS.length - 1, k))], [a, b] = [p(i), p(i + 1)];
  const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))), h = b[0] - a[0];
  const pend = (k) => (p(k + 1)[1] - p(k - 1)[1]) / Math.max(1e-6, p(k + 1)[0] - p(k - 1)[0]);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * pend(i) + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * h * pend(i + 1);
}

/** Contorno lateral suavizado, como lista de puntos [z, y]. */
export function contorno(S) {
  const c = new THREE.CatmullRomCurve3(S.perfil.map(([z, y]) => new THREE.Vector3(z, y, 0)), true, 'centripetal');
  return c.getPoints(150).slice(0, -1).map((p) => [p.x, p.y]);
}

/** Altura del techo (o capó) en z. */
export function alturaEn(poli, z) {
  let m = 0;
  poli.forEach(([a, b], i) => { const [c, d] = poli[(i + 1) % poli.length]; if ((a - z) * (c - z) <= 0 && a !== c) m = Math.max(m, b + (d - b) * (z - a) / (c - a)); });
  return m;
}

function tablaPerfil(poli) {
  const T = new Float32Array(NZ * NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NZ; i++) {
    const z = Z0 + i * FINO, y = Y0 + j * FINO;
    let d = 1e9, dentro = false;
    for (let k = 0, l = poli.length - 1; k < poli.length; l = k++) {
      const [ax, ay] = poli[k], [bx, by] = poli[l], ex = bx - ax, ey = by - ay, wx = z - ax, wy = y - ay;
      const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))), dx = wx - ex * t, dy = wy - ey * t;
      d = Math.min(d, dx * dx + dy * dy);
      if ((ay > y) !== (by > y) && z < ((bx - ax) * (y - ay)) / (by - ay) + ax) dentro = !dentro;
    }
    T[j * NZ + i] = Math.sqrt(d) * (dentro ? -1 : 1);
  }
  return (z, y) => {
    const a = Math.max(0, Math.min(NZ - 1.001, (z - Z0) / FINO)), b = Math.max(0, Math.min(NY - 1.001, (y - Y0) / FINO)), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * NZ + i;
    return (T[k] * (1 - u) + T[k + 1] * u) * (1 - v) + (T[k + NZ] * (1 - u) + T[k + NZ + 1] * u) * v;
  };
}

export function campo(S, poli) {
  const lado = tablaPerfil(poli);
  return (x, y, z) => {
    const a = Math.abs(x), q = (a / 0.85) ** 2, az = Math.abs(z);
    // el morro, la zaga, el techo y el capó se curvan hacia los lados
    const extremo = suave(0.9, 1.9, az);
    const d1 = lado(z + Math.sign(z) * (0.05 * q + 0.1 * q * q) * extremo, y + 0.045 * q * suave(0.5, 0.9, y));
    const cint = S.cintura[0] + (S.cintura[1] - S.cintura[0]) * suave(1.2, -1.6, z);
    let w = ancho(y - (cint - 0.92) * suave(0.6, 0.9, y));
    w *= 1 - 0.055 * suave(1.15, 2.05, z) - 0.05 * suave(-1.1, -2.05, z);
    w *= 1 - 0.07 * suave(-0.6, -1.9, z) * suave(0.95, 1.2, y);                       // la cabina se estrecha atrás
    w -= 0.016 * campana(y, 0.47, 0.11) * suave(1.0, 0.7, az);                        // puertas ligeramente hundidas
    const r = Math.hypot(az - EJE, y - 0.33);
    w += 0.02 * campana(r, ARCO + 0.02, 0.06) * suave(0.1, 0.35, y);                   // aletas
    const d2 = a - w, k = 0.055 + 0.13 * suave(1.45, 1.95, az) * suave(1.0, 0.8, y) + 0.05 * suave(1.1, 1.35, y);
    const h = Math.max(k - Math.abs(d1 - d2), 0) / k;
    return Math.max(d1, d2) + h * h * h * k / 6;
  };
}

/** Malla de la carrocería con celdas de `paso` metros. Devuelve BufferGeometry con uv de la piel. */
export function mallaCarroceria(f, paso) {
  const nx = Math.ceil(1.9 / paso / 2) * 2 + 1, ny = Math.ceil(1.45 / paso) + 2, nz = Math.ceil(4.3 / paso) + 1;
  const ox = -(nx - 1) / 2 * paso, oy = 0.12, oz = -(nz - 1) / 2 * paso;
  const V = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i <= (nx - 1) / 2; i++) V[id(i, j, k)] = V[id(nx - 1 - i, j, k)] = f(ox + i * paso, oy + j * paso, oz + k * paso);
  const celda = new Int32Array(nx * ny * nz).fill(-1), P = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0;
    const v = (a, b, c) => V[id(i + a, j + b, k + c)];
    const arista = (a, b, c, d, e, g) => { const p = v(a, b, c), q = v(d, e, g); if ((p < 0) === (q < 0)) return; const t = p / (p - q); sx += a + (d - a) * t; sy += b + (e - b) * t; sz += c + (g - c) * t; n++; };
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { arista(0, a, b, 1, a, b); arista(a, 0, b, a, 1, b); arista(a, b, 0, a, b, 1); }
    if (n) { celda[id(i, j, k)] = P.length; P.push([ox + (i + sx / n) * paso, oy + (j + sy / n) * paso, oz + (k + sz / n) * paso]); }
  }
  const e = 0.006, grad = ([x, y, z]) => [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)].map((v) => v / (2 * e));
  const N = P.map((p) => {
    for (let r = 0; r < 4; r++) { const g = grad(p), d = f(...p) / Math.max(0.2, g[0] * g[0] + g[1] * g[1] + g[2] * g[2]); for (let c = 0; c < 3; c++) p[c] -= g[c] * d; }
    const g = grad(p), l = Math.hypot(...g) || 1;
    return g.map((v) => v / l);
  });
  const tris = [];
  const quad = (a, b, c, d, inv) => { if (Math.min(a, b, c, d) < 0) return; const q = inv ? [a, d, c, b] : [a, b, c, d]; tris.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = V[id(i, j, k)] < 0, c = (a, b, d) => celda[id(i - a, j - b, k - d)];
    if (s !== V[id(i + 1, j, k)] < 0) quad(c(0, 1, 1), c(0, 0, 1), c(0, 0, 0), c(0, 1, 0), !s);
    if (s !== V[id(i, j + 1, k)] < 0) quad(c(1, 0, 1), c(1, 0, 0), c(0, 0, 0), c(0, 0, 1), !s);
    if (s !== V[id(i, j, k + 1)] < 0) quad(c(1, 1, 0), c(0, 1, 0), c(0, 0, 0), c(1, 0, 0), !s);
  }
  return geometria(P, N, tris);
}

// Cada triángulo elige la vista (lado, planta, frente o zaga) que mejor lo ve
function geometria(P, N, tris) {
  const pos = [], nor = [], uv = [], ind = [], mapa = new Map();
  for (const t of tris) {
    const n = [0, 1, 2].map((c) => (N[t[0]][c] + N[t[1]][c] + N[t[2]][c]) / 3), z = (P[t[0]][2] + P[t[1]][2] + P[t[2]][2]) / 3;
    if (n[1] < -0.75) continue;                                                       // los bajos los tapa otra pieza
    const vista = Math.abs(n[0]) > 0.64 ? 'lado' : z > 1.5 && n[2] > Math.abs(n[1]) * 0.9 ? 'frente' : z < -1.3 && -n[2] > n[1] * 0.75 ? 'zaga' : n[1] < -0.15 ? (z > 0 ? 'frente' : 'zaga') : 'planta';
    // comprobar el sentido con la normal analítica
    const [a, b, c] = t.map((i) => P[i]), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    const g = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
    for (const i of g < 0 ? [t[0], t[2], t[1]] : t) {
      const k = i + vista;
      let r = mapa.get(k);
      if (r === undefined) { r = pos.length / 3; mapa.set(k, r); pos.push(...P[i]); nor.push(...N[i]); uv.push(...uvDe(vista, P[i])); }
      ind.push(r);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(ind);
  return geo;
}
