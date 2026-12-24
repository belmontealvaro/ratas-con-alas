// Fuente central de tres pisos con agua animada y chorros de partículas.
// Etiquetas de colisión: 'fountain-rim' (borde), 'fountain-water' (dentro del agua),
// 'fountain-bowl' (tazas), 'fountain-top' (remate).
import * as THREE from 'three';
import { mat, mesh, rand } from '../../core/utils.js';
import { LAYOUT } from '../layout.js';
import { G } from '../../graficos/registro.js';
import { torno } from './torno.js';

export function buildFountain(ctx) {
  const F = LAYOUT.fountain;
  const stone = mat(0xcfc5b0, { roughness: 0.8, superficie: 'piedra' });
  const stoneDark = mat(0xb3a891, { roughness: 0.85, superficie: 'piedra' });
  const g =new THREE.Group();
  g.position.set(F.x, 0, F.z);
  ctx.add(g);

  // Pilón: paredes exterior e interior + borde
  g.add(mesh(new THREE.CylinderGeometry(F.rOut, F.rOut + 0.08, F.rim, 48, 1, true), stone, { y: F.rim / 2 }));
  g.add(mesh(new THREE.CylinderGeometry(F.rIn, F.rIn, F.rim, 48, 1, true), stoneDark, { y: F.rim / 2 }));
  const rimTop = mesh(new THREE.RingGeometry(F.rIn, F.rOut + 0.04, 48, 1), stone, { y: F.rim, rx: -Math.PI / 2 });
  g.add(rimTop);
  const floorM = mesh(new THREE.CircleGeometry(F.rIn, 48), mat(0x6f8f8a, { superficie: 'gresite' }), { y: F.floor, rx: -Math.PI / 2 });
  g.add(floorM);

  ctx.physics.addRing(F.x, F.z, F.rIn, F.rOut, 0, F.rim, 'fountain-rim');
  ctx.physics.addCyl(F.x, F.z, F.rIn, 0, F.floor, 'fountain-water', { solid: false });

  // Monedas en el fondo
  const coinMat = mat(0xd4af37, { metalness: 0.9, roughness: 0.3 });
  for (let i = 0; i < 40; i++) {
    const a = rand(0, Math.PI * 2), r = rand(1.2, F.rIn - 0.2);
    g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.01, 8), coinMat,
      { x: Math.cos(a) * r, y: F.floor + 0.01, z: Math.sin(a) * r, rx: rand(-0.2, 0.2), cast: false }));
  }

  // Columna y tazas
  const lathe = (pts, m, y) => mesh(torno(pts, 32), m, { y });
  g.add(lathe([[0.9, 0], [0.7, 0.2], [0.45, 0.4], [0.4, 1.2], [0.5, 1.3]], stone, F.floor));
  g.add(lathe([[0.3, 0], [1.0, 0.05], [1.6, 0.18], [1.65, 0.3], [1.5, 0.3], [0.9, 0.2], [0.3, 0.2]], stone, 1.45));
  g.add(lathe([[0.25, 0], [0.22, 0.8], [0.3, 0.9]], stone, 1.65));
  g.add(lathe([[0.2, 0], [0.6, 0.05], [0.95, 0.15], [0.9, 0.24], [0.2, 0.18]], stone, 2.5));
  g.add(lathe([[0.15, 0], [0.12, 0.5], [0.22, 0.6], [0.0, 0.75]], stone, 2.7));
  ctx.physics.addCyl(F.x, F.z, 0.45, 0, 1.45, 'fountain-column');
  ctx.physics.addCyl(F.x, F.z, 1.6, 1.45, 1.75, 'fountain-bowl');
  ctx.physics.addCyl(F.x, F.z, 0.25, 1.75, 2.5, 'fountain-column');
  ctx.physics.addCyl(F.x, F.z, 0.95, 2.5, 2.72, 'fountain-bowl');
  ctx.physics.addCyl(F.x, F.z, 0.2, 2.72, 3.45, 'fountain-top');

  // Agua del pilón (ondulante)
  const waterGeo = new THREE.RingGeometry(0.05, F.rIn, 64, 10);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x4b9fc4, transparent: true, opacity: 0.78, roughness: 0.08, metalness: 0.15,
    userData: { superficie: 'agua', opciones: { anillo: [F.x, F.z, 1.8] } },
  });
  const water = mesh(waterGeo, waterMat, { y: F.water, rx: -Math.PI / 2, cast: false });
  water.userData.dynamic = true;
  g.add(water);
  // agua en las tazas
  const bowlWater1 = mesh(new THREE.CircleGeometry(1.5, 32), waterMat, { y: 1.72, rx: -Math.PI / 2, cast: false });
  const bowlWater2 = mesh(new THREE.CircleGeometry(0.85, 24), waterMat, { y: 2.7, rx: -Math.PI / 2, cast: false });
  g.add(bowlWater1, bowlWater2);

  const base = waterGeo.attributes.position.array.slice();
  ctx.onUpdate((dt, t) => {
    const p = waterGeo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const x = base[i], y = base[i + 1];
      const r = Math.hypot(x, y);
      p[i + 2] = Math.sin(r * 5 - t * 3) * 0.015 + Math.sin(x * 2 + t * 1.3) * 0.008;
    }
    waterGeo.attributes.position.needsUpdate = true;
    waterGeo.computeVertexNormals();
  });

  // Chorros (partículas)
  const N = 700;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const spawn = (i) => {
    const kind = Math.random();
    if (kind < 0.45) {        // chorro superior
      pos[i * 3] = 0; pos[i * 3 + 1] = 3.4; pos[i * 3 + 2] = 0;
      const a = rand(0, Math.PI * 2), s = rand(0.3, 0.7);
      vel[i * 3] = Math.cos(a) * s; vel[i * 3 + 1] = rand(1.8, 2.6); vel[i * 3 + 2] = Math.sin(a) * s;
    } else if (kind < 0.8) {  // desborde de la taza grande
      const a = rand(0, Math.PI * 2);
      pos[i * 3] = Math.cos(a) * 1.62; pos[i * 3 + 1] = 1.74; pos[i * 3 + 2] = Math.sin(a) * 1.62;
      vel[i * 3] = Math.cos(a) * 0.35; vel[i * 3 + 1] = 0; vel[i * 3 + 2] = Math.sin(a) * 0.35;
    } else {                  // desborde de la taza pequeña
      const a = rand(0, Math.PI * 2);
      pos[i * 3] = Math.cos(a) * 0.95; pos[i * 3 + 1] = 2.72; pos[i * 3 + 2] = Math.sin(a) * 0.95;
      vel[i * 3] = Math.cos(a) * 0.25; vel[i * 3 + 1] = 0; vel[i * 3 + 2] = Math.sin(a) * 0.25;
    }
    life[i] = 3;
  };
  for (let i = 0; i < N; i++) { spawn(i); life[i] = Math.random() * 3; }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pMat = new THREE.PointsMaterial({ color: 0xdff3ff, size: 0.07, transparent: true, opacity: 0.8, depthWrite: false });
  G.superficies?.gotas(pMat);
  const points = new THREE.Points(pGeo, pMat);
  points.frustumCulled = false;
  g.add(points);

  ctx.onUpdate((dt) => {
    for (let i = 0; i < N; i++) {
      life[i] -= dt;
      vel[i * 3 + 1] -= 9.8 * dt;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const r = Math.hypot(pos[i * 3], pos[i * 3 + 2]);
      const y = pos[i * 3 + 1];
      const floor = r < 0.9 ? 2.7 : r < 1.55 ? 1.72 : F.water;
      if ((y < floor && vel[i * 3 + 1] < 0 && y > floor - 0.3) || y < F.water || life[i] <= 0) spawn(i);
    }
    pGeo.attributes.position.needsUpdate = true;
  });

  ctx.anchors.fountain = { x: F.x, z: F.z, rIn: F.rIn, rOut: F.rOut, rim: F.rim, water: F.water };
}
