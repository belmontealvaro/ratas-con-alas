// Cuerpo de la paloma: una sola piel de la cola a la frente, más ojos, párpados y pico.
import { CUERPO, seccion, puntoEn, vDeS } from './perfil.js';
import { uvEn, ATLAS, HUESO, PATA } from './datos.js';

const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Pesos del cuello: cuerpo → cuello → nuca → cabeza, repartidos a lo largo. */
export function pesosCuello(s) {
  const a = suave(6.6, 9.6, s), b = suave(9.2, 11.6, s), c = suave(11.4, 13.2, s);
  return [[HUESO.cuerpo, 1 - a], [HUESO.cuello, a * (1 - b)], [HUESO.nuca, b * (1 - c)], [HUESO.cabeza, c]];
}

export const OJO = { x: 0.0168, y: 0.3462, z: 0.1335, r: 0.0074 };

export function hazCuerpo(m, D) {
  const N = CUERPO.length - 1, S = [];
  for (let j = 0; j <= D.anillos; j++) S.push((N * j) / D.anillos);
  const [x0, , x1] = ATLAS.cuerpo;
  for (const espejo of [false, true]) {
    m.rejilla(D.gajos, D.anillos, (i, j) => {
      const s = S[j], u = i / D.gajos, sec = seccion(CUERPO, s), p = puntoEn(sec, u * Math.PI);
      // quilla suave en el pecho y cuenca hundida alrededor del ojo
      const dy = p[1] - OJO.y, dz = p[2] - OJO.z, d = Math.hypot(dy, dz);
      p[0] -= 0.0022 * Math.exp(-(d * d) / 0.00009) * (p[0] > 0.01 ? 1 : 0);
      if (u === 0 || u === 1) p[0] = 0;
      return { p, uv: [x0 + (x1 - x0) * (0.004 + u * 0.992), 0.002 + vDeS(s) * 0.996], h: pesosCuello(s), n: u === 0 || u === 1 ? normalCentral(sec, u, s) : undefined };
    }, { espejo, invertir: true });
  }
  ojos(m, D); pico(m, D);
  calzas(m, D);
}
// En la línea media la normal no tiene componente lateral (evita la costura)
function normalCentral(sec, u, s) {
  const a = seccion(CUERPO, s - 0.1), b = seccion(CUERPO, s + 0.1), k = u ? 2 : 0;
  const dz = b[k] - a[k], dy = b[k + 1] - a[k + 1], l = Math.hypot(dz, dy) || 1, sg = u ? -1 : 1;
  return [0, (dz / l) * sg, (-dy / l) * sg];
}

function ojos(m, D) {
  const { x, y, z, r } = OJO, h = [[HUESO.cabeza, 1]], n = D.ojo;
  // eje del ojo: hacia fuera y un poco adelante y arriba
  const e = [0.955, 0.08, 0.285], el = Math.hypot(...e), ex = e.map((c) => c / el);
  const t1 = [-ex[2], 0, ex[0]].map((c) => c / Math.hypot(ex[2], ex[0]));
  const t2 = [ex[1] * t1[2] - ex[2] * t1[1], ex[2] * t1[0] - ex[0] * t1[2], ex[0] * t1[1] - ex[1] * t1[0]];
  const enOjo = (a, c, rr, k = 1) => [0, 1, 2].map((q) => [x, y, z][q] + rr * (ex[q] * Math.cos(c) * k + (t1[q] * Math.cos(a) + t2[q] * Math.sin(a)) * Math.sin(c)));
  for (const espejo of [false, true]) {
    m.rejilla(n, Math.max(3, n >> 2), (i, j) => {
      const a = (i / n) * Math.PI * 2, t = j / Math.max(3, n >> 2), c = t * 1.35;
      return { p: enOjo(a, c, r), uv: uvEn('ojo', 0.5 + Math.cos(a) * t * 0.49, 0.5 - Math.sin(a) * t * 0.49, 0), h };
    }, { espejo, cierra: true, invertir: true });
    if (n < 8) continue;
    // anillo de piel desnuda alrededor del ojo
    m.rejilla(n, 5, (i, j) => {
      const a = (i / n) * Math.PI * 2, g = (j / 5) * Math.PI - 0.3, R = r * 0.99, q = 0.0011;
      const c = 1.0 - Math.cos(g) * 0.11, k = 1 + Math.sin(g) * q / R;
      return { p: enOjo(a, c, R * k), uv: uvEn('parpado', i / n, 0.1 + 0.3 * (j / 5)), h };
    }, { espejo, cierra: true, invertir: true });
    // párpado: casquete guardado dentro de la cabeza que gira para pestañear
    m.rejilla(n >> 1, 4, (i, j) => {
      const a = (i / (n >> 1)) * Math.PI, c = (j / 4) * Math.PI * 0.62;
      const p = enOjo(a + Math.PI, c, r * 1.05);
      return { p, uv: uvEn('parpado', i / (n >> 1), 0.6 + 0.35 * (j / 4)), h: [[HUESO.parpado[espejo ? 1 : 0], 1]] };
    }, { espejo, invertir: true });
  }
}

function pico(m, D) {
  const n = Math.max(4, D.tubo), h = [[HUESO.cabeza, 1]], sup = [], inf = [], M = Math.max(4, D.dedo);
  for (let j = 0; j <= M; j++) {
    const t = j / M, afila = Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.6)));
    // mandíbula superior: recta y con gancho suave en la punta; la inferior, más corta
    sup.push([0, 0.3405 - 0.004 * t - 0.0062 * t * t * t, 0.147 + 0.038 * t, 0.0002 + 0.0046 * afila * (1 - 0.42 * t), 1.02]);
    inf.push([0, 0.3345 - 0.0018 * t, 0.147 + 0.033 * t, 0.0002 + 0.0032 * afila * (1 - 0.4 * t), 1.15]);
  }
  m.tubo(sup, n, HUESO.cabeza, (u, v) => uvEn('pico', u, v * 0.62));
  m.tubo(inf, n, HUESO.cabeza, (u, v) => uvEn('pico', u, 0.66 + v * 0.34));
  // cera: dos lóbulos blancos hinchados sobre la base del pico
  for (const espejo of [false, true]) {
    m.rejilla(n, Math.max(4, n - 2), (i, j) => {
      const a = (i / n) * Math.PI * 2, b = (j / Math.max(4, n - 2)) * Math.PI, sb = Math.sin(b);
      const zl = -Math.cos(b), an = 1 - 0.25 * zl;
      return { p: [0.0026 + Math.cos(a) * sb * 0.0030 * an, 0.3437 + Math.sin(a) * sb * 0.0030 * an - zl * 0.0028, 0.1595 + zl * 0.0088], uv: uvEn('cera', i / n, j / Math.max(4, n - 2)), h };
    }, { espejo, cierra: true });
  }
}

// Calzas: el muslo emplumado que baja del vientre al talón
function calzas(m, D) {
  const n = D.tubo + 4, M = D.gajos > 8 ? 10 : 4;
  for (const lado of [0, 1]) {
    const H = HUESO.pata[lado], x = lado ? -PATA.x : PATA.x;
    // en espacio del hueso de la tibia: origen en la rodilla, baja por -Y
    const pts = [];
    for (let j = 0; j <= M; j++) { const t = j / M; pts.push([0, 0.012 - t * 0.079, 0.002 * Math.sin(t * 3), 0.0052 + 0.0185 * Math.pow(1 - t, 0.85) * Math.min(1, 0.55 + t * 2.4), 0.82]); }
    m.tubo(pts, n, H, (u, v) => [0.5 * (0.62 + 0.3 * Math.abs(u * 2 - 1)), 0.36 - v * 0.12]);
  }
}
