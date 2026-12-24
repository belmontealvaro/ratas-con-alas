// Carpinterías que se repiten por instancias: marcos de aluminio con sus hojas,
// alféizar, rejas, balcones de forja y aparatos de aire acondicionado.
// Todas en metros, con el centro del hueco en el origen y la pared en z = 0.
import * as THREE from 'three';
import { Malla } from './geometria.js';

const I = new THREE.Matrix4();
export const FONDO = 0.15;        // lo que se hunde el hueco
export const Z_CRISTAL = -0.125, Z_PERSIANA = -0.095;
export const CAJON = 0.15;        // cajón de persiana, arriba del hueco

/** Tipos de ventana. hojas: vidrios a lo ancho; piedra: color del alféizar. */
export const TIPOS = {
  calle: { w: 1.24, h: 1.62, hojas: 2, marco: '#e9e8e4', piedra: '#cfc7b6', cajon: true },
  patio: { w: 1.2, h: 1.74, hojas: 2, marco: '#ecebe6', piedra: '#b9774f', cajon: true },
  mayores: { w: 1.5, h: 1.66, hojas: 2, marco: '#f1f2f2', piedra: '#d9dadb', cajon: true },
  plaza: { w: 1.15, h: 1.86, hojas: 2, marco: '#ddd5c4', piedra: '#ddd3bf', cajon: true, travesano: 0.42 },
  balconera: { w: 1.15, h: 2.3, hojas: 2, marco: '#ddd5c4', piedra: null, cajon: true, travesano: 0.4, zocalo: 0.45 },
  galeria: { w: 1.7, h: 1.3, hojas: 2, marco: '#ecebe6', piedra: '#b9774f' },
  cinta: { w: 3.0, h: 1.4, hojas: 4, marco: '#40474f', piedra: '#dfe3e6' },
  torre: { w: 1.62, h: 1.74, hojas: 1, marco: '#22272e', piedra: null },
};

function carpinteria({ w, h, hojas, marco, piedra, cajon, travesano, zocalo }) {
  const m = new Malla(), W = w / 2, H = h / 2, g = 0.045, z = -0.105, top = cajon ? H - CAJON : H;
  for (const s of [-1, 1]) m.caja(I, g, h, 0.07, s * (W - g / 2), 0, z, marco, s < 0 ? 'ef' : 'of');
  m.caja(I, w, g, 0.07, 0, -H + g / 2, z, marco, 'af');
  if (cajon) m.caja(I, w, CAJON, 0.07, 0, H - CAJON / 2, z, marco, 'bf');
  else m.caja(I, w, g, 0.07, 0, H - g / 2, z, marco, 'bf');
  // hojas correderas: cada una en su carril
  const util = w - 2 * g, a = util / hojas, p = 0.05, y0 = -H + g, y1 = top - (cajon ? 0 : g), hh = y1 - y0, yc = (y0 + y1) / 2;
  for (let i = 0; i < hojas; i++) {
    const x = -util / 2 + a * (i + 0.5), zz = z - 0.005 - (i % 2) * 0.012, e = hojas > 1 ? 0.012 : 0;
    for (const s of [-1, 1]) m.caja(I, p, hh, 0.03, x + s * (a / 2 - p / 2 + e), yc, zz, marco, 'eof');
    for (const y of [y0 + p / 2, y1 - p / 2]) m.caja(I, a, p, 0.03, x, y, zz, marco, 'abf');
    if (travesano) m.caja(I, a, 0.035, 0.03, x, y1 - hh * travesano, zz, marco, 'abf');
    if (zocalo) { m.caja(I, a, zocalo, 0.022, x, y0 + zocalo / 2, zz, marco, 'af'); m.caja(I, a * 0.62, zocalo * 0.6, 0.034, x, y0 + zocalo / 2, zz, marco, 'eoabf'); }
    if (hojas > 1) m.caja(I, 0.018, 0.13, 0.02, x + (i % 2 ? -1 : 1) * (a / 2 - p / 2), yc - 0.05, zz + 0.025, '#8d9094', 'eoabf');
  }
  if (piedra) {      // alféizar con vuelo, goterón y pendiente
    const v0 = -0.1, v1 = 0.055, x = W + 0.07, y = -H;
    m.moldura(I, -x, x, [[v1 - 0.012, y - 0.045], [v1, y - 0.035], [v1, y - 0.006], [v1 - 0.008, y + 0.002], [v0, y + 0.016]], piedra);
    m.quad(I, [[-x, y - 0.045, 0], [x, y - 0.045, 0], [x, y - 0.045, v1 - 0.012], [-x, y - 0.045, v1 - 0.012]], [0, -1, 0], piedra);
  }
  return m.aGeometria();
}

function reja({ w, h }) {
  const m = new Malla(), c = '#33373a', z = 0.055, W = w / 2 + 0.03, n = Math.round(w / 0.125);
  for (let i = 0; i <= n; i++) m.caja(I, 0.014, h + 0.02, 0.014, -W + (2 * W * i) / n, 0, z, c, 'eofd');
  for (const y of [-h / 2 + 0.04, 0.05, h / 2 - 0.04]) {
    m.caja(I, 2 * W + 0.03, 0.028, 0.01, 0, y, z - 0.01, c, 'abfd');
    for (const s of [-1, 1]) m.caja(I, 0.012, 0.028, z, s * W, y, z / 2, c, 'eoab');
  }
  return m.aGeometria();
}

/** Balcón de forja: losa moldurada, ménsulas, barrotes con anillas. Origen: suelo del balcón, pared en z=0. */
function balcon() {
  const m = new Malla(), c = '#25282a', p = '#d8cfbc', W = 0.7, D = 0.75;
  m.moldura(I, -W - 0.02, W + 0.02, [[0, -0.02], [D - 0.1, -0.02], [D - 0.07, 0.01], [D - 0.04, 0.04], [D, 0.06], [D, 0.115], [D - 0.01, 0.12], [0, 0.12]], p);
  for (const s of [-1, 1]) m.moldura(I, s * 0.45 - 0.05, s * 0.45 + 0.05, [[0, -0.42], [0.06, -0.4], [0.1, -0.26], [0.2, -0.16], [0.46, -0.09], [0.52, -0.02], [0, -0.02]], p);
  const barra = (x, z, alto, t = 0.013) => m.caja(I, t, alto, t, x, 0.12 + alto / 2, z, c, 'eofd');
  const zf = D - 0.03, xs = W - 0.02;
  for (let i = 0; i <= 11; i++) barra(-xs + (2 * xs * i) / 11, zf, 0.82, i % 11 ? 0.013 : 0.022);
  for (const s of [-1, 1]) for (let k = 1; k < 6; k++) barra(s * xs, (zf * k) / 6, 0.82);
  for (const y of [0.18, 0.8]) {
    m.caja(I, 2 * xs, 0.012, 0.016, 0, y, zf, c, 'abfd');
    for (const s of [-1, 1]) m.caja(I, 0.016, 0.012, zf, s * xs, y, zf / 2, c, 'eoab');
  }
  m.caja(I, 2 * xs + 0.05, 0.022, 0.045, 0, 0.965, zf, c, 'eoabfd');
  for (const s of [-1, 1]) m.caja(I, 0.045, 0.022, zf, s * xs, 0.965, zf / 2, c, 'eoab');
  const anilla = new THREE.TorusGeometry(0.036, 0.006, 4, 10);
  for (let i = 0; i < 11; i++) m.geo(new THREE.Matrix4().makeTranslation(-xs + (2 * xs * (i + 0.5)) / 11, 0.865, zf), anilla, c);
  return m.aGeometria();
}

/** Unidad exterior de aire acondicionado, con ménsulas y tubos. Sobresale 0,25 m. */
function aire() {
  const m = new Malla(), b = '#dcdcd6', W = 0.78, H = 0.52, z = 0.14;
  m.caja(I, W, H, 0.22, 0, 0, z, b, 'eoabf');
  const T = (x, y, k) => new THREE.Matrix4().makeTranslation(x, y, k);
  m.geo(T(-0.1, 0, z + 0.111), new THREE.CircleGeometry(0.215, 20), '#2a2d2f');
  for (const r of [0.07, 0.115, 0.16, 0.205]) m.geo(T(-0.1, 0, z + 0.113), new THREE.RingGeometry(r, r + 0.009, 20), '#c9cac5');
  for (let k = 0; k < 4; k++) m.caja(T(-0.1, 0, z + 0.114).multiply(new THREE.Matrix4().makeRotationZ(k * Math.PI / 4)), 0.42, 0.008, 0.004, 0, 0, 0, '#c9cac5', 'f');
  for (let k = 0; k < 7; k++) m.caja(I, 0.17, 0.012, 0.006, 0.27, -0.16 + k * 0.05, z + 0.111, '#a9aaa5', 'abf');
  for (const s of [-0.28, 0.28]) { m.caja(I, 0.035, 0.035, 0.25, s, -H / 2 - 0.02, 0.125, '#8b8e90', 'eoabf'); m.caja(I, 0.035, 0.26, 0.02, s, -H / 2 - 0.13, 0.01, '#8b8e90', 'eobf'); }
  m.tubo(I, [[0.39, -0.14, 0.1], [0.46, -0.15, 0.08], [0.48, -0.02, 0.03], [0.48, 0.34, 0.025], [0.43, 0.4, 0]], 0.02, '#e6e4da');
  m.tubo(I, [[0.36, -0.26, 0.1], [0.38, -0.36, 0.05], [0.38, -0.75, 0.02]], 0.009, '#d8d6cc', 4);
  return m.aGeometria();
}

/** Puerta de madera o metal en un hueco de w × h, con su manilla y bisagras (geometría suelta). */
export function puerta(m, M, w, h, color, { hojas = 1, cristal = false } = {}) {
  const z = -0.1, marco = new THREE.Color(color).multiplyScalar(0.8), claro = new THREE.Color(color).multiplyScalar(1.12);
  for (const s of [-1, 1]) m.caja(M, 0.07, h, 0.1, s * (w / 2 - 0.035), h / 2, z, marco, s < 0 ? 'ef' : 'of');
  m.caja(M, w, 0.07, 0.1, 0, h - 0.035, z, marco, 'bf');
  const a = (w - 0.14) / hojas;
  for (let i = 0; i < hojas; i++) {
    const x = -w / 2 + 0.07 + a * (i + 0.5), lado = i % 2 ? -1 : 1;
    if (cristal) {
      for (const s of [-1, 1]) m.caja(M, 0.09, h - 0.07, 0.04, x + s * (a / 2 - 0.05), (h - 0.07) / 2, z, color, 'eof');
      m.caja(M, a, 0.22, 0.04, x, 0.11, z, color, 'af'); m.caja(M, a, 0.1, 0.04, x, h - 0.12, z, color, 'bf');
    } else {
      m.caja(M, a - 0.008, h - 0.07, 0.04, x, (h - 0.07) / 2, z, color, 'eof');
      const alto = h - 0.35, n = hojas > 1 ? 3 : 2;
      for (let k = 0; k < n; k++) {      // cuarterones: rehundido y tablero
        const y = 0.14 + alto * (k + 0.5) / n;
        m.caja(M, a * 0.7, alto / n - 0.12, 0.006, x, y, z + 0.021, marco, 'eoabf');
        m.caja(M, a * 0.58, alto / n - 0.2, 0.018, x, y, z + 0.024, claro, 'eoabf');
      }
      m.caja(M, a * 0.9, 0.16, 0.004, x, 0.09, z + 0.022, '#8f8b80', 'af');
    }
    const hx = x + lado * (a / 2 - 0.055);
    if (cristal) m.caja(M, 0.025, 0.5, 0.025, hx, 1.1, z + 0.07, '#b9bcbe', 'eoabf');
    else {
      m.caja(M, 0.045, 0.2, 0.008, hx, 1.03, z + 0.024, '#b08d4a', 'eoabf');
      m.caja(M, 0.13, 0.02, 0.02, hx - lado * 0.045, 1.06, z + 0.06, '#c4a05a', 'eoabf');
      m.caja(M, 0.02, 0.02, 0.05, hx, 1.06, z + 0.045, '#c4a05a', 'eoab');
    }
  }
  m.caja(M, w + 0.1, 0.03, 0.2, 0, 0.015, -0.02, '#a8a196', 'eoaf');      // umbral
}

const plano = () => new THREE.PlaneGeometry(1, 1);
/** Hoja de lamas unitaria; las lamas las hace el material (ver persiana.js). */
const hoja = () => { const m = new Malla(); m.caja(I, 1, 1, 1, 0, 0, 0, '#ffffff', 'eoabf'); return m.aGeometria(); };

/** Todas las geometrías que se instancian, por nombre. */
export function crearPiezas() {
  const p = { cristal: plano(), persiana: hoja(), balcon: balcon(), aire: aire(), 'reja-calle': reja(TIPOS.calle) };
  for (const [k, t] of Object.entries(TIPOS)) p[k] = carpinteria(t);
  return p;
}
