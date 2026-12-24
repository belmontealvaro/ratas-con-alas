// Edificios de la plaza: viviendas con balcones, contraventanas y cornisa
// moldurada, y plantas bajas con comercio, portal y rótulo con volumen.
import * as THREE from 'three';
import { seeded } from '../../core/utils.js';

const PIEDRA = '#d9cfbb', GRANITO = '#8d877e';
const NOMBRES = ['BAR', 'PANADERÍA', 'FARMACIA', 'ULTRAMARINOS', 'PELUQUERÍA', 'CAFÉ', 'ESTANCO', 'FRUTERÍA'];
const TONOS = ['#6f2b25', '#2b4468', '#2c5a38', '#4d2a5a', '#2a2a2a', '#5b4630'];
const PUERTAS = ['#5a3a24', '#2f4a3a', '#43342a', '#6b2f27'];
const PLANTA = 3.2, BAJO = 4;

/** Viviendas sobre la planta baja. balcones: conjunto de "planta,columna". */
export function viviendas(o, parent, { cx, w, D, H, floors, cols, color, shutter, seed, balcones }) {
  const r = seeded(seed * 71 + 3), A = w / cols, M = marco(parent, cx - w / 2, BAJO, 0), m = o.muro(), l = o.fino;
  const claro = '#' + new THREE.Color(color).lerp(new THREE.Color('#fff6e4'), 0.62).getHexString();
  const hojas = seed % 3 === 0, recercado = seed % 4 !== 1;
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const bal = balcones.has(`${f},${c}`), t = bal ? { tipo: 'balconera', h: 2.3, alf: 0.13 } : { tipo: 'plaza', h: 1.86, alf: 0.76 };
    const x = (c + 0.5) * A, y0 = f * PLANTA, cy = y0 + t.alf + t.h / 2, hw = 0.575;
    o.celda(M, c * A, y0, (c + 1) * A, y0 + PLANTA, color, { cx: x, cy, w: 1.15, h: t.h });
    const baja = hojas ? 0 : r() < 0.7 ? 0.1 + r() * r() * 0.9 : 0;
    o.ventana(M, t.tipo, x, cy, { suelo: t.alf + t.h / 2, persiana: baja, color: seed % 2 ? shutter : '#d8cdb4' });
    if (recercado) {
      const g = 0.11, y1 = cy + t.h / 2, yb = cy - t.h / 2;
      for (const s of [-1, 1]) l.caja(M, g, t.h, 0.03, x + s * (hw + g / 2), cy, 0.015, claro, 'eof');
      l.moldura(M, x - hw - g - 0.04, x + hw + g + 0.04, [[0, y1], [0.03, y1], [0.03, y1 + 0.13], [0.07, y1 + 0.17], [0.07, y1 + 0.2], [0, y1 + 0.22]], claro);
      if (!bal) l.caja(M, 2 * (hw + g), 0.09, 0.03, x, yb - 0.09, 0.015, claro, 'eobf');
    }
    if (hojas) contraventanas(o, M, x, cy, t.h, shutter, r);
    if (bal) { o.balcon(M, x, y0); if (r() < 0.55) tiesto(o, M, x + (r() < 0.5 ? -0.4 : 0.4), y0 + 0.12, r); }
    else if (f && r() < 0.07) o.aire(M, x, cy - t.h / 2 - 0.42);
  }
  for (let f = 1; f < floors; f++) l.moldura(M, 0, w, [[0, f * PLANTA - 0.09], [0.04, f * PLANTA - 0.07], [0.05, f * PLANTA + 0.03], [0, f * PLANTA + 0.06]], claro);
  o.bajante(M, w - 0.14, -BAJO, H - BAJO, seed % 2 ? '#8f8a80' : '#7d6a55');
  o.cable(M, 0.05, w - 0.05, -0.1); if (seed % 2) o.cable(M, 0.05, w - 0.05, -0.16, { r: 0.006 });
  // imposta y cornisa (los colisionadores siguen siendo los de siempre)
  const M0 = marco(parent, cx - w / 2, 0, 0);
  m.moldura(M0, 0, w, [[0, 3.9], [0.1, 3.92], [0.14, 4], [0.3, 4.05], [0.42, 4.1], [0.445, 4.15], [0.445, 4.21], [0, 4.225]], PIEDRA);
  m.moldura(M0, -0.05, w + 0.05, [[0, H - 0.22], [0.08, H - 0.2], [0.1, H - 0.08], [0.2, H + 0.02], [0.24, H + 0.08], [0.46, H + 0.12], [0.58, H + 0.24], [0.6, H + 0.34], [-0.1, H + 0.35]], PIEDRA);
  for (let k = 0, n = Math.round(w / 0.42); k < n; k++) m.caja(M0, 0.13, 0.13, 0.2, (k + 0.5) * w / n, H - 0.02, 0.18, PIEDRA, 'eobf');      // dentículos
}

function contraventanas(o, M, x, cy, h, color, r) {
  const a = 0.56, cerrada = r() < 0.22;
  for (const s of [-1, 1]) {
    if (cerrada) o.lamas(M, x + s * 0.287, cy, -0.02, a, h - 0.02, color, { margen: 0.055, paso: 0.042, grueso: 0.035, brillo: 0.8 });
    else o.lamas(M, x + s * (0.575 + a / 2 + 0.015), cy, 0.055, a, h - 0.02, color, { margen: 0.055, paso: 0.042, grueso: 0.035, brillo: 0.8, giro: s * -0.05 });
  }
}

const HOJA = ['#4a6e34', '#5b8040', '#3c5a2c'], FLOR = ['#b8272c', '#d2477a', '#e9e2d6'];
function tiesto(o, M, x, y, r) {
  const d = o.detalle, z = 0.52, en = (a, b, c) => M.clone().multiply(new THREE.Matrix4().makeTranslation(a, b, c));
  d.geo(en(x, y + 0.11, z), new THREE.CylinderGeometry(0.13, 0.09, 0.22, 10, 1, true), '#a4583a');
  d.geo(en(x, y + 0.215, z), new THREE.CylinderGeometry(0.145, 0.145, 0.04, 10), '#a4583a');
  const flor = FLOR[Math.floor(r() * 3)], hoja = new THREE.PlaneGeometry(0.075, 0.075), e = new THREE.Euler();
  for (let i = 0; i < 70; i++) {
    const a = r() * 6.28, q = Math.sqrt(r()) * 0.2, k = r(), P = en(x + Math.cos(a) * q, y + 0.24 + k * 0.26 * (1.2 - q * 3), z + Math.sin(a) * q);
    d.geo(P.multiply(new THREE.Matrix4().makeRotationFromEuler(e.set((r() - 0.8) * 1.6, (r() - 0.5) * 2.4, r() * 3))), hoja, k > 0.72 ? flor : HOJA[i % 3]);
  }
}

/** Planta baja: por cada tramo, un escaparate y una puerta (comercio o portal). */
export function bajos(o, parent, { cx, w, color, seed }) {
  const r = seeded(seed * 13 + 5), n = Math.max(1, Math.round(w / 7)), T = w / n, M = marco(parent, cx - w / 2, 0, 0);
  const nombre = NOMBRES[Math.floor(seeded(seed * 13)() * NOMBRES.length)], tono = TONOS[Math.floor(r() * TONOS.length)];
  for (let i = 0; i < n; i++) {
    const x = i * T, wE = T * 0.5, xE = x + T * 0.34, xP = x + T * 0.8, portal = i === n - 1 && seed % 2 === 0, cerrada = r() < 0.16;
    const wP = portal ? 1.5 : 1.1, hP = portal ? 2.75 : 2.5, corte = x + T * 0.64;
    o.celda(M, x, 0, corte, BAJO, color, { cx: xE, cy: 1.6, w: wE, h: 2 });
    o.celda(M, corte, 0, x + T, BAJO, color, { cx: xP, cy: hP / 2, w: wP, h: hP });
    zocalo(o, M, x, xP - wP / 2, x + T, xP + wP / 2);
    if (cerrada) o.lamas(M, xE, 1.6, -0.06, wE, 2, '#9da1a2', { paso: 0.075, brillo: 0.8 });
    else o.acristalar(M, xE - wE / 2 + 0.02, 0.62, wE - 0.04, 1.96, Math.round(wE / 1.3), 1, tono, { clase: 1, suelo: 1.6, techo: 1.35, ancho: wE / 2 + 0.6, encendidas: 0.7, perfil: 0.06 });
    if (portal) {
      o.puerta(M, xP, 0, wP, 2.2, PUERTAS[seed % PUERTAS.length], { hojas: 2 });
      o.acristalar(M, xP - wP / 2 + 0.03, 2.22, wP - 0.06, 0.5, 3, 1, '#2a2c2e', { suelo: 2.45, encendidas: 1 });
      o.detalle.caja(M, 0.16, 0.26, 0.02, xP - wP / 2 - 0.22, 1.35, 0.01, '#9a9da0');
      for (let k = 0; k < 8; k++) o.detalle.caja(M, 0.022, 0.014, 0.008, xP - wP / 2 - 0.25 + (k % 2) * 0.06, 1.27 + (k >> 1) * 0.04, 0.023, '#e8e6df');
    } else if (cerrada) o.lamas(M, xP, hP / 2, -0.06, wP, hP, '#9da1a2', { paso: 0.075, brillo: 0.8 });
    else { o.puerta(M, xP, 0, wP, hP, tono, { cristal: true }); o.cristal(M, xP, hP / 2 + 0.05, wP - 0.12, hP - 0.14, { clase: 1, suelo: hP / 2, techo: 1.6, ancho: 1.6, encendidas: cerrada ? 0 : 0.7 }); }
    o.rotulos.push({ M: M.clone().multiply(new THREE.Matrix4().makeTranslation(x + T * 0.46, 3.52, 0)), w: T * 0.78, h: 0.5, texto: nombre, fondo: tono });
  }
}

function zocalo(o, M, a, p0, b, p1) {
  for (const [x0, x1] of [[a, p0], [p1, b]]) if (x1 > x0) o.fino.moldura(M, x0, x1, [[0, 0], [0.025, 0], [0.025, 0.5], [0.01, 0.52], [0, 0.52]], GRANITO);
}

/** Costados y trasera (medianeras), sin colisión propia. */
export function medianeras(o, parent, { cx, w, D, H, color }) {
  const m = o.muro(), G = parent.matrixWorld;
  const x0 = cx - w / 2, x1 = cx + w / 2;
  m.quad(G, [[x0, 0, -D], [x0, 0, 0], [x0, H, 0], [x0, H, -D]], [-1, 0, 0], color);
  m.quad(G, [[x1, 0, 0], [x1, 0, -D], [x1, H, -D], [x1, H, 0]], [1, 0, 0], color);
  m.quad(G, [[x1, 0, -D], [x0, 0, -D], [x0, H, -D], [x1, H, -D]], [0, 0, -1], color);
}

function marco(parent, x, y, z) {
  parent.updateWorldMatrix(true, false);
  return parent.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z));
}
