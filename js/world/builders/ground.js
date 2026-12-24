import * as THREE from 'three';
import { CONFIG } from '../../config.js';
import { mat, box } from '../../core/utils.js';
import { cobbleTexture, asphaltTexture, tileTexture } from '../textures.js';
import { LAYOUT } from '../layout.js';

export function buildGround(ctx) {
  const { plazaHalf: P, roadOuter: RO, sidewalkOuter: SO } = CONFIG.world;

  // Asfalto: todo el suelo base
  // (llega más allá de la niebla: desde el límite de vuelo no se ve el borde)
  const LADO = 1040, asfalto = asphaltTexture();
  asfalto.repeat.set(LADO * 3 / 26, LADO * 3 / 26);
  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(LADO, LADO),
    new THREE.MeshStandardMaterial({ map: asfalto, roughness: 0.95, userData: { superficie: 'asfalto' } }),
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.receiveShadow = true;
  ctx.add(asphalt);

  // Adoquines de la plaza
  const cob = cobbleTexture();
  cob.repeat.set(34, 34);
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(P * 2, P * 2),
    new THREE.MeshStandardMaterial({ map: cob, roughness: 0.82, bumpMap: cob, bumpScale: 3, userData: { superficie: 'adoquin' } }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.012;
  plaza.receiveShadow = true;
  ctx.add(plaza);

  // Bordillo de la plaza (visual, muy bajo: se pasa andando)
  const curbMat = mat(0xb8b2a6, { superficie: 'bordillo' });
  for (const s of [-1, 1]) {
    ctx.add(box(P * 2 + 0.3, 0.1, 0.3, curbMat, { x: 0, y: 0.05, z: s * (P + 0.15) }));
    ctx.add(box(0.3, 0.1, P * 2 + 0.3, curbMat, { x: s * (P + 0.15), y: 0.05, z: 0 }));
    ctx.physics.addBoxAt(0, 0, s * (P + 0.15), P * 2 + 0.3, 0.1, 0.3, 'sidewalk');
    ctx.physics.addBoxAt(s * (P + 0.15), 0, 0, 0.3, 0.1, P * 2, 'sidewalk');
  }

  // Acera exterior (baldosas) — anillo entre RO y SO
  const tile = tileTexture();
  const swMat = new THREE.MeshStandardMaterial({ map: tile, roughness: 0.9, userData: { superficie: 'acera' } });
  const w = SO - RO;
  const mk = (cx, cz, sx, sz) => {
    const m = box(sx, 0.12, sz, swMat.clone(), { x: cx, y: 0.06, z: cz });
    m.material.map = tile.clone(); m.material.map.needsUpdate = true;
    m.material.map.repeat.set(sx / 1.2, sz / 1.2);
    ctx.add(m);
    ctx.physics.addBoxAt(cx, 0, cz, sx, 0.12, sz, 'sidewalk');
  };
  const L = SO * 2 + 30;
  mk(0, -(RO + w / 2), L, w); mk(0, RO + w / 2, L, w);
  mk(-(RO + w / 2), 0, w, RO * 2); mk(RO + w / 2, 0, w, RO * 2);

  // Pasos de cebra
  const white = mat(0xeeeeea, { roughness: 0.7, superficie: 'pintura' });
  for (const c of LAYOUT.crossings) {
    for (let i = -3; i <= 3; i++) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.55, RO - P - 0.6), white);
      stripe.rotation.x = -Math.PI / 2;
      if (c.axis === 'z') stripe.position.set(i * 1.1, 0.015, c.z);
      else { stripe.rotation.z = Math.PI / 2; stripe.position.set(c.x, 0.015, i * 1.1); }
      stripe.receiveShadow = true;
      ctx.add(stripe);
    }
  }

  // Línea discontinua del carril
  const dash = mat(0xd9c36a, { roughness: 0.7, superficie: 'pintura' });
  const lane = (P + RO) / 2;
  for (let s = -lane + 2; s < lane - 2; s += 3) {
    for (const [x, z, rot] of [[s, lane, 0], [s, -lane, 0], [lane, s, 1], [-lane, s, 1]]) {
      if (Math.abs(s) < 4.5) continue; // no pintar sobre el paso de cebra
      const d = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.12), dash);
      d.rotation.x = -Math.PI / 2; d.rotation.z = rot ? Math.PI / 2 : 0;
      d.position.set(x, 0.014, z);
      ctx.add(d);
    }
  }
}
