// Suelos: asfalto, aceras, aparcamiento, terraza, parque y pista.
import { canvasTexture, mat, box, seeded } from '../../../core/utils.js';
import { asphaltTexture, tileTexture } from '../../textures.js';
import { LAYOUT } from '../../layout.js';
import { suelo, conTextura } from './piezas.js';
import * as THREE from 'three';

const ACERA = 0.12;

export function construirTerreno(ctx) {
  const M = LAYOUT.manzana, C = LAYOUT.calles;

  const asfalto = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshStandardMaterial({ map: asphaltTexture(), roughness: 0.95, userData: { superficie: 'asfalto' } }));
  asfalto.material.map.repeat.set(60, 60);
  asfalto.rotation.x = -Math.PI / 2; asfalto.position.y = -0.03; asfalto.receiveShadow = true;
  ctx.add(asfalto);

  // Interior de la manzana (cemento claro) y zonas
  const de = (superficie) => ({ userData: { superficie } });
  const cemento = conTextura(256, 256, moteado('#bdb6aa', 21), de('cemento'));
  suelo(ctx, M, cemento, 1, 6);
  suelo(ctx, LAYOUT.aparcamiento, conTextura(256, 256, moteado('#a8a49d', 22), de('aparcamiento')), 2, 8);
  suelo(ctx, LAYOUT.terraza, conTextura(256, 256, losas, de('losas')), 2, 2.4);
  suelo(ctx, LAYOUT.parque, conTextura(256, 256, moteado('#8a9a5a', 23, 60), de('cesped')), 2, 9);
  suelo(ctx, LAYOUT.juegos, conTextura(256, 256, moteado('#a59a5c', 24), de('juegos')), 2.5, 6);
  const albero = conTextura(256, 256, moteado('#cfa777', 25), de('albero'));
  for (const r of [{ x0: -84, x1: 27, z0: -76.2, z1: -73.8 }, { x0: -32.4, x1: -29.6, z0: -89, z1: -57 }, { x0: -32.4, x1: 27, z0: -62.2, z1: -59.8 }]) suelo(ctx, r, albero, 3, 5);
  pista(ctx);
  pinturaAparcamiento(ctx);

  // Aceras elevadas: por dentro de la calle y enfrente
  const baldosa = new THREE.MeshStandardMaterial({ map: malagueña(), roughness: 0.9, ...de('acera') });
  const acera = (x0, x1, z0, z1) => {
    ctx.add(box(x1 - x0, ACERA, z1 - z0, mat(0xb8b2a6, { superficie: 'bordillo' }), { x: (x0 + x1) / 2, y: ACERA / 2 - 0.004, z: (z0 + z1) / 2 }));
    const s = suelo(ctx, { x0, x1, z0, z1 }, baldosa, 1, 2.4); s.position.y = ACERA;
    ctx.physics.addBox(x0, 0, z0, x1, ACERA, z1, 'sidewalk');
  };
  // la acera sur se interrumpe en la entrada del aparcamiento
  acera(M.x0, -42, M.z1 - 4, M.z1); acera(-20, M.x1, M.z1 - 4, M.z1);
  acera(M.x1 - 5, M.x1, M.z0 + 4, M.z1 - 4); acera(M.x0, M.x0 + 5, M.z0 + 4, M.z1 - 4); acera(M.x0, M.x1, M.z0, M.z0 + 4);
  acera(C.x0 - 4, C.x1 + 4, C.z1, C.z1 + 4); acera(C.x0 - 4, C.x1 + 4, C.z0 - 4, C.z0);
  acera(C.x0 - 4, C.x0, C.z0, C.z1); acera(C.x1, C.x1 + 4, C.z0, C.z1);

  // Pasos de cebra y líneas de la calzada
  const blanco = mat(0xeeeeea, { roughness: 0.71, superficie: 'pintura' });
  const cebra = (x, z, alongZ) => {
    for (let i = -3; i <= 3; i++) {
      const o = i * 0.95;
      suelo(ctx, alongZ ? { x0: x + o - 0.25, x1: x + o + 0.25, z0: z - 3, z1: z + 3 } : { x0: x - 3, x1: x + 3, z0: z + o - 0.25, z1: z + o + 0.25 }, blanco, 2);
    }
  };
  cebra(0, 29.5, true); cebra(-60, 29.5, true); cebra(36.5, -10, false); cebra(36.5, -52, false); cebra(-93.5, -5, false); cebra(-93.5, -48, false);
}

const moteado = (color, semilla, n = 1400) => (g, w, h) => {
  const r = seeded(semilla);
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'; const s = n < 100 ? 30 : 3; g.fillRect(r() * w, r() * h, 1 + r() * s, 1 + r() * s); }
};

function losas(g, w, h) {
  const r = seeded(31), n = 6;
  g.fillStyle = '#b9ab98'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    g.fillStyle = r() < 0.12 ? '#dcb98f' : `hsl(28,24%,${74 + r() * 7}%)`;
    g.fillRect(i * w / n + 1, j * h / n + 1, w / n - 2, h / n - 2);
  }
}

// Acera de Málaga: baldosa clara con zigzag rojizo
function malagueña() {
  const base = tileTexture().image;
  return canvasTexture(256, 256, (g, w, h) => {
    g.drawImage(base, 0, 0, w, h);
    g.strokeStyle = 'rgba(176,92,72,.5)'; g.lineWidth = 9; g.beginPath();
    for (let i = 0; i <= 4; i++) g.lineTo(i * w / 4, h / 2 + (i % 2 ? 26 : -26));
    g.stroke();
  });
}

function pista(ctx) {
  const P = LAYOUT.pista;
  suelo(ctx, { x0: P.x0 - 1.5, x1: P.x1 + 1.5, z0: P.z0 - 1.5, z1: P.z1 + 1.5 }, mat(0xb9776c, { superficie: 'pista' }), 4);
  suelo(ctx, P, conTextura(512, 420, (g, w, h) => {
    g.fillStyle = '#4f9a5a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#eef3e8'; g.lineWidth = 5; g.strokeRect(14, 14, w - 28, h - 28);
    g.beginPath(); g.moveTo(w / 2, 14); g.lineTo(w / 2, h - 14); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 55, 0, 7); g.stroke();
    g.strokeRect(14, h / 2 - 90, 80, 180); g.strokeRect(w - 94, h / 2 - 90, 80, 180);
  }, { userData: { superficie: 'pista' } }), 5);
  const blanco = mat(0xf2f2f2, { superficie: 'hierro' });
  for (const x of [P.x0 + 0.6, P.x1 - 0.6]) {
    const z = (P.z0 + P.z1) / 2;
    for (const s of [-1.5, 1.5]) { ctx.add(box(0.1, 2, 0.1, blanco, { x, y: 1, z: z + s })); ctx.physics.addBoxAt(x, 0, z + s, 0.1, 2, 0.1, 'post'); }
    ctx.add(box(0.1, 0.1, 3.1, blanco, { x, y: 2, z }));
    ctx.physics.addBoxAt(x, 1.95, z, 0.16, 0.1, 3.1, 'railing');
  }
}

function pinturaAparcamiento(ctx) {
  const amarillo = mat(0xe0b23c, { roughness: 0.72, superficie: 'pintura' }), azul = mat(0x3f86bf, { roughness: 0.72, superficie: 'pintura' });
  for (let z = -33.4; z < 14; z += 2.8) suelo(ctx, { x0: -26.6, x1: -21.4, z0: z, z1: z + 0.12 }, amarillo, 3);
  suelo(ctx, { x0: -38.5, x1: -33.5, z0: 9, z1: 12.4 }, azul, 3); suelo(ctx, { x0: -38.5, x1: -33.5, z0: 14, z1: 17.4 }, azul, 3);
  for (let i = 0; i < 4; i++) suelo(ctx, { x0: -38.5 + i * 1.3, x1: -37.9 + i * 1.3, z0: 12.6, z1: 13.8 }, amarillo, 3);
}
