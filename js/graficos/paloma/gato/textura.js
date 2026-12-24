// Pelaje del gato: color con mechones y atigrado (canvas) y ruido de pelos para las capas.
import * as THREE from 'three';
import { rgb, mez, luz, css, azar, suave } from '../color.js';
import { CELDAS } from './modelo.js';
import { GATO } from './perfil.js';

const N = GATO.length - 1;
const onda = (x, y) => Math.sin(x * 2.1 + Math.sin(y * 1.7) * 0.9) * 0.5 + Math.sin(y * 3.3 + x * 1.3) * 0.5;

/** Color en el cuerpo (s anillo, u 0 lomo … 1 vientre). */
function enCuerpo(P, s, u) {
  let raya = 0;
  if (s < 8.5) {                                                    // costillar: bandas verticales quebradas y línea dorsal
    const b = Math.sin(s * 5.6 + Math.sin(u * 7) * 0.9 + onda(s, u * 5) * 0.8);
    raya = suave(0.15, 0.75, b) * (1 - suave(0.62, 0.85, u)) * 0.85;
    raya = Math.max(raya, 1 - suave(0.04, 0.09, u));
  } else if (s > 9.5 && s < 14.5) {                                 // frente: la «M» y rayas de la mejilla
    if (u < 0.34) raya = suave(0.2, 0.8, Math.cos(u * 46)) * (1 - suave(12.8, 14.2, s));
    else if (u < 0.66) raya = suave(0.35, 0.9, Math.sin((u * 9 + s * 0.55) * 3.4)) * (1 - suave(12.2, 13, s)) * 0.8;
  }
  let c = mez(rgb(P.base), rgb(P.osc), raya * P.raya);
  c = mez(c, rgb(P.claro), 0.25 * suave(0.45, 0.8, u) * P.raya);
  // blanco: hocico, garganta, pecho y barriga
  let bl = Math.max(suave(0.70, 0.80, u + onda(s * 1.3, u) * 0.05) * suave(4.6, 6.5, s), suave(14.0, 14.9, s) * suave(0.30, 0.44, u + (s - 14.5) * 0.1));
  bl = Math.max(bl, suave(0.86, 0.94, u));
  return mez(c, rgb(P.claro), bl * Math.min(1, P.blanco));
}
const enPata = (P, u, v) => mez(mez(rgb(P.base), rgb(P.osc), suave(0.2, 0.8, Math.sin(v * 27 + Math.sin(u * 6.3) * 0.8)) * 0.7 * P.raya * (1 - suave(0.6, 0.7, v))), rgb(P.claro), suave(0.66, 0.74, v + Math.sin(u * 19) * 0.015) * Math.min(1, P.blanco));
const enCola = (P, u, v) => mez(rgb(P.base), rgb(P.osc), Math.max(suave(0.1, 0.6, Math.sin(v * 34)) * 0.85, suave(0.86, 0.92, v)) * P.raya);

export function texturaGato(P, n = 1024) {
  const cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'), r = azar(3);
  const zona = (celda, fn, pelos, largo, dir) => {
    const [a, b, c, d] = CELDAS[celda].map((q) => q * n), W = c - a, H = d - b, p = 6;
    g.save(); g.beginPath(); g.rect(a, b, W, H); g.clip();
    for (let y = 0; y < H; y += p) for (let x = 0; x < W; x += p) { g.fillStyle = css(luz(fn(x / W, y / H), 0.9)); g.fillRect(a + x, b + y, p + 0.5, p + 0.5); }
    g.lineCap = 'round';
    for (let i = 0; i < pelos; i++) {
      const u = r(), v = r(), x = a + u * W, y = b + v * H, l = largo * (0.6 + r() * 0.8), q = (r() - 0.5) * 0.7;
      g.strokeStyle = css(luz(fn(u, v), 0.78 + r() * 0.48), 0.6); g.lineWidth = 0.7 + r() * 0.9;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + q * l * 0.4, y + dir * l * 0.5, x + q * l, y + dir * l); g.stroke();
    }
    g.restore();
  };
  zona('cuerpo', (u, v) => {
    let c = enCuerpo(P, v * N, u);
    return c;
  }, 26000, 15, -1);
  zona('pata', (u, v) => enPata(P, u, v), 9000, 12, 1);
  zona('cola', (u, v) => enCola(P, u, v), 9000, 13, 1);
  zona('oreja', (u, v) => mez(rgb('#c99a8c'), rgb(P.base), Math.pow(Math.abs(u * 2 - 1), 2.5) * 0.8), 500, 16, -1);
  // ojo: iris con vetas, pupila vertical y brillo
  const [a, b, c] = CELDAS.ojo.map((q) => q * n), R = (c - a) / 2, ir = rgb(P.ojo);
  g.save(); g.translate(a + R, b + R); g.fillStyle = '#0d0b0a'; g.fillRect(-R, -R, 2 * R, 2 * R);
  const q = g.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 0.56);
  q.addColorStop(0, css(luz(ir, 1.25))); q.addColorStop(0.6, css(ir)); q.addColorStop(1, css(luz(ir, 0.45)));
  g.fillStyle = q; g.beginPath(); g.arc(0, 0, R * 0.56, 0, 7); g.fill();
  for (let i = 0; i < 140; i++) { const w = r() * 6.283; g.strokeStyle = css(luz(ir, 0.6 + r() * 0.9), 0.3); g.lineWidth = 1; g.beginPath(); g.moveTo(Math.cos(w) * R * 0.15, Math.sin(w) * R * 0.15); g.lineTo(Math.cos(w) * R * 0.53, Math.sin(w) * R * 0.53); g.stroke(); }
  g.fillStyle = '#040303'; g.beginPath(); g.ellipse(0, 0, R * 0.13, R * 0.42, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.ellipse(-R * 0.14, -R * 0.24, R * 0.09, R * 0.07, 0, 0, 7); g.fill();
  g.restore();
  const [x0, y0, x1, y1] = CELDAS.duro.map((v) => v * n);
  g.fillStyle = '#1c1512'; g.fillRect(x0, y0, x1 - x0, (y1 - y0) / 2); g.fillStyle = P.nariz; g.fillRect(x0, y0 + (y1 - y0) * 0.25, x1 - x0, (y1 - y0) * 0.25); g.fillStyle = '#efece6'; g.fillRect(x0, (y0 + y1) / 2, x1 - x0, (y1 - y0) / 2);
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Altura de cada pelo (0..1) por texel: se repite cada pocos centímetros. */
export function ruidoPelo(n = 128) {
  const d = new Uint8Array(n * n * 4), r = azar(12);
  for (let i = 0; i < n * n; i++) { const h = Math.pow(r(), 0.75); d[i * 4] = h * 255; d[i * 4 + 1] = r() * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
