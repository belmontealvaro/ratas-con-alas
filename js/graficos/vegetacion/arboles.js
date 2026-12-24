// Naranjo de calle: tronco, ramas en tres órdenes y copa redondeada de ramitas.
// Medidas en unidades «s = 1» del árbol clásico: tronco de 3,2 m y copa hasta COPA_ALTA.
import * as THREE from 'three';
import { seeded } from '../../core/utils.js';
import { Malla, follaje, v3, CAPA } from './malla.js';

export const TRONCO = 3.2, COPA_ALTA = 5.7;
const CENTRO = v3(0, 4.12, 0), RADIO_H = 1.95, RADIO_V = 1.36, EXPONENTE = 2.5;

/** Borde de la copa: superelipsoide con bultos, algo plano por arriba (ahí se posan). */
function borde(sem) {
  const f = [sem * 1.7, sem * 2.9, sem * 4.1];
  return (d) => {
    const k = Math.pow(Math.pow(Math.hypot(d.x, d.z) / RADIO_H, EXPONENTE) + Math.pow(Math.abs(d.y) / RADIO_V, EXPONENTE), -1 / EXPONENTE);
    const b = 1 + (0.12 - 0.08 * Math.max(0, d.y)) * Math.sin(d.x * 2.6 + f[0]) * Math.sin(d.z * 2.3 + f[1]) + (d.y > 0.8 ? 0 : 0.09 * Math.sin(d.x * 6 + d.y * 5 + f[2]) * Math.sin(d.z * 5.3 + f[0]));
    return d.clone().multiplyScalar(k * b);
  };
}

function tronco(m, lados, tramos) {
  const q = m.azar(-0.05, 0.05), w = m.azar(-0.05, 0.05);
  return m.tubo([v3(0, -0.05, 0), v3(q, 1.1, w), v3(-q * 0.6, 2.2, -w * 0.5), v3(0, 3.25, 0)],
    (t) => 0.165 + 0.07 * Math.exp(-t * 9) + 0.02 * Math.sin(t * 9 + q * 40) + 0.03 * Math.max(0, t - 0.85) * 6, 0, { lados, tramos, escala: 0.62, luz: (t) => 1.7 - 0.8 * t });
}

function ramas(m, R) {
  const n1 = 5, giro = m.rnd() * 6;
  for (let i = 0; i < n1; i++) {
    const a = giro + (i / n1) * 6.283 + m.azar(-0.3, 0.3), e = m.azar(0.45, 1.1), d = v3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    const p0 = v3(0, m.azar(2.75, 3.15), 0), p2 = CENTRO.clone().addScaledVector(R(d), 0.62), p1 = p0.clone().lerp(p2, 0.5).add(v3(m.azar(-0.12, 0.12), 0.1, m.azar(-0.12, 0.12)));
    const c1 = m.tubo([p0, p1, p2], 0.085, 0.035, { lados: 6, tramos: 4, luz: 0.85 });
    for (let j = 0; j < 4; j++) {
      const q0 = c1.getPoint(0.35 + j * 0.2), d2 = q0.clone().sub(CENTRO).normalize().add(v3(m.azar(-0.9, 0.9), m.azar(-0.5, 0.9), m.azar(-0.9, 0.9))).normalize();
      const q2 = CENTRO.clone().addScaledVector(R(d2), 0.8), q1 = q0.clone().lerp(q2, 0.5).add(v3(m.azar(-0.1, 0.1), m.azar(-0.05, 0.1), m.azar(-0.1, 0.1)));
      const c2 = m.tubo([q0, q1, q2], 0.036, 0.014, { lados: 5, tramos: 3, luz: 0.75, flex1: 0.02 });
      for (let k = 0; k < 3; k++) {
        const s0 = c2.getPoint(0.4 + k * 0.28), s1 = s0.clone().add(v3(m.azar(-0.4, 0.4), m.azar(0, 0.4), m.azar(-0.4, 0.4)));
        m.tubo([s0, s1], 0.013, 0.005, { lados: 3, tramos: 1, luz: 0.5, flex0: 0.015, flex1: 0.04 });
      }
    }
  }
}

function naranjas(m, R, n) {
  for (let i = 0; i < n; i++) {
    const a = m.rnd() * 6.283, e = m.azar(-0.9, 0.5), d = v3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    const p = CENTRO.clone().addScaledVector(R(d), m.azar(0.9, 1.0)), r = m.azar(0.036, 0.044), k = m.azar(0.85, 1.15);
    const g = new THREE.SphereGeometry(r, 8, 6).translate(p.x, p.y, p.z);
    m.geo(g, { capa: CAPA.barro, luz: [1.9 * k, 2.0 * k, 0.15], flex: 0.05 });
  }
}

/** { cerca, lejos } de una variante. */
export function naranjo(sem, { fruta = 0, celdas, detalle = 1 }) {
  const R = borde(sem), c = new Malla(seeded(sem)), l = new Malla(seeded(sem));
  tronco(c, 12, 12); ramas(c, R); if (fruta) naranjas(c, R, fruta);
  const q = (n) => Math.round(n * detalle);
  follaje(c, { centro: CENTRO, radio: R, celdas, tam: 0.56, tono: 1.15, hueco: 0.62, abajo: 0.7, flex: 0.06, tr: 0.55, capas: [[q(560), 0.88, 1.02], [q(300), 0.68, 0.86, 1.1], [q(90), 0.4, 0.62, 1.3], [q(60), 1.0, 1.06, 0.8]] });
  tronco(l, 6, 4);
  follaje(l, { centro: CENTRO, radio: R, celdas: ['l0', 'l1'], tam: 1.12, tono: 1.15, hueco: 0.62, abajo: 0.7, flex: 0.06, tr: 0.55, filas: 1, caida: 0, capas: [[190, 0.8, 0.95], [40, 0.4, 0.6]] });
  return { cerca: c.fin(), lejos: l.fin() };
}

/** Rama horizontal donde se posan (1,8 m a lo largo de X, centrada). */
export function ramaPosadero() {
  const m = new Malla(seeded(9));
  m.tubo([v3(-0.92, 0.0, 0.02), v3(-0.4, -0.02, -0.02), v3(0, -0.03, 0), v3(0.45, -0.015, 0.02), v3(0.92, 0.01, -0.02)], (t) => 0.026 + 0.04 * Math.sin(Math.PI * t), 0, { lados: 7, tramos: 10, luz: 0.95 });
  return m.fin();
}

/** Alcorque cuadrado: bordillo de piedra y tierra. */
export function alcorque() {
  const m = new Malla(seeded(3)), L = 0.7, w = 0.09;
  const caja = (sx, sy, sz, x, y, z, o) => m.geo(new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z), o);
  for (const s of [-1, 1]) {
    caja(L * 2, 0.05, w, 0, 0.012, s * (L - w / 2), { capa: CAPA.piedra, uvRep: [1.4, 0.1], luz: 0.75 });
    caja(w, 0.05, L * 2 - w * 2, s * (L - w / 2), 0.012, 0, { capa: CAPA.piedra, uvRep: [0.1, 1.4], luz: 0.75 });
  }
  const g = new THREE.PlaneGeometry(L * 2 - w * 2, L * 2 - w * 2, 6, 6).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.016 + 0.05 * Math.exp(-5 * Math.hypot(p.getX(i), p.getZ(i))));
  g.computeVertexNormals(); m.geo(g, { capa: CAPA.tierra, luz: 1.1 });
  return m.fin();
}
