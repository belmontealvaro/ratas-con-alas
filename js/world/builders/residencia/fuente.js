// Fuente del patio: pilón cuadrado bajo, dos tazas de piedra y remate.
import * as THREE from 'three';
import { mat, mesh, rand } from '../../../core/utils.js';
import { LAYOUT } from '../../layout.js';
import { caja } from './piezas.js';
import { torno as tornear } from '../torno.js';
import { G } from '../../../graficos/registro.js';

const TAZA1 = { y: 1.05, r: 0.72 }, TAZA2 = { y: 1.6, r: 0.42 }, REMATE = 2.05;
const GOTAS = 260;

export function construirFuentePatio(ctx) {
  const F = LAYOUT.fountain, L = F.lado, b = 0.24;
  const marmol = mat(0xe3e4e1, { roughness: 0.6, superficie: 'marmol' }), piedra = mat(0xddd0b4, { roughness: 0.8, superficie: 'piedra' });

  // Pilón
  for (const s of [-1, 1]) {
    caja(ctx, { x0: -L, x1: L, z0: s > 0 ? L - b : -L, z1: s > 0 ? L : -L + b }, 0, F.rim, marmol, 'fountain-rim');
    caja(ctx, { x0: s > 0 ? L - b : -L, x1: s > 0 ? L : -L + b, z0: -L + b, z1: L - b }, 0, F.rim, marmol, 'fountain-rim');
  }
  const d = L - b;
  ctx.add(mesh(new THREE.PlaneGeometry(2 * d, 2 * d), mat(0x86aaa8, { superficie: 'gresite' }), { y: F.floor, rx: -Math.PI / 2, cast: false }));
  ctx.physics.addBox(-d, 0, -d, d, F.floor, d, 'fountain-water', { solid: false });

  // Cuerpo
  const torno = (pts, y) => ctx.add(mesh(tornear(pts, 24), piedra, { y }));
  torno([[0.36, 0], [0.36, 0.14], [0.2, 0.24], [0.27, 0.42], [0.15, 0.62], [0.2, 0.85]], F.floor);
  torno([[0.12, -0.05], [0.5, 0.03], [TAZA1.r, 0.14], [TAZA1.r + 0.03, 0.2], [TAZA1.r - 0.05, 0.2], [0.1, 0.1]], TAZA1.y - 0.15);
  torno([[0.12, 0], [0.16, 0.12], [0.08, 0.3], [0.11, 0.42]], TAZA1.y);
  torno([[0.08, -0.03], [0.3, 0.03], [TAZA2.r, 0.11], [TAZA2.r + 0.02, 0.15], [TAZA2.r - 0.04, 0.15], [0.08, 0.07]], TAZA2.y - 0.12);
  torno([[0.08, 0], [0.1, 0.12], [0.05, 0.2], [0.09, 0.32], [0, 0.45]], TAZA2.y);
  ctx.physics.addCyl(0, 0, 0.3, 0, TAZA1.y - 0.1, 'fountain-column');
  ctx.physics.addCyl(0, 0, TAZA1.r, TAZA1.y - 0.1, TAZA1.y + 0.05, 'fountain-bowl');
  ctx.physics.addCyl(0, 0, TAZA2.r, TAZA2.y - 0.1, TAZA2.y + 0.03, 'fountain-bowl');
  ctx.physics.addCyl(0, 0, 0.12, TAZA2.y, REMATE, 'fountain-top');

  // Agua
  const agua = new THREE.MeshStandardMaterial({ color: 0x5fb0cc, transparent: true, opacity: 0.7, roughness: 0.08, metalness: 0.15, userData: { superficie: 'agua', opciones: { anillo: [0, 0, 0.84] } } });
  const lamina = mesh(new THREE.PlaneGeometry(2 * d, 2 * d), agua, { y: F.water, rx: -Math.PI / 2, cast: false });
  lamina.userData.dynamic = true;
  ctx.add(lamina);
  ctx.add(mesh(new THREE.CircleGeometry(TAZA1.r - 0.05, 24), agua, { y: TAZA1.y + 0.02, rx: -Math.PI / 2, cast: false }));
  ctx.onUpdate((dt, t) => { lamina.position.y = F.water + Math.sin(t * 2.2) * 0.008; });
  goteo(ctx, F);

  ctx.anchors.fountain = { x: F.x, z: F.z, rIn: F.rIn, rOut: F.rOut, rim: F.rim, water: F.water };
}

// Hilos de agua que caen de cada taza a la de abajo
function goteo(ctx, F) {
  const pos = new Float32Array(GOTAS * 3), vel = new Float32Array(GOTAS * 3), fin = new Float32Array(GOTAS);
  const nacer = (i) => {
    const chica = i % 3 === 0, r = (chica ? TAZA2.r : TAZA1.r) + 0.03, a = Math.floor(rand(0, 12)) * Math.PI / 6 + rand(-0.05, 0.05);
    pos.set([Math.cos(a) * r, chica ? TAZA2.y : TAZA1.y, Math.sin(a) * r], i * 3);
    vel.set([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], i * 3);
    fin[i] = chica ? TAZA1.y : F.water;
  };
  for (let i = 0; i < GOTAS; i++) { nacer(i); pos[i * 3 + 1] -= Math.random() * 0.5; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const puntos = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe6f6ff, size: 0.035, transparent: true, opacity: 0.8, depthWrite: false }));
  G.superficies?.gotas(puntos.material, 1.3);
  puntos.frustumCulled = false;
  ctx.add(puntos);
  ctx.onUpdate((dt) => {
    for (let i = 0; i < GOTAS; i++) {
      vel[i * 3 + 1] -= 9.8 * dt;
      for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt;
      if (pos[i * 3 + 1] < fin[i]) nacer(i);
    }
    geo.attributes.position.needsUpdate = true;
  });
}
