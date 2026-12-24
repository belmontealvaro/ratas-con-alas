// Datos de las palomas realistas: colores por variante, detalle por distancia,
// reparto del atlas de texturas y colocación de cada pluma (abierta y plegada).
import { PIGEON_VARIANTS } from '../../entities/PigeonModel.js';

// dibujo: liso | barras | ajedrez | pio (cada pluma blanca o gris) · iris: fuerza de la iridiscencia
const BASE = {
  cabeza: '#59626e', cuello: '#474f5a', pecho: '#6b7480', vientre: '#97a0aa', dorso: '#a0a8b2', rabadilla: '#d3d7db',
  ala: '#a3abb5', barra: '#23262b', remera: '#717984', punta: '#2c2f35', cola: '#7d8590', banda: '#212429', bajo: '#d9dde1',
  pico: '#34343a', pata: '#b4433f', iris: 1, dibujo: 'barras', ojo: '#e0661c',
};
export const PLUMAJES = {
  bluebar: BASE,
  checker: { ...BASE, cabeza: '#4b535f', cuello: '#3b424c', pecho: '#5a636f', vientre: '#78818d', dorso: '#7c8591', rabadilla: '#aab1b9', ala: '#8d96a2', barra: '#282b31', remera: '#4e555f', punta: '#222429', cola: '#646c77', dibujo: 'ajedrez' },
  white: { ...BASE, cabeza: '#eeece6', cuello: '#ebe9e3', pecho: '#efede8', vientre: '#f1f0ec', dorso: '#f0efeb', rabadilla: '#f3f2ee', ala: '#f1f0ec', barra: '#eceae5', remera: '#efeeea', punta: '#e6e4de', cola: '#efeeea', banda: '#eae8e2', bajo: '#f4f3f0', pico: '#c9a99a', pata: '#c8524a', iris: 0.1, dibujo: 'liso', ojo: '#7a2f16' },
  red: { ...BASE, cabeza: '#8f6152', cuello: '#7e4a3d', pecho: '#94695a', vientre: '#b9a39a', dorso: '#c2aca2', rabadilla: '#d9cfc8', ala: '#c4aea4', barra: '#7b4131', remera: '#ad958b', punta: '#9b8278', cola: '#c0b0a8', banda: '#a8968d', bajo: '#e2dad5', pico: '#6d5a54', iris: 0.55 },
  black: { ...BASE, cabeza: '#2d3036', cuello: '#24272c', pecho: '#303339', vientre: '#3a3d43', dorso: '#33363c', rabadilla: '#3a3e45', ala: '#34373e', barra: '#26282d', remera: '#2e3137', punta: '#1f2125', cola: '#2f3238', banda: '#1c1e21', bajo: '#6a6e75', pico: '#222226', dibujo: 'liso', iris: 1.1 },
  pied: { ...BASE, cabeza: '#e4e3de', cuello: '#5b636e', pecho: '#a9afb6', vientre: '#ecebe7', dorso: '#d5d8da', rabadilla: '#ecebe7', ala: '#d9dbdc', remera: '#e4e4e0', punta: '#7b8088', cola: '#767e89', bajo: '#eceded', iris: 0.85, dibujo: 'pio' },
};
export const varianteDe = (v) => (typeof v === 'string' ? v : Object.keys(PIGEON_VARIANTS).find((k) => PIGEON_VARIANTS[k] === v)) || 'bluebar';

// Detalle de malla: anillos y gajos del cuerpo, [ancho,largo] de las plumas, etc.
export const DETALLE = {
  heroe: { anillos: 110, gajos: 28, pluma: [4, 12], brazo: [18, 7], tubo: 10, dedo: 14, ojo: 20, coberteras: true },
  cerca: { anillos: 46, gajos: 11, pluma: [2, 5], brazo: [9, 4], tubo: 6, dedo: 6, ojo: 10, coberteras: true },
  lejos: { anillos: 20, gajos: 6, pluma: [2, 2], brazo: [5, 2], tubo: 4, dedo: 2, ojo: 5, coberteras: false },
};
export const DIST_LEJOS = 9;        // m: a partir de aquí, malla «lejos»

// Atlas (0..1, y hacia abajo): [x0,y0,x1,y1]
const f1 = (i) => [0.5 + i / 12, 0, 0.5 + (i + 1) / 12, 0.3125], f2 = (i) => [0.5 + i / 12, 0.3125, 0.5 + (i + 1) / 12, 0.5];
export const ATLAS = {
  cuerpo: [0, 0, 0.5, 1],
  priInt: f1(0), priExt: f1(1), sec: f1(2), ter: f1(3), colaInt: f1(4), colaExt: f1(5),
  mayA: f2(0), mayB: f2(1), medA: f2(2), medB: f2(3), cobPri: f2(4), escap: f2(5),
  brazo: [0.5, 0.5, 1, 0.72], bajo: [0.5, 0.72, 1, 0.86],
  ojo: [0.5, 0.86, 0.64, 1], pata: [0.64, 0.86, 0.76, 1], pico: [0.76, 0.86, 0.84, 1], cera: [0.84, 0.86, 0.9, 1], parpado: [0.9, 0.86, 0.95, 1], una: [0.95, 0.86, 1, 1],
};
export const uvEn = (celda, u, v, m = 0.02) => { const c = ATLAS[celda]; return [c[0] + (c[2] - c[0]) * (m + u * (1 - 2 * m)), c[1] + (c[3] - c[1]) * (m + v * (1 - 2 * m))]; };

// ---------- Brazo en el plano del ala (x hacia fuera, z hacia delante) ----------
export const BRAZO = { hombro: [0.05, 0.236, 0.036], codo: [0.062, -0.026], muneca: [0.150, 0.024], mano: [0.215, 0.012] };
const mezcla = (a, b, t) => a + (b - a) * t, G = Math.PI / 180;
const enTramo = (a, b, t) => [mezcla(a[0], b[0], t), mezcla(a[1], b[1], t)];

// Cada pluma: raíz abierta, ángulo beta (0 = atrás, + = hacia fuera), medidas, tramo del
// brazo (0 húmero, 1 cúbito, 2 mano), altura, celda, y plegada { s0,a0 → s1,a1, sep }
export function plumasAla(conCoberteras) {
  const { codo, muneca, mano } = BRAZO, L = [];
  for (let k = 0; k < 10; k++) {
    const t = k / 9, r = enTramo(muneca, mano, t);
    L.push({ tipo: 'primaria', orden: t, x: r[0], z: r[1] - 0.004, beta: (20 + 62 * Math.pow(t, 0.9)) * G, largo: [0.118, 0.126, 0.134, 0.143, 0.153, 0.163, 0.172, 0.178, 0.178, 0.170][k], ancho: mezcla(0.034, 0.025, t), tramo: 2, alto: 0.0012 - k * 0.0005, celda: k > 6 ? 'priExt' : 'priInt', punta: mezcla(0.7, 0.35, t),
      pl: { s0: mezcla(5, 3.3, t), a0: 1.62, s1: mezcla(2.55, 0.2, t), a1: mezcla(1.28, 0.62, t), sep: 0.0008 + (9 - k) * 0.00035 } });
  }
  const secundaria = (q) => (q < 0.72 ? enTramo(muneca, codo, q / 0.72) : enTramo(codo, [0.006, 0.0], (q - 0.72) / 0.28));
  for (let k = 0; k < 13; k++) {
    const q = k / 12, r = secundaria(q);
    L.push({ tipo: 'secundaria', orden: 1 - q, x: r[0], z: r[1] - 0.004, beta: mezcla(16, -5, q) * G, largo: mezcla(0.118, 0.104, q), ancho: mezcla(0.034, 0.038, q), tramo: q < 0.72 ? 1 : 0, alto: 0.0016 + k * 0.0004, celda: k > 9 ? 'ter' : 'sec', punta: 0.85,
      pl: { s0: mezcla(5.3, 4.7, q), a0: mezcla(1.95, 0.62, q), s1: mezcla(3.15, 2.05, Math.pow(q, 0.8)), a1: mezcla(1.62, 0.42, q), sep: 0.0048 + k * 0.00035 } });
  }
  if (!conCoberteras) return L;
  for (let k = 0; k < 9; k++) {
    const t = k / 8, r = enTramo(muneca, mano, t);
    L.push({ tipo: 'cobPrimaria', orden: t, x: r[0], z: r[1] + 0.004, beta: (20 + 60 * t) * G, largo: mezcla(0.055, 0.06, t), ancho: 0.021, tramo: 2, alto: 0.0042 - k * 0.0003, celda: 'cobPri', punta: 0.7,
      pl: { s0: mezcla(5.9, 5.4, t), a0: 1.75, s1: mezcla(4.6, 3.9, t), a1: 1.62, sep: 0.002 } });
  }
  for (let k = 0; k < 13; k++) {
    const q = k / 12, r = secundaria(q);
    L.push({ tipo: 'mayor', orden: 1 - q, x: r[0], z: r[1] + 0.008, beta: mezcla(14, -5, q) * G, largo: 0.064, ancho: 0.028, tramo: q < 0.72 ? 1 : 0, alto: 0.0062 + k * 0.0003, celda: k % 2 ? 'mayA' : 'mayB', punta: 0.95,
      pl: { s0: mezcla(6.35, 5.7, q), a0: mezcla(1.95, 0.6, q), s1: mezcla(4.5, 3.75, q), a1: mezcla(1.8, 0.46, q), sep: 0.0086 + k * 0.0002 } });
  }
  for (let k = 0; k < 13; k++) {
    const q = k / 12, r = secundaria(q);
    L.push({ tipo: 'mediana', orden: 1 - q, x: r[0], z: r[1] + 0.016, beta: mezcla(12, -5, q) * G, largo: 0.046, ancho: 0.027, tramo: q < 0.72 ? 1 : 0, alto: 0.0092 + k * 0.0002, celda: k % 2 ? 'medA' : 'medB', punta: 1,
      pl: { s0: mezcla(7.0, 6.3, q), a0: mezcla(1.92, 0.58, q), s1: mezcla(5.4, 4.7, q), a1: mezcla(1.84, 0.48, q), sep: 0.0106 + k * 0.0002 } });
  }
  return L;
}
// Timoneras de media cola (de la central a la exterior)
export const TIMONERAS = [0, 1, 2, 3, 4, 5].map((k) => ({ k, largo: 0.148 - k * 0.0016, ancho: 0.029 - k * 0.0006, celda: k === 5 ? 'colaExt' : 'colaInt' }));
export const COLA = { y: 0.1475, z: -0.158, caida: 0.32 };

// ---------- Patas ----------
export const PATA = { x: 0.027, rodilla: [0.122, 0.020], tibia: 0.071, tarso: 0.052, pie: [0.0065, 0.024] };

// ---------- Huesos ----------
export const HUESO = { cuerpo: 0, cuello: 1, nuca: 2, cabeza: 3, parpado: [4, 5], cola: [6, 12], pata: [18, 22], alas: 26 };
export const HUESOS_BRAZO = 3;      // húmero, cúbito y mano; detrás van las plumas
