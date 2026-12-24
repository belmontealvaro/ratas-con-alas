// Tarsos, dedos y uñas. Huesos por pata: 0 tibia, 1 tarso, 2 pie, 3 dedos (se cierran al volar).
// Todo en espacio local de su hueso: el tarso baja por -Y desde el talón; el pie mira a +Z.
import { uvEn, HUESO, PATA } from './datos.js';

const DEDOS = [[0, 0.040, 1], [0.62, 0.031, 0.92], [-0.62, 0.031, 0.92], [Math.PI, 0.018, 0.85]];

export function hazPatas(m, D) {
  for (const lado of [0, 1]) {
    const H = HUESO.pata[lado], n = D.tubo, T = PATA.tarso, pts = [];
    for (let j = 0; j <= D.dedo; j++) {
      const t = j / D.dedo, nudo = 0.0016 * Math.exp(-t * t * 90) + 0.0011 * Math.exp(-(1 - t) * (1 - t) * 70);
      pts.push([0, 0.002 - t * T, 0, 0.0036 + nudo, 0.86]);
    }
    m.tubo(pts, n, H + 1, (u, v) => uvEn('pata', u, v * 0.55));
    for (const [ang, largo, g] of DEDOS) {
      const s = Math.sin(ang), c = Math.cos(ang), q = [], M = D.dedo;
      for (let j = 0; j <= M; j++) {
        const t = j / M, falange = 1 + 0.16 * Math.cos(t * Math.PI * 6), r = 0.0031 * g * (1 - 0.32 * t) * falange;
        const alto = -PATA.pie[0] + r * 0.9 + 0.0062 * Math.pow(1 - t, 3) + 0.0018 * Math.sin(t * Math.PI);
        q.push([s * largo * t, alto, c * largo * t, r]);
      }
      const pesos = (t) => (ang > 3 ? [[H + 2, 0.4], [H + 3, 0.6]] : [[H + 2, 1 - Math.min(1, t * 2.5)], [H + 3, Math.min(1, t * 2.5)]]);
      m.tubo(q, n, pesos, (u, v) => uvEn('pata', u, 0.6 + v * 0.4));
      if (D.dedo < 4) continue;
      const fin = q[M], una = [];
      for (let j = 0; j <= 5; j++) { const t = j / 5; una.push([fin[0] + s * 0.0088 * t, fin[1] + 0.0016 * Math.sin(t * 2.4) - 0.0034 * t * t, fin[2] + c * 0.0088 * t, 0.0021 * g * (1 - t) + 0.0002]); }
      m.tubo(una, Math.max(4, n >> 1), H + 3, (u, v) => uvEn('una', u, v));
    }
  }
}
