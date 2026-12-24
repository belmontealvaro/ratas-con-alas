// Geometría del gato: piel continua (cuerpo, cuello y cabeza), patas, cola, orejas, ojos y
// bigotes. Con capa > 0 repite solo la piel, separada, para dibujar el pelo por capas.
// Atributo extra = [uPelo, vPelo (m), capa, rugosidad].
import { Malla } from '../malla.js';
import { seccion, puntoEn, medioPerimetro } from '../perfil.js';
import { GATO, OJO_GATO, PATAS, COLA_GATO } from './perfil.js';

export const HUESOS = { cuerpo: 0, cuello: 1, cabeza: 2, cola: 3, patas: 8 };          // 5 de cola y 4×3 de patas
export const CELDAS = { cuerpo: [0, 0, 0.5, 1], pata: [0.5, 0, 0.75, 0.75], cola: [0.75, 0, 1, 0.75], ojo: [0.5, 0.75, 0.75, 1], oreja: [0.75, 0.75, 0.875, 1], duro: [0.875, 0.75, 1, 1] };
const uv = (c, u, v) => { const [a, b, x, y] = CELDAS[c]; return [a + (x - a) * (0.02 + u * 0.96), b + (y - b) * (0.01 + v * 0.98)]; };
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const N = GATO.length - 1;

function pesos(s) {
  const a = suave(5.8, 8.2, s), b = suave(8.0, 9.6, s);
  return [[0, 1 - a], [1, a * (1 - b)], [2, b]];
}
/** Largo del pelo: corto en la cara, cero junto a ojos y trufa, más largo en pecho y grupa. */
function largoPelo(s, p) {
  const ojo = Math.hypot(p[0] - OJO_GATO.x, p[1] - OJO_GATO.y, p[2] - OJO_GATO.z);
  return (0.0125 - 0.0060 * suave(8.5, 11.5, s) - 0.0045 * suave(12.5, 15, s)) * suave(0.013, 0.027, ojo) * (1 - suave(16.5, 17, s));
}

export function hazGato(D) {
  const m = new Malla();
  for (let k = 1; k <= D.capas; k++) piel(m, D, k / D.capas);      // solo pelo
  if (!D.capas) { piel(m, D, 0); orejas(m, D); ojos(m, D); bigotes(m); trufa(m); }
  return m.geometria(false);
}

function piel(m, D, capa) {
  const op = { capa }, ex = (u, v) => [u, v, capa, 0.86];
  for (const espejo of [false, true]) m.rejilla(D.gajos, D.anillos, (i, j) => {
    const s = (N * j) / D.anillos, u = i / D.gajos, sec = seccion(GATO, s), p = puntoEn(sec, u * Math.PI);
    if (i === 0 || i === D.gajos) p[0] = 0;
    if (j === 0 || j === D.anillos) return { p: [0, (sec[1] + sec[3]) / 2, (sec[0] + sec[2]) / 2 + (j ? 0.001 : -0.001)], uv: uv('cuerpo', u, s / N), h: pesos(s), pelo: 0, ex: [0.01, 0.01, capa, 0.5] };
    // hombros y ancas marcados, cuencas de los ojos y carrillos
    const bulto = (y, z, r, k) => k * Math.exp(-((p[1] - y) ** 2 + (p[2] - z) ** 2) / (r * r));
    if (p[0] > 0.01) p[0] += bulto(0.235, 0.12, 0.05, 0.006) + bulto(0.235, -0.185, 0.06, 0.010) - bulto(OJO_GATO.y, OJO_GATO.z + 0.006, 0.016, 0.005) + bulto(0.336, 0.330, 0.012, 0.005);
    return { p, uv: uv('cuerpo', u, s / N), h: pesos(s), pelo: largoPelo(s, p), ex: ex(u * medioPerimetro(sec), s * 0.042) };
  }, { ...op, espejo, invertir: true });

  // patas: muslo, caña y pie en el espacio de reposo (rectas; las dobla el esqueleto)
  for (let q = 0; q < 4; q++) {
    const P = PATAS[q >> 1], x = q % 2 ? P.x : -P.x, H = HUESOS.patas + q * 3, L = P.a + P.b, pts = [], M = D.tramosPata;
    for (let j = 0; j <= M; j++) {
      const t = j / M, y = P.y + 0.022 - t * (L + 0.022), f = (P.y - y) / L;
      const r = f < 0.5 ? P.r[0] + (P.r[1] - P.r[0]) * Math.pow(Math.max(0, f * 2), 0.8) : P.r[1] + (P.r[2] - P.r[1]) * suave(0.5, 0.85, f);
      pts.push([x * (1 - 0.1 * f), y, P.z, r * (j === 0 ? 0.55 : 1), f < 0.5 ? 0.62 + 0.4 * f : 0.9]);
    }
    const hw = (t) => { const f = t * (L + 0.022) / L - 0.022 / L, k = P.a / L, a = suave(k - 0.12, k + 0.12, f); return [[H, 1 - a], [H + 1, a]]; };
    m.tubo(pts, D.tubo, hw, (u, v) => uv('pata', u, v * 0.8), { ...op, extra: (u, v) => ({ pelo: 0.0095 * (1 - 0.65 * v) * suave(0, 0.22, v), ex: ex(u * 0.14, v * 0.24) }) });
    // pie: almohada alargada con cuatro dedos
    m.rejilla(D.tubo, 6, (i, j) => {
      const a = (i / D.tubo) * Math.PI * 2, b = (j / 6) * Math.PI, sb = Math.sin(b), zl = -Math.cos(b), dedos = zl > 0 ? 1 + 0.10 * zl * Math.cos(a * 2) * Math.abs(Math.cos(a * 4)) : 1;
      const y = Math.sin(a) * sb * 0.0145;
      return { p: [x * 0.9 + Math.cos(a) * sb * 0.0185 * dedos, 0.0125 + (y < 0 ? y * 0.8 : y * (1.15 - 0.3 * zl)), P.z + 0.012 + zl * 0.030], uv: uv('pata', i / D.tubo, 0.82 + 0.17 * (j / 6)), h: [[H + 2, 1]], pelo: 0.0032, ex: ex((i / D.tubo) * 0.09, j * 0.01) };
    }, { ...op, cierra: true });
  }
  // cola
  const C = COLA_GATO, tot = C.paso * 5, pts = [];
  for (let j = 0; j <= D.tramosCola; j++) { const t = j / D.tramosCola; pts.push([0, C.y, C.z + 0.02 - t * (tot + 0.02), C.r * (1 - 0.35 * t) * Math.sqrt(Math.min(1, (1 - t) * 9 + 0.02))]); }
  m.tubo(pts, D.tubo, (t) => {
    const f = Math.max(0, (t * (tot + 0.02) - 0.02) / C.paso), i = Math.min(4, Math.floor(f)), r = f - i;
    if (r < 0.3 && i > 0) { const k = 0.5 + r / 0.6; return [[HUESOS.cola + i, k], [HUESOS.cola + i - 1, 1 - k]]; }
    if (r > 0.7 && i < 4) { const k = (r - 0.7) / 0.6; return [[HUESOS.cola + i, 1 - k], [HUESOS.cola + i + 1, k]]; }
    return [[HUESOS.cola + i, 1]];
  }, (u, v) => uv('cola', u, v), { ...op, extra: (u, v) => ({ pelo: 0.012, ex: ex(u * 0.1, v * 0.36) }) });
}

function orejas(m, D) {
  const h = [[HUESOS.cabeza, 1]];
  for (const espejo of [false, true]) for (const cara of [0, 1]) m.rejilla(8, 6, (i, j) => {
    const u = (i / 8) * 2 - 1, t = j / 6, ancho = 0.034 * Math.pow(1 - t, 0.66) + 0.0008, a = u * 1.15;
    // cucurucho abierto hacia delante y afuera; la cara interior va un poco hundida
    const lx = Math.sin(a) * ancho, lz = -Math.cos(a) * ancho * 0.62 + (cara ? 0.0022 : 0), ly = -0.014 + t * 0.066;
    const g = 0.42, c = Math.cos(g), s = Math.sin(g);
    return { p: [0.0400 + lx * c + lz * s + ly * 0.34, 0.4155 + ly - Math.abs(u) * 0.003, 0.262 - lx * s * 0.6 + lz * c - ly * 0.05], uv: cara ? uv('oreja', i / 8, 1 - t) : uv('cuerpo', 0.15 + 0.1 * u, 0.62), h, ex: [0, 0, 0, 0.9] };
  }, { espejo, invertir: !!cara });
}

function ojos(m, D) {
  const { x, y, z, r } = OJO_GATO, h = [[HUESOS.cabeza, 1]], n = 24;
  const ex = [0.50, 0.10, 0.86], t1 = [0.86, 0, -0.50], t2 = [-0.05, 0.99, -0.086];
  const en = (px, py, k) => { const c = Math.sqrt(Math.max(0, 1 - px * px - py * py)); return [0, 1, 2].map((q) => [x, y, z][q] + r * k * (ex[q] * c + t1[q] * px + t2[q] * py)); };
  for (const espejo of [false, true]) {
    // globo con contorno almendrado (inclinado: el lado de fuera, más alto)
    m.rejilla(n, 6, (i, j) => {
      const a = (i / n) * Math.PI * 2, t = j / 6, cx = Math.cos(a), sy = Math.sin(a), al = 0.80 - 0.10 * Math.abs(cx);
      const px = cx * t * 0.80, py = sy * t * al * 0.80 + cx * t * 0.12;
      return { p: en(px, py, 1 - 0.06 * t * t * t), uv: uv('ojo', 0.5 + px * 0.56, 0.5 - py * 0.56), h, ex: [0, 0, 0, 0.06] };
    }, { espejo, cierra: true });
    // párpado: reborde oscuro
    m.rejilla(n, 4, (i, j) => {
      const a = (i / n) * Math.PI * 2, g = (j / 4) * Math.PI, cx = Math.cos(a), sy = Math.sin(a), t = 0.97 - Math.cos(g) * 0.09, al = 0.80 - 0.10 * Math.abs(cx);
      return { p: en(cx * t * 0.80, sy * t * al * 0.80 + cx * t * 0.12, 0.95 + Math.sin(g) * 0.07), uv: uv('duro', i / n, 0.1), h, ex: [0, 0, 0, 0.5] };
    }, { espejo, cierra: true });
  }
}

function bigotes(m) {
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) {
    const f = (k % 3) - 1, c = Math.floor(k / 3), l = 0.062 + 0.012 * c, pts = [];
    for (let j = 0; j <= 5; j++) { const t = j / 5; pts.push([s * (0.021 + 0.003 * c + l * t * 0.93), 0.341 + f * 0.0045 + f * t * 0.014 - t * t * 0.016, 0.338 - c * 0.005 - t * t * 0.028, 0.00042 * (1 - t * 0.8)]); }
    m.tubo(pts, 3, HUESOS.cabeza, () => uv('duro', 0.5, 0.95), { extra: () => ({ ex: [0, 0, 0, 0.4] }) });
  }
}

/** Trufa en triángulo redondeado, con aletas, y el surco que baja a la boca. */
function trufa(m) {
  const h = [[HUESOS.cabeza, 1]];
  for (const espejo of [false, true]) m.rejilla(8, 6, (i, j) => {
    const a = (i / 8) * Math.PI, b = (j / 6) * Math.PI * 0.6, sb = Math.sin(b), y = Math.cos(a) * sb;
    return { p: [Math.sin(a) * sb * (0.0088 + 0.0034 * y), 0.3535 + y * (y > 0 ? 0.0046 : 0.0072), 0.3490 + Math.cos(b) * 0.0072 - Math.max(0, y) * 0.0035], uv: uv('duro', 0.5, 0.36), h, ex: [0, 0, 0, 0.38] };
  }, { espejo, invertir: true });
  m.tubo([[0, 0.348, 0.3545, 0.0006], [0, 0.344, 0.3547, 0.0006], [0, 0.3385, 0.3540, 0.0003]], 5, HUESOS.cabeza, () => uv('duro', 0.5, 0.1), { extra: () => ({ ex: [0, 0, 0, 0.7] }) });
}
