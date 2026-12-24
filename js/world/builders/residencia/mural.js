// Muro del aparcamiento con un mural propio (inspirado en los murales del
// barrio, pero dibujado aquí): palomas de galaxia, pájaros y geometría.
import * as THREE from 'three';
import { mat, seeded } from '../../../core/utils.js';
import { LAYOUT } from '../../layout.js';
import { cara, caja, conTextura } from './piezas.js';

const GRUESO = 0.4, CELOSIA = 1.1;

export function construirMural(ctx) {
  const M = LAYOUT.edificios.mural, x = M.x, H = M.alto, largo = (M.z1 - M.z0) / 3;
  const crema = mat(0xd9cbb0, { superficie: 'revoco' }), celosia = conTextura(256, 128, dibujarCelosia, { userData: { superficie: 'celosia' } });
  const pintado = () => ({ userData: { superficie: 'mural' } });

  // Muro largo (mira al hospital) y muro del fondo
  caja(ctx, { x0: x, x1: x + GRUESO, z0: M.z0, z1: M.z1 }, 0, H, crema, 'mural');
  caja(ctx, { x0: M.xFondo, x1: x, z0: M.z0 - GRUESO, z1: M.z0 }, 0, H, crema, 'mural');
  const escenas = [palomaGalaxia, bandada, manosYPan];
  escenas.forEach((f, i) => {
    const m = conTextura(1536, 1536 * H / largo, (g, w, h) => { fondo(g, w, h, 80 + i); f(g, w, h, seeded(90 + i)); }, pintado());
    cara(ctx, 'o', x - 0.02, M.z0 + i * largo, M.z0 + (i + 1) * largo, 0, H, m);
  });
  cara(ctx, 's', M.z0 + 0.02, M.xFondo, x, 0, H, conTextura(1536, 1536 * H / (x - M.xFondo), (g, w, h) => { fondo(g, w, h, 85); retrato(g, w, h, seeded(95)); }, pintado()));

  // Celosía de bloques encima
  celosia.map.repeat.set((M.z1 - M.z0) / 2.2, 1);
  for (const s of [['o', x + 0.08], ['e', x + 0.3]]) cara(ctx, s[0], s[1], M.z0, M.z1, H, H + CELOSIA, celosia);
  caja(ctx, { x0: x + 0.04, x1: x + 0.34, z0: M.z0, z1: M.z1 }, H + CELOSIA - 0.08, H + CELOSIA, crema, null);
  ctx.physics.addBox(x + 0.04, H, M.z0, x + 0.34, H + CELOSIA, M.z1, 'mural-top');
  ctx.anchors.mural = { x: x - 0.2, y: 2, z: 8 };
  ctx.anchors.foco = { x: x - 3, z: -4 };
}

function dibujarCelosia(g, w, h) {
  g.fillStyle = '#c9b48f'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#6d5c44';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const s = w / 4, cx = (i + 0.5) * s, cy = (j + 0.5) * s;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5);
      g.lineTo(cx + Math.cos(a - 0.5) * s * 0.42, cy + Math.sin(a - 0.5) * s * 0.42);
      g.lineTo(cx + Math.cos(a + 0.5) * s * 0.42, cy + Math.sin(a + 0.5) * s * 0.42); g.fill();
    }
    g.strokeStyle = '#a99470'; g.lineWidth = 3; g.strokeRect(i * s, j * s, s, s);
  }
}

function fondo(g, w, h, semilla) {
  const r = seeded(semilla);
  g.fillStyle = '#dccfb4'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) {          // triángulos azules y grises
    const x = r() * w, y = r() * h * 0.8, s = 12 + r() * 38, a = r() * 6;
    g.fillStyle = ['#2c4f7c', '#5b86ad', '#8f959b', '#39404a'][Math.floor(r() * 4)];
    g.beginPath(); for (let k = 0; k < 3; k++) g.lineTo(x + Math.cos(a + k * 2.1) * s, y + Math.sin(a + k * 2.1) * s); g.fill();
  }
}

// Rellena la silueta actual con un cielo estrellado
function galaxia(g, x, y, R, r) {
  g.save(); g.clip();
  const d = g.createRadialGradient(x, y, R * 0.1, x, y, R);
  d.addColorStop(0, '#4b8fd0'); d.addColorStop(0.45, '#27508f'); d.addColorStop(1, '#101a33');
  g.fillStyle = d; g.fillRect(x - R * 2, y - R * 2, R * 4, R * 4);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; const s = r() < 0.08 ? 4 : 1.6; g.fillRect(x + (r() - 0.5) * R * 3, y + (r() - 0.5) * R * 2.4, s, s); }
  g.restore();
}

function siluetaPaloma(g, x, y, s, dir = 1) {
  const p = (a, b) => [x + a * s * dir, y + b * s];
  g.beginPath(); g.moveTo(...p(-1.5, 0.35));
  g.bezierCurveTo(...p(-0.7, -0.25), ...p(-0.1, -0.35), ...p(0.35, -0.65));
  g.bezierCurveTo(...p(0.42, -1.05), ...p(0.95, -1.05), ...p(1, -0.7));
  g.lineTo(...p(1.25, -0.58)); g.lineTo(...p(0.98, -0.52));
  g.bezierCurveTo(...p(1, 0.1), ...p(0.7, 0.6), ...p(0, 0.62));
  g.bezierCurveTo(...p(-0.5, 0.62), ...p(-0.9, 0.5), ...p(-1.5, 0.35)); g.closePath();
}

function ojo(g, x, y, s) {
  g.fillStyle = '#e8862e'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
  g.fillStyle = '#111'; g.beginPath(); g.arc(x, y, s * 0.5, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x - s * 0.25, y - s * 0.25, s * 0.18, 0, 7); g.fill();
}

function pajaro(g, x, y, s, a, color) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = color;
  g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(-s * 0.2, -s * 0.25, s, -s * 0.05); g.quadraticCurveTo(0, s * 0.3, -s, 0); g.fill();
  g.beginPath(); g.moveTo(-s * 0.3, 0); g.quadraticCurveTo(-s * 0.5, -s, -s * 1.1, -s * 1.2); g.quadraticCurveTo(s * 0.1, -s * 0.9, s * 0.35, 0); g.fill();
  g.restore();
}

function palomaGalaxia(g, w, h, r) {
  siluetaPaloma(g, w * 0.32, h * 0.58, h * 0.55); galaxia(g, w * 0.32, h * 0.5, h * 0.8, r);
  ojo(g, w * 0.32 + h * 0.4, h * 0.2, h * 0.05);
  for (let i = 0; i < 16; i++) pajaro(g, w * (0.58 + i * 0.027), h * (0.2 + r() * 0.5), 9 + r() * 13, (r() - 0.5) * 0.8, '#1d2738');
}

function bandada(g, w, h, r) {
  g.fillStyle = '#2f6fa3'; g.beginPath(); g.moveTo(0, h);
  for (let i = 0; i <= 12; i++) g.lineTo(i * w / 12, h * (0.78 + Math.sin(i * 1.3) * 0.09)); g.lineTo(w, h); g.fill();
  g.fillStyle = '#e9b949'; g.beginPath(); g.arc(w * 0.5, h * 0.62, h * 0.34, Math.PI, 0); g.fill();
  for (const [x, s, d] of [[0.2, 0.3, 1], [0.78, 0.34, -1]]) {
    siluetaPaloma(g, w * x, h * 0.55, h * s, d); g.fillStyle = '#8b929b'; g.fill();
    ojo(g, w * x + d * h * s * 0.72, h * (0.55 - s * 0.72), h * 0.03);
  }
  for (let i = 0; i < 14; i++) pajaro(g, w * (0.3 + r() * 0.4), h * (0.1 + r() * 0.35), 8 + r() * 12, (r() - 0.5), '#1d2738');
}

function manosYPan(g, w, h, r) {
  g.fillStyle = '#c98f6b'; g.beginPath(); g.ellipse(w * 0.12, h * 0.75, h * 0.8, h * 0.18, -0.2, 0, 7); g.fill();
  for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(w * 0.12 + h * 0.75, h * (0.52 + i * 0.09), h * 0.26, h * 0.045, -0.15 + i * 0.06, 0, 7); g.fill(); }
  g.fillStyle = '#e0b064'; for (let i = 0; i < 22; i++) { g.beginPath(); g.arc(w * (0.27 + r() * 0.2), h * (0.35 + r() * 0.45), 4 + r() * 7, 0, 7); g.fill(); }
  siluetaPaloma(g, w * 0.68, h * 0.55, h * 0.58, -1); galaxia(g, w * 0.68, h * 0.5, h * 0.8, r);
  ojo(g, w * 0.68 - h * 0.42, h * 0.15, h * 0.05);
}

function retrato(g, w, h, r) {
  siluetaPaloma(g, w * 0.5, h * 0.68, h * 0.72); g.fillStyle = '#6f7782'; g.fill();
  g.beginPath(); g.ellipse(w * 0.5 + h * 0.46, h * 0.36, h * 0.17, h * 0.16, 0, 0, 7); galaxia(g, w * 0.5 + h * 0.46, h * 0.36, h * 0.3, r);
  ojo(g, w * 0.5 + h * 0.54, h * 0.18, h * 0.055);
  for (let i = 0; i < 12; i++) pajaro(g, w * (i < 6 ? 0.05 + i * 0.045 : 0.72 + (i - 6) * 0.045), h * (0.2 + r() * 0.5), 10 + r() * 12, (r() - 0.5) * 0.8, '#1d2738');
}
