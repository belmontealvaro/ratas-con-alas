// El barrio alrededor: torres rojas al sur, bloques naranjas al este,
// casitas de teja al norte y relleno lejano para que no se vea el vacío.
import * as THREE from 'three';
import { mat, mesh } from '../../../core/utils.js';
import { roofTexture } from '../../textures.js';
import { LAYOUT } from '../../layout.js';
import { bloque, caja, pretil, fachada, rotulo, cocheAparcado, pared } from './piezas.js';
import { ventana } from './residencia.js';

export function construirEntorno(ctx) {
  const azotea = new THREE.MeshStandardMaterial({ map: roofTexture(), color: 0xc9c5bd, roughness: 0.95, userData: { superficie: 'grava' } });
  const torre = bloquePisos(ctx, '#b4523c', 81, 'ladrillo'), naranja = bloquePisos(ctx, '#d08a58', 82), crema = bloquePisos(ctx, '#dcc08e', 83);

  // Torres rojas de enfrente (una con rótulo en lo alto)
  for (const [x, H] of [[-50, 38], [8, 38]]) {
    const r = { x0: x, x1: x + 23, z0: 45, z1: 67 };
    bloque(ctx, r, 0, H, torre, azotea); pretil(ctx, r, H, pared(0xb4523c, {}, 'ladrillo'));
    caja(ctx, { x0: x + 8, x1: x + 15, z0: 52, z1: 60 }, H, H + 4, pared(0xa84a3a, {}, 'ladrillo'), 'roof');
  }
  rotulo(ctx, 'ACADEMIA PICHÓN', 'n', -38.5, 36.6, 44.9, 15, 2, { fondo: '#f1efe9', color: '#2b3440' });

  // Bloques del este y casas del norte y oeste
  for (const [z0, z1, H, m] of [[-60, -40, 27, naranja], [-30, -10, 27, naranja], [0, 20, 27, naranja], [30, 50, 30, crema]]) {
    const r = { x0: 49, x1: 66, z0, z1 };
    bloque(ctx, r, 0, H, m, azotea); pretil(ctx, r, H, pared(0xd6c3a0));
  }
  const teja = mat(0xb86a4a, { superficie: 'teja' });
  for (let x = -92; x < 40; x += 27) casas(ctx, { x0: x, x1: x + 23, z0: -124, z1: -113.5 }, 10.5, crema, teja);

  relleno(ctx, [torre, naranja, crema], azotea);
  aparcados(ctx);
}

function bloquePisos(ctx, color, semilla, base = 'estuco') {
  return fachada(ctx, {
    color, ancho: 3.2, alto: 3, semilla, lejos: { base },
    dibujar(g, x, y, w, h, rnd) {
      if (Math.floor(x / w + 0.5) % 2) {      // terraza blanca con su toldo
        g.fillStyle = '#efe9df'; g.fillRect(x + w * 0.08, y + h * 0.1, w * 0.84, h * 0.82);
        g.fillStyle = '#4a5560'; g.fillRect(x + w * 0.14, y + h * 0.16, w * 0.72, h * 0.38);
        if (rnd() < 0.4) { g.fillStyle = ['#3f7a52', '#b5703a', '#d9d2c0'][Math.floor(rnd() * 3)]; g.fillRect(x + w * 0.12, y + h * 0.12, w * 0.76, h * 0.2); }
        return [x + w * 0.14, y + h * 0.32, w * 0.72, h * 0.22];
      }
      return ventana(g, x, y, w, h, rnd, { aw: 0.4, ah: 0.46 });
    },
  });
}

function casas(ctx, r, H, muro, teja) {
  bloque(ctx, r, 0, H, muro, teja);
  const w = r.x1 - r.x0, d = r.z1 - r.z0;
  const geo = new THREE.CylinderGeometry(1, 1, w + 0.8, 3, 1).rotateZ(Math.PI / 2).rotateX(Math.PI).scale(1, 1.3, d / 1.7);
  ctx.add(mesh(geo, teja, { x: (r.x0 + r.x1) / 2, y: H + 0.6, z: (r.z0 + r.z1) / 2 }));
}

function relleno(ctx, muros, azotea) {
  const L = 210, PASO = 30, rng = ctx.rng;
  for (let x = -L; x < L; x += PASO) for (let z = -L; z < L; z += PASO) {
    const cx = x + PASO / 2, cz = z + PASO / 2;
    if (cx > -128 && cx < 92 && cz > -142 && cz < 95) continue;      // zona jugable y su primer anillo
    const w = 15 + rng() * 7, d = 13 + rng() * 7, H = 9 + Math.floor(rng() * 7) * 3;
    bloque(ctx, { x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 }, 0, H, muros[Math.floor(rng() * muros.length)], azotea);
  }
}

function aparcados(ctx) {
  const pon = (x, z, alongX, prob = 0.85) => { if (ctx.rng() < prob) cocheAparcado(ctx, x, z, alongX); };
  for (let z = -32; z < 13; z += 2.8) pon(-23.9, z + 0.06, true, 0.4);                       // junto al mural
  for (const z of [-30, -27.2, -20]) pon(-39.7, z, true, 0.7);
  for (const x of [-20, -14.5, 13, 18.5, 24, -36]) pon(x, 32, true, 0.9);                // calle sur, acera de enfrente
  for (const z of [-40, -34.5, -24, -18, 0, 6, 11.5]) pon(39, z, false, 0.9);            // calle este
}
