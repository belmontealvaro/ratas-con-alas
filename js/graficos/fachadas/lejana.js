// Fachadas lejanas: un módulo pintado en alta (color, relieve, rugosidad y luz de
// noche) que se repite; el estuco o ladrillo fotográfico se suma en el sombreado.
import * as THREE from 'three';
import { TEX, canvasTexture, seeded } from '../../core/utils.js';
import { hacerMuro } from './muro.js';

const L = 1024;

/** estilo: 'pisos' (alterna terraza y ventana) o 'plaza' (ventana con recercado). */
export function fachadaLejana(tex, { color, ancho, alto, cols = 4, filas = 3, semilla = 1, estilo = 'pisos', base = 'estuco', persiana = '#ece8de' }) {
  const rnd = seeded(semilla), op = [], px = L / cols / ancho, py = L / filas / alto;      // píxeles por metro
  const R = (x, y, w, h, c, z, rug = 0.9, luz = null) => op.push({ x: x * px, y: y * py, w: w * px, h: h * py, c, z, rug, luz });
  for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
    const x = c * ancho, y = f * alto;
    R(x, y + alto - 0.12, ancho, 0.12, 'rgba(255,245,225,.35)', 0.56);
    if (estilo === 'pisos' && c % 2) terraza(R, x, y, ancho, alto, rnd); else hueco(R, x, y, ancho, alto, rnd, persiana, estilo);
  }
  const map = canvasTexture(L, L, (g) => {
    g.fillStyle = color; g.fillRect(0, 0, L, L);
    for (const o of op) {
      g.fillStyle = o.c; g.fillRect(o.x, o.y, o.w, o.h);
      if (o.rug < 0.3) vidrio(g, o, rnd);
      if (o.chorro) continue;
      if (o.z > 0.6 && o.w > 20) {      // sombra arrojada y chorretón bajo lo que vuela
        const s = g.createLinearGradient(0, o.y + o.h, 0, o.y + o.h + 0.8 * py);
        s.addColorStop(0, 'rgba(30,22,14,.42)'); s.addColorStop(0.18, 'rgba(50,40,28,.16)'); s.addColorStop(1, 'rgba(50,40,28,0)');
        g.fillStyle = s; g.fillRect(o.x, o.y + o.h, o.w, 0.8 * py);
      }
      if (o.z < 0.4 && o.rug >= 0.3) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(o.x, o.y, o.w, 0.09 * py); }
    }
  }, { scale: 1 });
  const dibuja = (campo, fondo, n) => canvasTexture(n, n, (g) => {
    g.fillStyle = fondo; g.fillRect(0, 0, n, n);
    for (const o of op) { const v = campo(o); if (v) { g.fillStyle = v; g.fillRect((o.x * n) / L, (o.y * n) / L, (o.w * n) / L, (o.h * n) / L); } }
  }, { scale: 1 });
  const gris = (v) => `rgb(${v * 255 | 0},${v * 255 | 0},${v * 255 | 0})`;
  const rug = dibuja((o) => gris(o.rug), '#e6e6e6', 512), luz = dibuja((o) => o.luz || '#000', '#000', 512);
  const nor = normales(dibuja((o) => gris(o.z), gris(0.5), 512).image);
  rug.colorSpace = nor.colorSpace = THREE.NoColorSpace;
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, roughnessMap: rug, normalMap: nor, emissive: 0xffffff, emissiveMap: luz, emissiveIntensity: 0 });
  hacerMuro(m, tex, { base });
  m.userData.modulo = { ancho, alto, cols, filas };
  return m;
}

function vidrio(g, o, rnd) {      // reflejo del cielo arriba y habitación oscura abajo
  const s = g.createLinearGradient(o.x, o.y, o.x + o.w * 0.3, o.y + o.h);
  s.addColorStop(0, 'rgba(120,145,170,.55)'); s.addColorStop(0.45, 'rgba(70,85,100,.3)'); s.addColorStop(1, 'rgba(14,16,20,.5)');
  g.fillStyle = s; g.fillRect(o.x, o.y, o.w, o.h);
  if (rnd() < 0.55) {
    g.fillStyle = 'rgba(226,218,200,.5)'; const k = o.w * (0.2 + rnd() * 0.3);
    g.fillRect(o.x, o.y, k, o.h); if (rnd() < 0.6) g.fillRect(o.x + o.w - k, o.y, k, o.h);
  }
}

function luzDe(rnd) { return rnd() < 0.5 ? null : `hsl(${28 + rnd() * 14},${60 + rnd() * 25}%,${38 + rnd() * 24}%)`; }

function hueco(R, x, y, a, h, rnd, persiana, estilo) {
  const w = estilo === 'plaza' ? 1.1 : 1.25, H = estilo === 'plaza' ? 1.8 : 1.4, X = x + (a - w) / 2, Y = y + h * (estilo === 'plaza' ? 0.2 : 0.24);
  if (estilo === 'plaza') R(X - 0.13, Y - 0.16, w + 0.26, H + 0.2, 'rgba(255,248,232,.55)', 0.62);
  R(X, Y, w, H, '#4a4640', 0.2);
  R(X + 0.03, Y + 0.05, w - 0.06, H - 0.08, '#e6e3db', 0.26, 0.5);
  const luz = luzDe(rnd);
  for (const i of [0, 1]) R(X + 0.09 + (i * (w - 0.12)) / 2, Y + 0.11, (w - 0.12) / 2 - 0.08, H - 0.22, '#272d34', 0.2, 0.12, luz);
  const p = rnd() < 0.65 ? (H - 0.1) * (0.15 + rnd() * 0.6) : 0;
  for (let k = 0; k < p; k += 0.09) { R(X + 0.04, Y + 0.05 + k, w - 0.08, 0.075, persiana, 0.31, 0.6, '#000'); R(X + 0.04, Y + 0.05 + k + 0.075, w - 0.08, 0.015, 'rgba(0,0,0,.45)', 0.24, 0.8, '#000'); }
  R(X - 0.07, Y + H, w + 0.14, 0.055, '#d8d2c5', 0.8, 0.8);
}

function terraza(R, x, y, a, h, rnd) {
  const X = x + 0.2, w = a - 0.4, Y = y + 0.22, H = h - 0.3;
  R(X, Y, w, H, '#8f877b', 0.1);
  const luz = luzDe(rnd);
  R(X + 0.25, Y + 0.35, w * 0.62, H - 0.4, '#e4e1d9', 0.14, 0.5);
  for (const i of [0, 1]) R(X + 0.31 + i * w * 0.3, Y + 0.42, w * 0.27, H - 0.5, '#252a30', 0.1, 0.12, luz);
  if (rnd() < 0.4) R(X, Y, w, 0.55, ['#3d6b4b', '#9c6338', '#cfc6b2'][Math.floor(rnd() * 3)], 0.72, 0.9, '#000');
  R(X - 0.06, Y + H - 1.0, w + 0.12, 1.0, '#e9e3d8', 0.75, 0.85, '#000');      // peto
  R(X - 0.08, Y + H - 1.06, w + 0.16, 0.07, '#cfc8ba', 0.85, 0.7, '#000');
}

/** Alturas (canvas en gris) → mapa de normales. */
function normales(origen) {
  const n = origen.width, h = origen.getContext('2d').getImageData(0, 0, n, n).data;
  return canvasTexture(n, n, (g) => {
    const s = g.createImageData(n, n), a = (x, y) => h[(((y + n) % n) * n + ((x + n) % n)) * 4];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = (a(x - 1, y) - a(x + 1, y)) / 60, dy = (a(x, y + 1) - a(x, y - 1)) / 60, k = 1 / Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
      s.data[i] = 128 + 127 * dx * k; s.data[i + 1] = 128 + 127 * dy * k; s.data[i + 2] = 128 + 127 * k; s.data[i + 3] = 255;
    }
    g.putImageData(s, 0, 0);
  }, { scale: 1 });
}
