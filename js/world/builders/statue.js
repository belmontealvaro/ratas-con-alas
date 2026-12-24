// Estatua de bronce de un prócer local sobre pedestal. Su cabeza es el
// posadero favorito de toda paloma que se precie.
import * as THREE from 'three';
import { mat, mesh, box, canvasTexture } from '../../core/utils.js';
import { LAYOUT } from '../layout.js';
import { G, Q } from '../../graficos/registro.js';
import { muebleGirado } from './solidos.js';
import { esculpir } from './statueRealista.js';

export function buildStatue(ctx) {
  const S = LAYOUT.statue;
  const g = new THREE.Group();
  g.position.set(S.x, 0, S.z);
  g.rotation.y = S.ry;
  ctx.add(g);

  const stone = mat(0xd6cfbf, { superficie: 'pedestal' });
  const bronze = mat(0x5f7d63, { metalness: 0.55, roughness: 0.45, superficie: 'bronce' });

  // Pedestal escalonado
  const b1 = box(3, 0.4, 3, stone, { y: 0.2 }); g.add(b1);
  const b2 = box(2.2, 2.2, 2.2, stone, { y: 1.5 }); g.add(b2);
  const b3 = box(2.5, 0.25, 2.5, stone, { y: 2.72 }); g.add(b3);
  // girado 45°: las esquinas del choque siguen las de la piedra
  for (const [lado, y0, y1, tag] of [[3, 0, 0.4, 'statue-base'], [2.2, 0.4, 2.6, 'statue-cuerpo'], [2.5, 2.6, 2.845, 'statue-pedestal']])
    muebleGirado(ctx.physics, { ...S, w: lado, d: lado }, y0, y1, tag, 'statue-base');

  // Placa
  const plaqueTex = canvasTexture(256, 128, (c, w, h) => {
    c.fillStyle = '#6d5a2a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#c9a54a'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#e8cf7a'; c.font = 'bold 22px Georgia'; c.textAlign = 'center';
    c.fillText('D. ANSELMO PICHÓN', w / 2, 52);
    c.font = '16px Georgia'; c.fillText('Benefactor del barrio · 1887', w / 2, 86);
  });
  const plaque = mesh(new THREE.PlaneGeometry(1.4, 0.7), new THREE.MeshStandardMaterial({ map: plaqueTex, metalness: 0.5, roughness: 0.4 }),
    { y: 1.6, z: 1.11, cast: false });
  g.add(plaque);

  // Figura
  const top = 2.85;
  const fig = new THREE.Group(); fig.position.y = top; g.add(fig);
  if (G.superficies) fig.add(mesh(esculpir(Q.modelos > 1 ? 0.026 : 0.036), bronze));
  else figuraClasica(fig, bronze);

  // Colisiones de la figura (en coords de mundo)
  const top3 = top + 0.0;
  ctx.physics.addCyl(S.x, S.z, 0.55, top3, top3 + 2.6, 'statue');
  ctx.physics.addCyl(S.x, S.z, 0.42, top3 + 2.6, top3 + 3.4, 'statue-head');
  // Mano levantada (posadero) — posición aproximada en mundo
  const hand = new THREE.Vector3(0.5 + Math.sin(0.6) * 0.95, 2.35 + Math.cos(0.6) * 0.95, 0);
  hand.applyAxisAngle(new THREE.Vector3(0, 1, 0), S.ry);
  ctx.physics.addCyl(S.x + hand.x, S.z + hand.z, 0.16, top + hand.y - 0.2, top + hand.y + 0.06, 'statue-hand');

  ctx.anchors.statue = { x: S.x, z: S.z, headY: top3 + 3.4 };
}

function figuraClasica(fig, bronze) {
  // Abrigo (cono truncado) y piernas
  fig.add(mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.7, 10), bronze, { y: 0.95 }));
  fig.add(box(0.3, 0.2, 0.5, bronze, { x: -0.18, y: 0.1, z: 0.1 }));
  fig.add(box(0.3, 0.2, 0.5, bronze, { x: 0.18, y: 0.1, z: 0.1 }));
  // Torso y hombros
  fig.add(mesh(new THREE.CylinderGeometry(0.5, 0.42, 0.7, 10), bronze, { y: 2.1 }));
  fig.add(mesh(new THREE.SphereGeometry(0.2, 10, 8), bronze, { y: 2.55 }));
  // Cabeza con sombrero
  fig.add(mesh(new THREE.SphereGeometry(0.28, 12, 10), bronze, { y: 2.78 }));
  fig.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 14), bronze, { y: 3.0 }));
  fig.add(mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.38, 14), bronze, { y: 3.2 }));
  // Brazo levantado señalando al cielo (o a las palomas)
  const arm = new THREE.Group(); arm.position.set(0.5, 2.35, 0); arm.rotation.z = -0.6; fig.add(arm);
  arm.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.9, 8), bronze, { y: 0.45 }));
  arm.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), bronze, { y: 0.95 }));
  // Otro brazo con libro
  fig.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.85, 8), bronze, { x: -0.5, y: 1.95, z: 0.1, rz: 0.15 }));
  fig.add(box(0.3, 0.4, 0.08, bronze, { x: -0.52, y: 1.55, z: 0.25 }));
}
