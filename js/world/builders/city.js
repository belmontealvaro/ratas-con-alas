// Resto de la ciudad: manzanas de relleno alrededor de la plaza para que
// desde los tejados no se vea el vacío. Pocas mallas y materiales (se fusionan).
import * as THREE from 'three';
import { mesh, mat } from '../../core/utils.js';
import { facadeTexture } from '../textures.js';

export function buildCity(ctx) {
  const rng = ctx.rng;
  const cols = ['#d9b98a', '#c98a6a', '#e6dcc6', '#b9a487', '#d6a77a', '#c7c2b2'];
  // Unos pocos materiales compartidos
  const mats = cols.map((c, i) => {
    const t = facadeTexture(c, '#4a5a3a', 100 + i, 1, 3);
    t.repeat.set(3, 5);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
  });
  const roofMat = mat(0x8a6a58);
  const LIM = 47, FAR = 110, STEP = 16;
  for (let x = -FAR; x < FAR; x += STEP) {
    for (let z = -FAR; z < FAR; z += STEP) {
      const cx = x + STEP / 2, cz = z + STEP / 2;
      if (Math.abs(cx) < LIM + STEP / 2 && Math.abs(cz) < LIM + STEP / 2) continue;   // la plaza y su anillo
      if (Math.abs(cz) < 8 && Math.abs(cx) < 70) continue;                              // calles laterales
      if (Math.abs(cx) < 5 || Math.abs(cz) < 5) continue;                               // avenidas
      const w = STEP - 4 - rng() * 2, d = STEP - 4 - rng() * 2;
      const h = 10 + Math.floor(rng() * 5) * 3.2;
      const m = mesh(new THREE.BoxGeometry(w, h, d), mats[Math.floor(rng() * mats.length)], { x: cx, y: h / 2, z: cz });
      ctx.add(m);
      ctx.add(mesh(new THREE.BoxGeometry(w + 0.4, 0.4, d + 0.4), roofMat, { x: cx, y: h + 0.2, z: cz }));
      ctx.physics.addBox(cx - w / 2, 0, cz - d / 2, cx + w / 2, h + 0.4, cz + d / 2, 'roof');
    }
  }
}
