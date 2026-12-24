// Bancos, farolas, papeleras, árboles y columpios de este mapa.
import * as THREE from 'three';
import { mat, mesh, box } from '../../../core/utils.js';
import { LAYOUT } from '../../layout.js';
import { bench, tree, lamps, bin } from '../props.js';
import { rampa } from '../solidos.js';
import { palmera, caja } from './piezas.js';
import { G } from '../../../graficos/registro.js';

export function construirMobiliario(ctx) {
  const cristalPatio = ctx.anchors.lampGlass;
  ctx.anchors.benches = LAYOUT.benches.map((b) => bench(ctx, b));
  LAYOUT.trees.forEach((t) => tree(ctx, t));
  LAYOUT.palmeras.forEach((p) => palmera(ctx, p));
  LAYOUT.bins.forEach((b) => bin(ctx, b));
  lamps(ctx);
  // las farolas estrenan cristal propio: que los apliques del patio usen el mismo
  if (cristalPatio) ctx.root.traverse((o) => { if (o.material === cristalPatio) o.material = ctx.anchors.lampGlass; });
  columpios(ctx);
  seto(ctx);
}

function columpios(ctx) {
  const J = LAYOUT.juegos, hierro = { superficie: 'hierro' }, rojo = mat(0xc8423a, hierro), azul = mat(0x3a6ec8, hierro), amarillo = mat(0xe8c24a, hierro);
  const x = J.x0 + 6, z = J.z0 + 4;
  const tx = J.x1 - 6, tz = J.z1 - 5;
  // Choque de asientos, patas y rampa del tobogán (igual en todos los niveles)
  for (const o of [-0.7, 0.7]) ctx.physics.addBoxAt(x + o, 0.46, z, 0.5, 0.07, 0.22, 'columpio');
  for (const s of [-1.63, 1.63]) for (const l of [-1, 1]) for (let i = 0; i < 6; i++) ctx.physics.addCyl(x + s, z + l * (0.88 - i * 0.16), 0.06, i * 0.4, (i + 1) * 0.4, 'columpio', { perch: false });
  rampa(ctx.physics, { x0: tx - 0.4, x1: tx + 0.4, z0: tz + 0.6, z1: tz + 3.3 }, 1.7, 0.12, 10, 'slide');
  if (G.vehiculos) {
    G.vehiculos.iniciar(ctx.game).columpios(ctx, x, z, tx, tz);
    ctx.physics.addBoxAt(x, 2.3, z, 3.4, 0.1, 0.16, 'railing');
    ctx.physics.addBox(tx - 0.6, 0, tz - 0.6, tx + 0.6, 1.7, tz + 0.6, 'slide');
    return;
  }
  for (const s of [-1.6, 1.6]) for (const l of [-1, 1]) ctx.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 6), rojo, { x: x + s, y: 1.18, z: z + l * 0.45, rx: -l * 0.37 }));
  ctx.add(box(3.4, 0.1, 0.1, rojo, { x, y: 2.35, z })); ctx.physics.addBoxAt(x, 2.3, z, 3.4, 0.1, 0.16, 'railing');
  for (const o of [-0.7, 0.7]) {
    ctx.add(box(0.5, 0.05, 0.22, azul, { x: x + o, y: 0.5, z }));
    for (const c of [-0.22, 0.22]) ctx.add(box(0.015, 1.85, 0.015, mat(0x444444), { x: x + o + c, y: 1.42, z }));
  }
  // Tobogán
  caja(ctx, { x0: tx - 0.6, x1: tx + 0.6, z0: tz - 0.6, z1: tz + 0.6 }, 0, 1.7, azul, 'slide');
  ctx.add(box(0.8, 0.08, 3.1, amarillo, { x: tx, y: 0.92, z: tz + 1.95, rx: 0.56 }));
  for (const s of [-0.55, 0.55]) ctx.add(box(0.06, 0.8, 1.2, rojo, { x: tx + s, y: 2.1, z: tz }));
}

function seto(ctx) {
  const verde = mat(0x4c7a3a, { flatShading: true });
  for (const [x0, x1] of [[-17.5, -2.2], [2.2, 6.2]]) {
    if (G.vegetacion) {
      G.vegetacion.seto(ctx, { x0, x1, z: 21.55 });
      ctx.physics.addBox(x0, 0, 21.3, x1, 0.7, 21.8, 'hedge');
    } else caja(ctx, { x0, x1, z0: 21.3, z1: 21.8 }, 0, 0.7, verde, 'hedge');
  }
}
