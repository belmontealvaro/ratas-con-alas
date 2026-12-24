// Palmeras: hojas pinnadas arqueadas hechas de foliolos de verdad (cada foliolo, una brizna fotográfica).
import * as THREE from 'three';
import { seeded } from '../../core/utils.js';
import { Malla, celda, v3, CAPA } from './malla.js';

const ANILLOS = 74;   // cicatrices del tronco (una cada 9 cm)
const FOLIOLOS = [0, 1, 2, 3].map((i) => celda('palma', [i, 0, 4, 1]));

/** Una hoja: raquis curvo y foliolos a ambos lados. e0: elevación al nacer; arco: cuánto cae la punta. */
function hoja(m, base, giro, e0, largo, { arco, pares, foliolo, ancho, color, flex, tramos = 8, filas = 2, caida = 0.5 }) {
  const ps = [], N = 7; let p = base.clone();
  for (let i = 0; i <= N; i++) {
    ps.push(p.clone());
    const e = e0 - arco * Math.pow((i + 0.5) / N, 1.3), r = Math.cos(e) * largo / N;
    p = p.clone().add(v3(Math.sin(giro) * r, Math.sin(e) * largo / N, Math.cos(giro) * r));
  }
  const verde = [0.9, 1.0, 0.55], cu = m.tubo(ps, 0.0085 * largo + 0.0015, 0.003, { lados: 4, tramos, capa: CAPA.piedra, luz: () => [color * verde[0] * 0.55, color * verde[1] * 0.6, color * verde[2] * 0.5], flex1: flex });
  const lado = v3(Math.cos(giro), 0, -Math.sin(giro)), d = v3(), arriba = v3();
  for (let i = 0; i < pares; i++) for (const s of [-1, 1]) {
    const t = 0.17 + 0.82 * (i + 0.5 + s * 0.12) / pares; cu.getPoint(t, p); cu.getTangent(t, d); arriba.crossVectors(d, lado).normalize(); if (arriba.y < 0 && e0 > 0) arriba.negate();
    const perfil = Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.8)), 0.7), L = foliolo * perfil * m.azar(0.88, 1.1);
    const crece = lado.clone().multiplyScalar(s).addScaledVector(d, 0.45 + t * 0.7).addScaledVector(arriba, 0.42 + m.azar(-0.12, 0.12)).normalize();
    const luz = color * m.azar(0.82, 1.12) * (0.72 + 0.28 * t);
    m.tarjeta(p, crece, arriba.clone().addScaledVector(d, 0.2), { ancho: ancho * (0.45 + 0.55 * perfil), largo: L, uv: FOLIOLOS[Math.floor(m.rnd() * 4)], luz, flexBase: flex * t, flex: flex * t + flex * 0.25, tr: 0.55, caida: caida * m.azar(0.6, 1.3), filas,
      normal: (q, o) => o.copy(arriba).addScaledVector(lado, s * 0.35).normalize() });
  }
}

/** Palmera de calle de altura `alto` (la clásica mide 6,5 y sus hojas 2,6). */
export function palmera(sem, alto = 6.5) {
  const hacer = (lejos) => {
    const m = new Malla(seeded(sem)), c = v3(0, alto - 0.05, 0);
    // tronco con anillos: las cicatrices de las hojas viejas
    m.tubo([v3(0, -0.05, 0), v3(0.03, alto * 0.35, 0), v3(-0.02, alto * 0.7, 0.02), c],
      (t) => 0.205 + 0.075 * Math.exp(-t * 14) + (lejos ? 0 : 0.016 * (Math.round(t * ANILLOS * 2) % 2)) + 0.055 * Math.exp(-Math.pow((t - 0.96) / 0.05, 2)), 0,
      { lados: lejos ? 7 : 14, tramos: lejos ? 6 : ANILLOS * 2, capa: CAPA.palmera, escala: 0.8, luz: (t) => (1.5 - 0.6 * t * t) * (lejos || Math.round(t * ANILLOS * 2) % 2 ? 1 : 0.6) });
    const n = 34;
    for (let i = 0; i < n; i++) {
      const t = i / n, a = i * 2.39996, e = 1.35 - 1.85 * Math.pow(t, 0.85), seca = i >= n - 5;
      hoja(m, c.clone().add(v3(Math.sin(a) * 0.12, 0.18 - t * 0.3, Math.cos(a) * 0.12)), a, e, (seca ? 2.0 : 2.75) * m.azar(0.9, 1.08), {
        arco: 1.25 + 0.35 * (1 - t), pares: lejos ? 11 : 30, foliolo: 0.62, ancho: lejos ? 0.16 : 0.062, flex: 0.13, tramos: lejos ? 3 : 7, filas: lejos ? 1 : 2,
        color: seca ? 1.5 : 1.15 - 0.4 * t });
    }
    if (!lejos) for (let i = 0; i < 26; i++) {     // tocones de hoja bajo la copa
      const a = i * 2.39996, y = alto - 0.28 - i * 0.022, p = v3(Math.sin(a) * 0.2, y, Math.cos(a) * 0.2);
      m.tubo([p, v3(Math.sin(a) * 0.36, y + 0.17, Math.cos(a) * 0.36)], 0.04, 0.022, { lados: 4, tramos: 1, capa: CAPA.palmera, luz: 0.85, tapa: true });
    }
    return m.fin();
  };
  return { cerca: hacer(false), lejos: hacer(true) };
}

/** Palmera de interior (kentia) que sale de la maceta en y = 0,5 y abre unos 1,1 m. */
export function kentia(sem) {
  const hacer = (lejos) => {
    const m = new Malla(seeded(sem)), n = 17;
    for (let i = 0; i < n; i++) {
      const t = i / n, a = i * 2.39996 + m.azar(-0.2, 0.2), e = 1.47 - 0.7 * t;
      hoja(m, v3(Math.sin(a) * 0.05, 0.46, Math.cos(a) * 0.05), a, e, m.azar(1.05, 1.35), { arco: 0.75 + 0.45 * t, pares: lejos ? 7 : 18, foliolo: 0.4, ancho: lejos ? 0.1 : 0.058, flex: 0.045, tramos: lejos ? 3 : 7, filas: lejos ? 1 : 2, color: 1.25 - 0.35 * t, caida: 0.45 });
    }
    return m.fin();
  };
  return { cerca: hacer(false), lejos: hacer(true) };
}
