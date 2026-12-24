// Resto de la ciudad: manzanas de relleno alrededor de la plaza para que
// desde los tejados no se vea el vacío. Pocas mallas y materiales (se fusionan).
import * as THREE from 'three';
import { CONFIG } from '../../config.js';
import { mesh, mat, seeded } from '../../core/utils.js';
import { G } from '../../graficos/registro.js';
import { facadeTexture } from '../textures.js';

export function buildCity(ctx) {
  const rng = ctx.rng;
  const cols = ['#d9b98a', '#c98a6a', '#e6dcc6', '#b9a487', '#d6a77a', '#c7c2b2'];
  // Unos pocos materiales compartidos
  const mats = cols.map((c, i) => {
    if (G.fachadas) return G.fachadas.lejana(ctx, { color: c, ancho: 2.5, alto: 3.2, estilo: 'plaza', semilla: 100 + i, persiana: '#4a5a3a' });
    const t = facadeTexture(c, '#4a5a3a', 100 + i, 1, 3);
    t.repeat.set(3, 5);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
  });
  const roofMat = mat(0x8a6a58, { superficie: 'azotea' });
  const LIM = 47, FAR = 110, STEP = 16;
  const { sidewalkOuter, buildingDepth } = CONFIG.world, FONDO = sidewalkOuter + buildingDepth * 2 + 14.5;   // detrás de las casas que cierran las calles
  for (let gx = -FAR; gx < FAR; gx += STEP) {
    for (let z = -FAR; z < FAR; z += STEP) {
      const cx = gx + STEP / 2, cz = z + STEP / 2;
      if (Math.abs(cx) < LIM + STEP / 2 && Math.abs(cz) < LIM + STEP / 2) continue;   // la plaza y su anillo
      if (Math.abs(cz) < 8 && Math.abs(cx) < 70) continue;                              // calles laterales
      if (Math.abs(cx) < 5 || Math.abs(cz) < 5) continue;                               // avenidas
      let w = STEP - 4 - rng() * 2, x = cx; const d = STEP - 4 - rng() * 2;
      if (Math.abs(cz) < 8 && Math.abs(cx) - w / 2 < FONDO) { const fin = Math.abs(cx) + w / 2; w = fin - FONDO; x = Math.sign(cx) * (fin - w / 2); }
      const h = 10 + Math.floor(rng() * 5) * 3.2;
      const m = mesh(cajaFachada(w, h, d), mats[Math.floor(rng() * mats.length)], { x, y: h / 2, z: cz });
      ctx.add(m);
      ctx.add(mesh(new THREE.BoxGeometry(w + 0.4, 0.4, d + 0.4), roofMat, { x, y: h + 0.2, z: cz }));
      ctx.physics.addBox(x - w / 2, 0, cz - d / 2, x + w / 2, h + 0.4, cz + d / 2, 'roof');
    }
  }
  horizonte(ctx, mats, roofMat, FAR, STEP);
}

// Seis filas más de manzanas, ya fuera del límite de vuelo: desde el borde no se ve el vacío. Sin colisión.
function horizonte(ctx, mats, roofMat, dentro, paso) {
  const rng = seeded(43), fuera = dentro + paso * 6;
  for (let x = -fuera + paso / 2; x < fuera; x += paso) for (let z = -fuera + paso / 2; z < fuera; z += paso) {
    if (Math.max(Math.abs(x), Math.abs(z)) < dentro + 2) continue;
    const w = paso - 4 - rng() * 2, d = paso - 4 - rng() * 2, h = 10 + Math.floor(rng() * 5) * 3.2;
    ctx.add(mesh(cajaFachada(w, h, d), mats[Math.floor(rng() * mats.length)], { x, y: h / 2, z, cast: false }));
    ctx.add(mesh(new THREE.BoxGeometry(w + 0.4, 0.4, d + 0.4), roofMat, { x, y: h + 0.2, z, cast: false }));
  }
}

// Caja con las UV repartidas en ventanas de tamaño real (solo hace falta en realista)
function cajaFachada(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (!G.fachadas) return g;
  const uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ancho = Math.abs(n.getX(i)) > 0.5 ? d : w, tapa = Math.abs(n.getY(i)) > 0.5;
    uv.setXY(i, tapa ? 0.001 : (uv.getX(i) * Math.round(ancho / 2.5)) / 4, tapa ? 0.02 : (uv.getY(i) * Math.round(h / 3.2)) / 3);
  }
  return g;
}
