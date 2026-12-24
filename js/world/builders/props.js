// Mobiliario urbano: bancos, árboles, farolas, papeleras, quiosco,
// jardinera, cables con postes. Todo posable.
import * as THREE from 'three';
import { mat, mesh, box, pick } from '../../core/utils.js';
import { LAYOUT } from '../layout.js';
import { cajaGirada, muebleGirado, tejado } from './solidos.js';
import { G } from '../../graficos/registro.js';

export function buildProps(ctx) {
  ctx.anchors.benches = LAYOUT.benches.map((b) => bench(ctx, b));
  LAYOUT.trees.forEach((t) => tree(ctx, t));
  lamps(ctx);
  LAYOUT.bins.forEach((b) => bin(ctx, b));
  kiosk(ctx, LAYOUT.kiosk);
  LAYOUT.flowerBeds.forEach((f) => flowerBed(ctx, f));
  wires(ctx);
}

export function bench(ctx, { x, z, ry }) {
  if (G.vehiculos) G.vehiculos.iniciar(ctx.game).banco(x, z, ry);
  else bancoClasico(ctx, x, z, ry);
  // seat: delante = +z local; respaldo en -z
  const fwd = [Math.sin(ry), Math.cos(ry)];
  ctx.physics.addOrientedBox(x, z, ry, 1.9, 0.48, 0, 0.48, 'bench');
  ctx.physics.addOrientedBox(x - fwd[0] * 0.27, z - fwd[1] * 0.27, ry, 1.9, 0.08, 0.48, 0.9, 'bench-back');
  return { x, z, ry, seat: { x: x + fwd[0] * 0.05, y: 0.48, z: z + fwd[1] * 0.05 }, fwd };
}

function bancoClasico(ctx, x, z, ry) {
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = ry;
  const wood = mat(0x8a5a35), iron = mat(0x2d2d2d, { metalness: 0.5, roughness: 0.5 });
  for (let i = 0; i < 3; i++) g.add(box(1.9, 0.05, 0.13, wood, { y: 0.45, z: -0.16 + i * 0.16 }));
  for (let i = 0; i < 2; i++) g.add(box(1.9, 0.1, 0.04, wood, { y: 0.66 + i * 0.16, z: -0.27, rx: -0.15 }));
  for (const sx of [-0.8, 0.8]) {
    g.add(box(0.06, 0.45, 0.5, iron, { x: sx, y: 0.22 }));
    g.add(box(0.06, 0.45, 0.05, iron, { x: sx, y: 0.67, z: -0.27 }));
  }
  ctx.add(g);
}

export function tree(ctx, { x, z }) {
  const s = 0.85 + ctx.rng() * 0.4;
  const trunkH = 3.2 * s;
  const bark = mat(0x5a4030), clasico = !G.vegetacion;   // con vegetación realista solo se calculan medidas
  if (clasico) ctx.add(mesh(new THREE.CylinderGeometry(0.16 * s, 0.25 * s, trunkH, 7), bark, { x, y: trunkH / 2, z }));
  // Alcorque
  if (clasico) ctx.add(box(1.4, 0.06, 1.4, mat(0x6a4a32, { superficie: 'tierra' }), { x, y: ctx.physics.groundAt(x, z, 0.3, 0).y + 0.03, z }));   // sobre la acera, si la hay
  const leafColors = [0x4f7f3a, 0x5d8e40, 0x46733a, 0x6a9a48];
  const blobs = 4 + Math.floor(ctx.rng() * 3);
  let top = 0, alta = null;
  const copas = [];
  for (let i = 0; i < blobs; i++) {
    const r = (1.1 + ctx.rng() * 0.6) * s;
    const a = ctx.rng() * Math.PI * 2, d = ctx.rng() * 1.0 * s;
    const y = trunkH + 0.3 + ctx.rng() * 1.6 * s;
    if (clasico) ctx.add(mesh(new THREE.IcosahedronGeometry(r, 1),
      mat(pick(leafColors), { flatShading: true }), { x: x + Math.cos(a) * d, y, z: z + Math.sin(a) * d }));
    const bola = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, r: r * 0.5, y: y + r * 0.88 };
    copas.push(bola);
    if (!alta || bola.y > alta.y) alta = bola;
    top = Math.max(top, y + r * 0.8);
  }
  // Ramas (posaderos dentro de la copa)
  const branchY = trunkH + 0.1, ramas = [];
  for (let i = 0; i < 2; i++) {
    const a = ctx.rng() * Math.PI;
    ramas.push(a);
    if (clasico) ctx.add(mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.8 * s, 5), bark,
      { x, y: branchY + i * 0.6, z, rz: Math.PI / 2, ry: a }));
    ctx.physics.addOrientedBox(x, z, a, 1.8 * s, 0.16, 0, branchY + i * 0.6 + 0.06, 'tree-branch', { solid: false });
  }
  G.vegetacion?.arbol(ctx, { x, z, s, cima: top, ramas });
  ctx.physics.addCyl(x, z, 0.25 * s, 0, trunkH, 'tree-trunk');
  if (clasico) for (const c of copas) ctx.physics.addCyl(c.x, c.z, c.r, c.y - 0.3, c.y, c === alta ? 'tree-top' : 'tree-hojas', { solid: false, ia: c === alta });
  else ctx.physics.addCyl(x, z, 1.3 * s, top - 0.6, top - 0.25, 'tree-top', { solid: false });
}

export function lamps(ctx) {
  const iron = mat(0x23282b, { metalness: 0.6, roughness: 0.45 });
  const V = G.vehiculos?.iniciar(ctx.game);
  const glass = V ? V.cristalFarola : new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffc860, emissiveIntensity: 0.0, roughness: 0.3 });
  ctx.anchors.lampGlass = glass;
  ctx.anchors.lampPositions = [];
  for (const { x, z } of LAYOUT.lamps) {
    const H = 4.2;
    ctx.physics.addCyl(x, z, 0.13, 0, H, 'lamp-post');
    ctx.physics.addCyl(x, z, 0.26, H, H + 0.86, 'lamp');
    ctx.anchors.lampPositions.push({ x, y: H + 0.3, z });
    if (V) { V.farola(x, z); continue; }
    ctx.add(mesh(new THREE.CylinderGeometry(0.07, 0.12, H, 8), iron, { x, y: H / 2, z }));
    ctx.add(mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.4, 8), iron, { x, y: 0.2, z }));
    const lantern = mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.5, 6), glass, { x, y: H + 0.3, z });
    ctx.add(lantern);
    const cap = mesh(new THREE.ConeGeometry(0.32, 0.3, 6), iron, { x, y: H + 0.7, z });
    ctx.add(cap);
    ctx.add(mesh(new THREE.SphereGeometry(0.06, 6, 4), iron, { x, y: H + 0.88, z }));
  }
}

export function bin(ctx, { x, z }) {
  if (G.vehiculos) G.vehiculos.iniciar(ctx.game).papelera(x, z);
  else {
    const green = mat(0x2f5a3a, { metalness: 0.3, roughness: 0.6 });
    ctx.add(mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.85, 12, 1, true), green, { x, y: 0.5, z }));
    ctx.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 6), green, { x: x + 0.3, y: 0.48, z }));
    ctx.add(mesh(new THREE.CircleGeometry(0.26, 12), mat(0x1a1a1a), { x, y: 0.85, z, rx: -Math.PI / 2 }));
  }
  ctx.physics.addCyl(x, z, 0.3, 0, 0.92, 'bin');
  const it = ctx.interactable({
    id: 'bin', label: 'Rebuscar en la papelera',
    pos: { x, y: 0.92, z }, radius: 0.7, next: 0,
    action(game) {
      if (game.time < this.next) { game.events.emit('toast', { text: 'Aquí ya no queda nada… de momento' }); return; }
      this.next = game.time + 25;
      const loot = pick(['fry', 'fry', 'churro', 'paper', 'butt', 'croissant', 'crumb']);
      const n = loot === 'crumb' ? 6 : 1;
      for (let i = 0; i < n; i++) game.items.spawn(loot, { x: x + (Math.random() - 0.5) * 0.8, y: 0.95, z: z + (Math.random() - 0.5) * 0.8 }, true);
      game.audio?.rustle();
      game.events.emit('rummage', { loot });
    },
  });
  return it;
}

function quioscoClasico() {
  const g = new THREE.Group();
  const green = mat(0x2e5d4b, { superficie: 'hierro' }), cream = mat(0xefe6cf, { superficie: 'hierro' });
  g.add(box(2.6, 2.4, 2, green, { y: 1.2 }));
  g.add(box(2.7, 0.1, 0.6, cream, { y: 1.0, z: 1.25 }));  // mostrador
  g.add(box(2.2, 1.0, 0.05, mat(0x1d2a33), { y: 1.7, z: 1.01 }));
  const roof = mesh(new THREE.ConeGeometry(2.3, 0.9, 4), green, { y: 2.85, ry: Math.PI / 4 });
  g.add(roof);
  // periódicos y revistas
  const cols = [0xc8423a, 0x3a6ec8, 0xe8d24a, 0xf2f2f2, 0x6a3a8a];
  for (let i = 0; i < 9; i++) g.add(box(0.28, 0.02, 0.36, mat(cols[i % cols.length]), { x: -1.1 + i * 0.27, y: 1.07, z: 1.25, ry: (Math.random() - 0.5) * 0.3 }));
  return g;
}

function kiosk(ctx, { x, z, ry }) {
  const g = G.vehiculos ? G.vehiculos.iniciar(ctx.game).quiosco() : quioscoClasico();
  g.position.set(x, 0, z); g.rotation.y = ry;
  ctx.add(g);
  muebleGirado(ctx.physics, { x, z, ry, w: 2.6, d: 2 }, 0, 2.4, 'kiosk', 'kiosk');
  tejado(ctx.physics, G.vehiculos ? { x, z, ry, w: 3, d: 2.5 } : { x, z, ry, w: 3.25, d: 3.25 }, 2.4, 0.8, 5, 'kiosk-roof', { resto: 'kiosk' });
  ctx.anchors.kiosk = { x, z };
  // Coger un periódico del mostrador
  const front = { x: x + Math.sin(ry) * 1.3, z: z + Math.cos(ry) * 1.3 };
  ctx.interactable({
    id: 'kiosk', label: 'Coger un periódico', pos: { x: front.x, y: 1.0, z: front.z }, radius: 1.1, next: 0,
    action(game, player) {
      if (player.carried) return;
      if (game.time < this.next) { game.events.emit('toast', { text: 'El quiosquero te vigila… espera un poco' }); return; }
      this.next = game.time + 8;
      const it = game.items.spawn('newspaper', player.pos.clone());
      player._pickUp(it);
      game.events.emit('toast', { text: 'Llévaselo a alguien que lea en un banco' });
    },
  });
  // Mostrador posable
  cajaGirada(ctx.physics, { x: front.x, z: front.z, ry, w: 2.7, d: 0.6 }, 1, 1.07, 'kiosk-counter', { solid: false });
}

function flowerBed(ctx, { x, z, r }) {
  const stone = mat(0xc9bfa9, { superficie: 'piedra' });
  ctx.add(mesh(new THREE.CylinderGeometry(r, r, 0.45, 24, 1, true), stone, { x, y: 0.225, z }));
  ctx.add(mesh(new THREE.RingGeometry(r - 0.2, r, 24), stone, { x, y: 0.45, z, rx: -Math.PI / 2 }));
  ctx.add(mesh(new THREE.CircleGeometry(r - 0.2, 24), mat(0x5a3e2a, { superficie: 'tierra' }), { x, y: 0.38, z, rx: -Math.PI / 2 }));
  const fcols = [0xe84a5f, 0xffd166, 0xf6f5f1, 0xb56be0, 0xff8c42];
  G.vegetacion?.parterre(ctx, { x, z, r });
  if (!G.vegetacion) for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.random() * (r - 0.35);
    const fx = x + Math.cos(a) * d, fz = z + Math.sin(a) * d;
    ctx.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.3, 3), mat(0x3f7a3a), { x: fx, y: 0.52, z: fz, cast: false }));
    ctx.add(mesh(new THREE.IcosahedronGeometry(0.06, 0), mat(pick(fcols)), { x: fx, y: 0.68, z: fz, cast: false }));
  }
  ctx.physics.addRing(x, z, r - 0.2, r, 0, 0.45, 'planter');
  ctx.physics.addCyl(x, z, r - 0.2, 0, 0.38, 'flowerbed', { solid: false });
}

// Cables (posaderos clásicos de palomas). Siempre alineados con los ejes.
function wires(ctx) {
  const wood = mat(0x6b5136, { superficie: 'madera' }), black = mat(0x151515);
  const poles = [];
  const pole = (x, z, h) => {
    if (G.vehiculos) ctx.add(G.vehiculos.poste(x, z, h));
    else {
      ctx.add(mesh(new THREE.CylinderGeometry(0.1, 0.14, h, 7), wood, { x, y: h / 2, z }));
      ctx.add(box(0.9, 0.08, 0.08, wood, { x, y: h - 0.3, z }));
    }
    ctx.physics.addCyl(x, z, 0.14, 0, h, 'pole');
    ctx.physics.addCyl(x, z, 0.14, h, h + 0.05, 'pole-top');
    poles.push({ x, z, h });
  };
  const cable = (ax, az, bx, bz, y) => {
    const len = Math.hypot(bx - ax, bz - az);
    const alongX = Math.abs(bx - ax) > Math.abs(bz - az);
    const m = mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 4), black,
      { x: (ax + bx) / 2, y, z: (az + bz) / 2, rz: alongX ? Math.PI / 2 : 0, rx: alongX ? 0 : Math.PI / 2, cast: true });
    ctx.add(m);
    const pad = 0.12;
    if (alongX) ctx.physics.addBox(Math.min(ax, bx), y - 0.05, az - pad, Math.max(ax, bx), y + 0.01, az + pad, 'wire', { solid: false });
    else ctx.physics.addBox(ax - pad, y - 0.05, Math.min(az, bz), ax + pad, y + 0.01, Math.max(az, bz), 'wire', { solid: false });
  };
  // A lo largo de la acera sur y norte, sobre la calzada
  const zS = 32.45, H = 6.5;
  for (const zz of [zS, -zS]) {
    pole(-24, zz, H); pole(-8, zz, H); pole(8, zz, H); pole(24, zz, H);
    for (const [a, b] of [[-24, -8], [-8, 8], [8, 24]]) {
      cable(a, zz + 0.4, b, zz + 0.4, H - 0.3);
      cable(a, zz - 0.4, b, zz - 0.4, H - 0.3);
    }
  }
  ctx.anchors.poles = poles;
}
