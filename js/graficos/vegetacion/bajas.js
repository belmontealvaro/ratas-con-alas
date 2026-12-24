// Plantas bajas: macetas (arbusto, flor, bola), seto recortado, parterre, hojas secas y hierbajos.
import * as THREE from 'three';
import { seeded } from '../../core/utils.js';
import { Malla, celda, direccion, follaje, v3, CAPA } from './malla.js';

const F = (c, i) => celda(c, [i % 2, Math.floor(i / 2), 2, 2]);
const FLOR = { gazania: [F('f1', 0), F('f1', 1), F('f2', 3)], ursinia: [F('f2', 0)], diente: [F('f2', 1)], rosa: [F('f1', 2), F('f1', 3)], blanca: [F('f2', 2)] };
const ARRIBA = v3(0, 1, 0);

/** Maceta de barro torneada (0,38 de radio, 0,54 de alto) con su plato y su tierra. */
export function tiesto() {
  const m = new Malla(seeded(2));
  const perfil = [[0.0, 0.012], [0.235, 0.012], [0.245, 0.03], [0.27, 0.12], [0.325, 0.40], [0.332, 0.435], [0.368, 0.45], [0.38, 0.465], [0.383, 0.515], [0.374, 0.537], [0.355, 0.542], [0.338, 0.53], [0.33, 0.44]];
  m.geo(new THREE.LatheGeometry(perfil.map(([x, y]) => new THREE.Vector2(x, y)), 32), { capa: CAPA.barro, uvRep: [3, 1], luz: (p) => (Math.hypot(p.x, p.z) < 0.34 && p.y > 0.42 ? 0.55 : 0.72 + 0.4 * Math.min(1, p.y / 0.3)) });
  m.geo(new THREE.LatheGeometry([[0.31, 0], [0.345, 0.062], [0.33, 0.063], [0.305, 0.036], [0.2, 0.036]].map(([x, y]) => new THREE.Vector2(x, y)), 28), { capa: CAPA.barro, uvRep: [3, 0.2], luz: 0.75 });
  const g = new THREE.CircleGeometry(0.334, 20).rotateX(-Math.PI / 2).translate(0, 0.478, 0);
  m.geo(g, { capa: CAPA.tierra, uvRep: [0.6, 0.6], luz: 0.9 });
  return m.fin();
}

function flor(m, p, mira, tam, uv, luz = 0.74) {
  const lado = v3().crossVectors(mira, v3(0.3, 0.1, 1)).normalize();
  m.tarjeta(p.clone().addScaledVector(lado, -tam / 2), lado, mira, { ancho: tam, largo: tam, uv, luz, tr: 0.35, flex: 0.03, flexBase: 0.03, caida: 0.0, filas: 1, normal: (q, o) => o.copy(mira).normalize() });
}

const par = (f) => ({ cerca: f(false), lejos: f(true) });

/** Arbusto de maceta: columna ovalada de 0,5 a 1,9 m. flores: nombre de flor o null. */
export const arbusto = (sem, celdas, flores) => par((lejos) => {
  const m = new Malla(seeded(sem)), centro = v3(0, 1.17, 0);
  const R = (d) => { const e = d.y > 0 ? 0.74 : 0.66, r = 0.47 - 0.1 * d.y; const k = 1 / Math.sqrt((d.x * d.x + d.z * d.z) / (r * r) + (d.y * d.y) / (e * e)); return d.clone().multiplyScalar(k * (1 + 0.1 * Math.sin(d.x * 5 + sem) * Math.sin(d.z * 5 + d.y * 4))); };
  for (let i = 0; i < (lejos ? 2 : 6); i++) { const a = i * 2.4, r = m.azar(0.12, 0.26); m.tubo([v3(Math.cos(a) * 0.05, 0.42, Math.sin(a) * 0.05), v3(Math.cos(a) * r * 0.6, 0.85, Math.sin(a) * r * 0.6), v3(Math.cos(a) * r, 1.4, Math.sin(a) * r)], 0.018, 0.006, { lados: 5, tramos: 3, luz: 0.7, flex1: 0.02 }); }
  follaje(m, { centro, radio: R, celdas, tam: lejos ? 0.5 : 0.31, hueco: 0.32, abajo: 0.6, tr: 0.5, flex: 0.022, filas: lejos ? 1 : 2, salida: 0.7,
    capas: lejos ? [[70, 0.72, 0.95], [16, 0.3, 0.6]] : [[270, 0.84, 1.0], [150, 0.6, 0.82], [50, 0.25, 0.55, 1.2]] });
  if (flores) for (let i = 0; i < (lejos ? 16 : 34); i++) {
    const d = direccion(Math.floor(m.rnd() * 60), 70, 1), r = R(d); if (d.y < -0.6) continue;
    const u = FLOR[flores]; flor(m, centro.clone().addScaledVector(r, m.azar(1.0, 1.1)), d.clone().add(v3(m.azar(-0.4, 0.4), 0.35, m.azar(-0.4, 0.4))), m.azar(0.065, 0.09) * (lejos ? 1.4 : 1), u[Math.floor(m.rnd() * u.length)]);
  }
  return m.fin();
});

/** Arbolito de bola: tallo de 1,5 m y esfera recortada de 0,45 centrada en y = 2,1. */
export const bola = (sem) => par((lejos) => {
  const m = new Malla(seeded(sem)), centro = v3(0, 2.1, 0);
  m.tubo([v3(0, 0.45, 0), v3(0.02, 1.0, -0.012), v3(-0.015, 1.5, 0.015), v3(0, 2.05, 0)], 0.036, 0.024, { lados: lejos ? 5 : 9, tramos: 8, escala: 0.3, luz: (t) => 0.95 - 0.35 * t });
  m.geo(new THREE.SphereGeometry(0.36, lejos ? 10 : 18, lejos ? 7 : 12).translate(0, 2.1, 0), { hoja: celda('seto'), luz: 0.5 });
  follaje(m, { centro, radio: (d) => d.clone().multiplyScalar(0.44), celdas: ['b0', 'b1'], tam: lejos ? 0.32 : 0.2, hueco: 0.4, abajo: 0.6, tr: 0.45, flex: 0.012, filas: 1, caida: 0, salida: 0.45, tono: 1.05, capas: lejos ? [[90, 0.9, 1.0]] : [[420, 0.93, 1.03], [150, 0.8, 0.9]] });
  return m.fin();
});

/** Un metro de seto recortado (0,5 × 0,7) a lo largo de X, con las hojas al ras de la poda. */
export const seto = () => par((lejos) => {
  const m = new Malla(seeded(17)), H = 0.7, D = 0.5, c = celda('seto');
  m.geo(new THREE.BoxGeometry(1, H - 0.06, D - 0.08).translate(0, (H - 0.06) / 2, 0), { hoja: c, luz: (p) => (p.y < 0.1 ? 0.15 : 0.32) });
  const n = lejos ? 80 : 460, tam = lejos ? 0.3 : 0.15;
  for (let i = 0; i < n; i++) {
    const q = m.rnd() * (H * 2 + D), x = m.azar(-0.5, 0.5); let p, nor;
    if (q < D) { p = v3(x, H - 0.02, q - D / 2); nor = v3(0, 1, 0); } else { const s = m.rnd() < 0.5 ? -1 : 1; p = v3(x, m.azar(0.05, H - 0.02), s * (D / 2 - 0.02)); nor = v3(0, 0.12, s); }
    const crece = v3(m.azar(-1, 1), m.azar(-0.6, 1), m.azar(-1, 1)).normalize().addScaledVector(nor, m.azar(0, 0.3) - 0.35 * nor.y), cara = nor.clone().add(v3(m.azar(-0.4, 0.4), m.azar(-0.3, 0.4), m.azar(-0.4, 0.4)));
    const L = tam * m.azar(0.75, 1.15), luz = m.azar(0.95, 1.35) * (0.6 + 0.5 * p.y / H);
    m.tarjeta(p.addScaledVector(crece.normalize(), -L * 0.5), crece, cara, { ancho: L, largo: L, uv: celda(m.rnd() < 0.5 ? 'b0' : 'b1'), luz, flex: 0.006, tr: 0.35, filas: 1, caida: 0, normal: (_, o) => o.copy(nor) });
  }
  return m.fin();
});

/** Flores del parterre de la plaza: gazanias, vincas y margaritas, plantadas a manchas. */
export function parterre(r, { detalle = 1 } = {}) {
  const m = new Malla(seeded(29)), tipos = Object.keys(FLOR), Y = 0.385, n = Math.round(150 * detalle);
  m.geo(new THREE.CircleGeometry(r - 0.2, 32).rotateX(-Math.PI / 2).translate(0, Y + 0.004, 0), { capa: CAPA.tierra, uvRep: [3, 3], luz: 0.95 });
  for (let i = 0; i < n; i++) {
    const d = Math.sqrt((i + 0.5) / n) * (r - 0.36), a = i * 2.39996, p = v3(Math.cos(a) * d, Y, Math.sin(a) * d);
    const tipo = tipos[Math.floor((Math.sin(p.x * 1.5 + 1) + Math.cos(p.z * 1.7) + 2) * 1.249 + m.rnd() * 0.5) % 5], alto = m.azar(0.2, 0.3) + 0.08 * (1 - d / r);
    const vinca = tipo === 'rosa' || tipo === 'blanca', uv = celda(vinca ? 'vinca' : tipo === 'diente' ? 'w0' : 'fol'), g0 = m.rnd() * 3;
    for (let k = 0; k < 4; k++) {
      const g = g0 + k * 0.785, cara = v3(Math.cos(g), 0.15, Math.sin(g)), w = alto * 1.15;
      m.tarjeta(p.clone().add(v3(m.azar(-0.05, 0.05), -0.02, m.azar(-0.05, 0.05))), v3(m.azar(-0.25, 0.25), 1, m.azar(-0.25, 0.25)), cara, { ancho: w, largo: alto * (vinca ? 1.05 : 0.9), uv, luz: m.azar(0.85, 1.15), flex: 0.012, tr: 0.45, caida: 0.15, normal: (q, o) => o.copy(q).sub(p).add(v3(0, 0.12, 0)).normalize() });
    }
    const us = FLOR[tipo];
    for (let k = 0; k < (vinca ? 6 : 4); k++) {
      const q = p.clone().add(v3(m.azar(-0.14, 0.14), alto * m.azar(0.85, 1.25), m.azar(-0.14, 0.14)));
      if (!vinca) m.tubo([p.clone().lerp(q, 0.2), q], 0.0035, 0.003, { lados: 3, tramos: 1, capa: CAPA.piedra, luz: [0.5, 0.68, 0.24], flex1: 0.02 });
      flor(m, q, v3(m.azar(-0.9, 0.9), 1, m.azar(-0.9, 0.9)), (tipo === 'diente' ? 0.05 : 0.075) * m.azar(0.85, 1.2), us[Math.floor(m.rnd() * us.length)]);
    }
  }
  return m.fin();
}

/** Hoja seca caída (unos 7 cm), abarquillada. i: cuál de las cuatro fotos. */
export function hojaSeca() {
  const m = new Malla(seeded(5));
  m.tarjeta(v3(0, 0.006, -0.035), v3(0, 0.12, 1), v3(0.12, 1, 0), { ancho: 0.075, largo: 0.075, uv: F('seca', 1), luz: 0.85, tr: 0.1, flex: 0, caida: -0.12, normal: (_, o) => o.copy(ARRIBA) });
  m.tarjeta(v3(0.16, 0.006, 0.05), v3(0.8, 0.1, 0.5), v3(0, 1, 0.1), { ancho: 0.06, largo: 0.06, uv: F('seca', 2), luz: 0.8, tr: 0.1, flex: 0, caida: -0.15, normal: (_, o) => o.copy(ARRIBA) });
  m.tarjeta(v3(-0.13, 0.006, 0.12), v3(-0.3, 0.14, 0.8), v3(0.1, 1, 0), { ancho: 0.065, largo: 0.065, uv: F('seca', 0), luz: 0.7, tr: 0.1, flex: 0, caida: -0.1, normal: (_, o) => o.copy(ARRIBA) });
  return m.fin();
}

/** Hierbajo de junta: diente de león con briznas (unos 15 cm). */
export function hierbajo(sem) {
  const m = new Malla(seeded(sem));
  for (let k = 0; k < 5; k++) {
    const g = k * 1.257 + m.rnd(), cara = v3(Math.cos(g), 0.3, Math.sin(g)), hierba = k > 2;
    m.tarjeta(v3(m.azar(-0.02, 0.02), -0.008, m.azar(-0.02, 0.02)), v3(-Math.cos(g) * 0.5, 1, -Math.sin(g) * 0.5), cara, { ancho: hierba ? 0.13 : 0.17, largo: hierba ? 0.17 : 0.12, uv: celda(hierba ? 'h0' : 'w0'), luz: m.azar(0.85, 1.1), flex: 0.008, tr: 0.45, caida: 0.35, normal: (q, o) => o.copy(q).add(v3(0, 0.08, 0)).normalize() });
  }
  return m.fin();
}
