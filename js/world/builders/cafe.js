// Terraza de café: mesas con sombrilla. Los comensales y sus platos
// los gestiona el sistema de humanos (ver entities/Humans.js).
import * as THREE from 'three';
import { mat, mesh, box, canvasTexture } from '../../core/utils.js';
import { LAYOUT } from '../layout.js';
import { lona } from './solidos.js';
import { G } from '../../graficos/registro.js';

const metal = mat(0xb9b9b9, { metalness: 0.7, roughness: 0.35 });
const top = mat(0xf1efe8);
const umbrellaCols = [0xc0392b, 0xf1efe8, 0x2d6a4f];

export function buildCafe(ctx) {
  const C = LAYOUT.cafe;
  ctx.anchors.cafeTables = [];

  // Tarima de la terraza
  const planks = canvasTexture(256, 256, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      const l = 38 + Math.random() * 10;
      g.fillStyle = `hsl(28,38%,${l}%)`; g.fillRect(0, i * 32, w, 32);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, i * 32 + 30, w, 2);
      g.fillRect(Math.random() * w, i * 32, 2, 30);
    }
  }, { repeat: [3, 3] });
  const deck = box(8.5, 0.06, 8.5, new THREE.MeshStandardMaterial({ map: planks, roughness: 0.85, userData: { superficie: 'tarima' } }), { x: C.x - 1, y: 0.02, z: C.z + 0.5, cast: false });
  ctx.add(deck);
  ctx.physics.addBoxAt(C.x - 1, 0, C.z + 0.5, 8.5, 0.05, 8.5, 'cafe-tarima');

  C.tables.forEach((t, i) => cafeTable(ctx, t, i));
}

/** Mesa de terraza con dos sillas. t: { x, z, giro?, model? }; sombrilla: color o null. */
export function cafeTable(ctx, t, i, { sombrilla = umbrellaCols[i % 3] } = {}) {
    const TH = 0.75;
    const V = G.vehiculos?.iniciar(ctx.game), blanca = !!t.model?.granny;     // los abuelos, con sillas de plástico
    if (V) V.mesa(t.x, t.z, t.giro ?? i * 1.3, blanca);
    else {
    ctx.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 20), top, { x: t.x, y: TH, z: t.z }));
    ctx.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, TH, 6), metal, { x: t.x, y: TH / 2, z: t.z }));
    ctx.add(mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.03, 12), metal, { x: t.x, y: 0.02, z: t.z }));
    }
    // tablero y pie por separado: por debajo de la mesa se pasa andando
    ctx.physics.addCyl(t.x, t.z, 0.45, TH - 0.05, TH + 0.02, 'cafe-table');
    ctx.physics.addCyl(t.x, t.z, 0.06, 0, TH - 0.05, 'cafe-pie');

    // Sombrilla
    if (sombrilla !== null) {
    const UH = 2.3;
    if (V) V.sombrilla(t.x, t.z, sombrilla);
    else {
    ctx.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, UH - TH, 6), metal, { x: t.x, y: TH + (UH - TH) / 2, z: t.z }));
    const canopy = mesh(new THREE.ConeGeometry(1.35, 0.5, 8, 1, true), mat(sombrilla, { side: THREE.DoubleSide }),
      { x: t.x, y: UH + 0.2, z: t.z });
    ctx.add(canopy);
    }
    lona(ctx.physics, t.x, t.z, 1.3, UH + 0.45, 0.5, 'umbrella', 'cafe-lona');
    }

    // Sillas (2 por mesa)
    const seats = [];
    const giro = t.giro ?? i * 1.3;
    for (const a of [giro, giro + Math.PI]) {
      const cx = t.x + Math.cos(a) * 0.75, cz = t.z + Math.sin(a) * 0.75;
      const ry = Math.atan2(t.x - cx, t.z - cz); // mirando a la mesa
      if (V) V.silla(cx, cz, ry, blanca);
      else {
      const ch = new THREE.Group(); ch.position.set(cx, 0, cz); ch.rotation.y = ry;
      ch.add(box(0.42, 0.04, 0.42, metal, { y: 0.46 }));
      ch.add(box(0.42, 0.45, 0.04, metal, { y: 0.7, z: -0.2 }));
      for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]])
        ch.add(box(0.03, 0.46, 0.03, metal, { x: lx, y: 0.23, z: lz }));
      ctx.add(ch);
      }
      ctx.physics.addCyl(cx, cz, 0.22, 0, 0.48, 'chair');
      seats.push({ x: cx, z: cz, ry, y: 0.48 });
    }
    ctx.anchors.cafeTables.push({ x: t.x, z: t.z, topY: TH + 0.02, seats, model: t.model });
}
