// Atlas de plumaje dibujado en canvas: color por variante y, compartidos por todas,
// relieve (normal) y «datos» (R iridiscencia, G rugosidad, B lámina translúcida).
import * as THREE from 'three';
import { ATLAS } from './datos.js';
import { CUERPO, seccion, medioPerimetro, sDeV, LARGO } from './perfil.js';
import { rgb, mez, luz, css, azar, suave, ruido, colorCuerpo, irisCuerpo } from './color.js';
import { ojo, partesDuras } from './texturas-duras.js';

const lienzo = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c.getContext('2d', { willReadFrequently: true }); };
const gris = (v, a = 1) => `rgba(${v},${v},${v},${a})`;

/** Contorno de una plumita de contorno: raíz arriba (+y), punta hacia -y. */
function contorno(g, x, y, w, l) {
  g.beginPath(); g.moveTo(x - w * 0.5, y + l * 0.5);
  g.bezierCurveTo(x - w * 0.62, y - l * 0.1, x - w * 0.34, y - l * 0.5, x, y - l * 0.5);
  g.bezierCurveTo(x + w * 0.34, y - l * 0.5, x + w * 0.62, y - l * 0.1, x + w * 0.5, y + l * 0.5);
  g.closePath();
}
/** Una pluma de contorno en los tres lienzos. c = color, f = finura del detalle. */
function escama(T, x, y, w, l, c, r, iris = 0) {
  const { col, alt, dat } = T;
  if (col) {
    const g = col.createLinearGradient(0, y + l * 0.45, 0, y - l * 0.5);
    g.addColorStop(0, css(luz(c, 0.80))); g.addColorStop(0.45, css(luz(c, 0.97))); g.addColorStop(0.86, css(luz(c, 1.03))); g.addColorStop(1, css(luz(c, 1.10)));
    contorno(col, x, y, w, l); col.fillStyle = g; col.fill();
    if (w > 5) {
      col.lineWidth = Math.max(0.6, w * 0.035);
      for (let i = 0; i < 7; i++) {
        const t = i / 7, yy = y + l * (0.3 - t * 0.62), sg = i % 2 ? 1 : -1;
        col.strokeStyle = css(luz(c, 0.86 + r() * 0.3), 0.35);
        col.beginPath(); col.moveTo(x, yy); col.quadraticCurveTo(x + sg * w * 0.25, yy - l * 0.06, x + sg * w * 0.46, yy - l * 0.2); col.stroke();
      }
    }
  }
  if (alt) {
    const g = alt.createLinearGradient(0, y + l * 0.5, 0, y - l * 0.5);
    g.addColorStop(0, gris(100)); g.addColorStop(0.75, gris(150)); g.addColorStop(1, gris(138));
    contorno(alt, x, y, w, l); alt.fillStyle = g; alt.fill();
    if (w > 5) { alt.strokeStyle = gris(172, 0.5); alt.lineWidth = Math.max(0.7, w * 0.05); alt.beginPath(); alt.moveTo(x, y + l * 0.4); alt.lineTo(x, y - l * 0.42); alt.stroke();
      alt.strokeStyle = gris(110, 0.35); for (let i = 0; i < 8; i++) { const yy = y + l * (0.3 - i * 0.09), sg = i % 2 ? 1 : -1; alt.beginPath(); alt.moveTo(x, yy); alt.lineTo(x + sg * w * 0.45, yy - l * 0.2); alt.stroke(); } }
  }
  if (dat) { contorno(dat, x, y, w, l); dat.fillStyle = `rgb(${Math.round(255 * iris * (0.75 + r() * 0.25))},${Math.round(255 * (0.74 - iris * 0.26 + r() * 0.06))},0)`; dat.fill(); }
}

function cuerpo(T, n, P) {
  const [x0, , x1] = ATLAS.cuerpo, X0 = x0 * n, W = (x1 - x0) * n, pxY = n / LARGO, r = azar(7);
  for (const g of [T.col, T.alt, T.dat]) if (g) { g.save(); g.beginPath(); g.rect(X0, 0, W, n); g.clip(); }
  if (T.col) { T.col.fillStyle = P.vientre; T.col.fillRect(X0, 0, W, n); }
  let y = -4, fila = 0;
  while (y < n + 6) {
    const s = sDeV(Math.min(1, Math.max(0, y / n))), per = medioPerimetro(seccion(CUERPO, s)), pxX = W / per;
    // tamaño real de la pluma (m): grandes en el lomo, escamitas en el cuello, pelusa en la cara
    const l = (0.0185 - 0.0085 * suave(5.6, 8.4, s) - 0.0052 * suave(9, 12.5, s) - 0.0014 * suave(13, 16, s)) * (n < 1500 ? 1.15 : 1);
    const w = l * 0.86, cols = Math.max(3, Math.ceil(per / (w * 0.62)));
    for (let i = -1; i <= cols; i++) {
      const u = (i + (fila % 2 ? 0.5 : 0) + (r() - 0.5) * 0.35) / cols, ang = Math.min(1, Math.max(0, u)) * Math.PI;
      const c = T.col ? luz(colorCuerpo(P, s, ang, r()), 0.955 + r() * 0.09) : null;
      escama(T, X0 + u * W, y + (r() - 0.5) * l * pxY * 0.18, w * pxX * 1.12, l * pxY * 1.25, c, r, irisCuerpo(s + (r() - 0.5) * 0.5));
    }
    y += l * pxY * 0.40; fila++;
  }
  for (const g of [T.col, T.alt, T.dat]) g?.restore();
}

/** Láminas del brazo: hileras de coberteras pequeñas (arriba) y axilares claras (abajo). */
function lamina(T, n, P, celda, claro) {
  const [x0, y0, x1, y1] = ATLAS[celda].map((v) => v * n), W = x1 - x0, H = y1 - y0, r = azar(claro ? 33 : 21);
  for (const g of [T.col, T.alt, T.dat]) if (g) { g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip(); }
  const base = rgb(claro ? P.bajo : P.ala), filas = 8, cols = 26;
  if (T.col) { T.col.fillStyle = css(base); T.col.fillRect(x0, y0, W, H); }
  // la punta mira al borde de salida (+y del atlas): se dibuja del revés, de atrás hacia delante
  for (let j = filas; j >= -1; j--) for (let i = -1; i <= cols; i++) {
    const x = x0 + ((i + (j & 1 ? 0.5 : 0)) / cols) * W, y = y0 + ((j + 0.5) / filas) * H, l = (H / filas) * 2.3, w = (W / cols) * 1.45;
    let c = base;
    if (P && P.dibujo === 'pio' && !claro) c = ruido(i * 0.16 + 2, j * 0.3) + r() * 0.2 > 0.42 ? rgb('#77808a') : rgb('#e6e6e2');
    c = luz(c, 0.95 + r() * 0.1);
    for (const g of [T.col, T.alt, T.dat]) if (g) { g.save(); g.translate(x, y); g.scale(1, -1); g.translate(-x, -y); }
    escama(T, x, y, w, l, c, r);
    if (T.col && P.dibujo === 'ajedrez' && !claro && j > 1 && r() < 0.35 + j * 0.12) {
      const e = 0.7 + r() * 0.5, d = (r() - 0.5) * w * 0.25; T.col.fillStyle = css(rgb(P.barra), 0.55 + r() * 0.35);
      T.col.beginPath(); T.col.moveTo(x + d, y + l * 0.12); T.col.quadraticCurveTo(x - w * 0.55 * e, y - l * 0.1, x - w * 0.34 * e, y - l * 0.3 * e); T.col.lineTo(x + w * 0.34 * e, y - l * 0.3 * e); T.col.quadraticCurveTo(x + w * 0.55 * e, y - l * 0.1, x + d, y + l * 0.12); T.col.fill();
    }
    for (const g of [T.col, T.alt, T.dat]) g?.restore();
  }
  for (const g of [T.col, T.alt, T.dat]) g?.restore();
}

/** Pluma grande en su celda: raíz arriba (v=0), punta abajo. zonas = [[v0,v1,color,mezcla,forma]]. */
function pluma(T, n, celda, base, zonas, { raquis = 0.42, semilla = 1, borde = 0.06 } = {}) {
  const [x0, y0, x1, y1] = ATLAS[celda].map((v) => v * n), W = x1 - x0, H = y1 - y0, r = azar(semilla), xr = x0 + W * (celda.startsWith('pri') ? raquis + 0.16 : 0.5);
  const pasos = Math.round(H / 2.2);
  for (const g of [T.col, T.alt, T.dat]) if (g) { g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip(); }
  if (T.col) {
    const g = T.col;
    for (let i = 0; i <= pasos * 1.25; i++) for (const lado of [-1, 1]) {
      // barba: arranca del raquis y va hacia la punta en diagonal
      const y = y0 - H * 0.12 + (i / pasos) * H, sx = lado < 0 ? x0 - 2 : x1 + 2, dy = Math.abs(sx - xr) * 0.62, v = (y + dy * 0.55 - y0) / H;
      let c = base;
      for (const [a, b, col, k = 1, gx = 0.03] of zonas) c = mez(c, col, k * suave(a - gx, a + gx, v) * (1 - suave(b - gx, b + gx, v)));
      c = luz(c, 0.965 + r() * 0.07);
      const gr = g.createLinearGradient(xr, 0, sx, 0);
      gr.addColorStop(0, css(luz(c, 0.93))); gr.addColorStop(0.75, css(c)); gr.addColorStop(1, css(luz(c, 1 + borde)));
      g.strokeStyle = gr; g.lineWidth = 3.2; g.beginPath(); g.moveTo(xr, y); g.quadraticCurveTo((xr + sx) / 2, y + dy * 0.35, sx, y + dy); g.stroke();
      if (r() < 0.02) { g.strokeStyle = css(luz(c, 0.6), 0.6); g.lineWidth = 1; g.stroke(); }      // barbas separadas
    }
    const grande = H > n * 0.25, claro = mez(luz(base, 0.7), [40, 38, 36], 0.4);
    g.strokeStyle = css(claro, grande ? 0.8 : 0.3); g.lineWidth = Math.max(1, W * (grande ? 0.026 : 0.016)); g.beginPath(); g.moveTo(xr, y0); g.lineTo(xr, y0 + H * 0.97); g.stroke();
    g.strokeStyle = css(luz(claro, 1.7), 0.5); g.lineWidth *= 0.3; g.stroke();
  }
  if (T.alt) {
    const g = T.alt; g.fillStyle = gris(128); g.fillRect(x0, y0, W, H);
    for (let i = 0; i <= pasos * 1.25; i++) for (const lado of [-1, 1]) {
      const y = y0 - H * 0.12 + (i / pasos) * H, sx = lado < 0 ? x0 : x1, dy = Math.abs(sx - xr) * 0.62, k = (H > n * 0.25 ? 112 : 120) + Math.floor(r() * (H > n * 0.25 ? 34 : 17));
      g.strokeStyle = gris(k); g.lineWidth = 1.5; g.beginPath(); g.moveTo(xr, y); g.quadraticCurveTo((xr + sx) / 2, y + dy * 0.35, sx, y + dy); g.stroke();
    }
    g.strokeStyle = gris(H > n * 0.25 ? 176 : 148); g.lineWidth = Math.max(2, W * 0.03); g.beginPath(); g.moveTo(xr, y0); g.lineTo(xr, y0 + H * 0.97); g.stroke();
  }
  if (T.dat) { T.dat.fillStyle = 'rgb(0,158,255)'; T.dat.fillRect(x0, y0, W, H); }
  for (const g of [T.col, T.alt, T.dat]) g?.restore();
}

function plumas(T, n, P) {
  const c = (h) => rgb(h), base = c(P.remera), ala = c(P.ala), bar = c(P.barra), pio = P.dibujo === 'pio', d = P.dibujo;
  const barras = d === 'barras' || pio, cu = d === 'ajedrez', ter = pio ? c('#e6e6e2') : ala;
  pluma(T, n, 'priInt', base, [[-1, 0.35, luz(base, 1.12), 0.7, 0.2], [0.66, 2, c(P.punta), 0.9, 0.16]], { semilla: 2 });
  pluma(T, n, 'priExt', mez(base, c(P.punta), 0.45), [[0.45, 2, c(P.punta), 1, 0.25]], { semilla: 3 });
  pluma(T, n, 'sec', mez(ala, base, 0.35), barras || cu ? [[0.58, 0.88, bar, 1, 0.02], [0.93, 2, luz(bar, 1.6), 0.4]] : [[0.8, 2, c(P.punta), 0.35, 0.1]], { semilla: 4 });
  pluma(T, n, 'ter', ter, barras || cu ? [[0.56, 0.84, bar, 1, 0.03]] : [], { semilla: 5 });
  pluma(T, n, 'colaInt', c(P.cola), [[0.70, 0.93, c(P.banda), 1, 0.025], [0.93, 2, mez(c(P.cola), c(P.banda), 0.55), 1, 0.02]], { semilla: 6 });
  pluma(T, n, 'colaExt', mez(c(P.cola), c(P.rabadilla), 0.55), [[0.70, 0.93, c(P.banda), 0.95, 0.025]], { semilla: 7 });
  const osc = cu ? [[0.30, 0.82, bar, 0.95, 0.05]] : [];
  pluma(T, n, 'mayA', ter, barras ? [[0.54, 0.93, bar, 1, 0.03]] : osc, { semilla: 8, borde: 0.1 });
  pluma(T, n, 'mayB', ter, barras ? [[0.57, 0.95, bar, 1, 0.03]] : cu ? [[0.5, 0.9, bar, 0.95, 0.05]] : [], { semilla: 9, borde: 0.1 });
  pluma(T, n, 'medA', ter, osc, { semilla: 10, borde: 0.09 });
  pluma(T, n, 'medB', ter, cu ? [[0.55, 0.92, bar, 0.9, 0.05]] : [], { semilla: 11, borde: 0.09 });
  pluma(T, n, 'cobPri', mez(ala, base, 0.6), [], { semilla: 12 });
  pluma(T, n, 'escap', ala, [], { semilla: 13 });
}

const VACIO = { bajo: '#000000', ala: '#000000', remera: '#000000', dibujo: 'liso', punta: '#000000', barra: '#000000', cola: '#000000', banda: '#000000', rabadilla: '#000000' };
function acaba(canvas, srgb) {
  const t = new THREE.CanvasTexture(canvas); t.flipY = false; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function texturaColor(P, n) {
  const T = { col: lienzo(n) };
  cuerpo(T, n, P); lamina(T, n, P, 'brazo', false); lamina(T, n, P, 'bajo', true); plumas(T, n, P);
  ojo(T, n, P); partesDuras(T, n, P);
  return acaba(T.col.canvas, true);
}
export function texturasRelieve(n) {
  const T = { alt: lienzo(n), dat: lienzo(n) }, P = VACIO;
  T.alt.fillStyle = gris(128); T.alt.fillRect(0, 0, n, n); T.dat.fillStyle = 'rgb(0,190,0)'; T.dat.fillRect(0, 0, n, n);
  cuerpo(T, n, P); lamina(T, n, P, 'brazo', false); lamina(T, n, P, 'bajo', true); plumas(T, n, P);
  ojo(T, n, P); partesDuras(T, n, P);
  return { normal: acaba(aNormal(T.alt, n)), datos: acaba(T.dat.canvas) };
}
/** Altura (canal rojo) → mapa de normales. */
export function aNormal(g, n, fuerza = 2.2) {
  const src = g.getImageData(0, 0, n, n).data, H = new Uint8Array(n * n), sal = g.createImageData(n, n), d = sal.data, k = (fuerza * n) / 2048 / 24;
  for (let i = 0; i < H.length; i++) H[i] = src[i * 4];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, l = H[x ? i - 1 : i], r = H[x < n - 1 ? i + 1 : i], a = H[y ? i - n : i], b = H[y < n - 1 ? i + n : i];
    const nx = (l - r) * k, ny = (a - b) * k, m = 127.5 / Math.sqrt(nx * nx + ny * ny + 1), o = i * 4;
    d[o] = nx * m + 127.5; d[o + 1] = ny * m + 127.5; d[o + 2] = m + 127.5; d[o + 3] = 255;
  }
  g.putImageData(sal, 0, 0);
  return g.canvas;
}
