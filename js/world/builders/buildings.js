// Edificios alrededor de la plaza: fachadas, balcones, cornisas y azoteas.
// Todo es "posable": la paloma puede aterrizar en balcones, barandillas,
// cornisas, chimeneas y tejados.
import * as THREE from 'three';
import { CONFIG } from '../../config.js';
import { mat, box, mesh } from '../../core/utils.js';
import { G } from '../../graficos/registro.js';
import { facadeTexture, groundFloorTexture, roofTexture } from '../textures.js';

let ROOF = null;   // material de azotea compartido

const PALETTE = [
  ['#e7c98f', '#3f6b4a'], ['#d98c6a', '#5b3a2a'], ['#efe3c8', '#2f5a7a'],
  ['#c9a27a', '#6b4a2a'], ['#e6b4a1', '#3f5a3a'], ['#f0d9a8', '#7a3a2a'],
  ['#bfc8b8', '#5a4a3a'], ['#e2a86a', '#2f4a5a'], ['#d6c6b0', '#3f6b4a'],
];

const FLOOR_H = 3.2;
const GROUND_H = 4;

export function buildBuildings(ctx) {
  const { sidewalkOuter: SO, buildingDepth: D } = CONFIG.world;
  const rng = ctx.rng;

  // Cada lado: centro de la línea de fachada, rotación, longitud, huecos (calles)
  const sides = [
    { pos: [0, 0, SO], rot: Math.PI, len: SO * 2 + D * 2, gaps: [] },              // sur
    { pos: [0, 0, -SO], rot: 0, len: SO * 2 + D * 2, gaps: [[-9.2, 11.9]] },        // norte (iglesia)
    { pos: [SO, 0, 0], rot: -Math.PI / 2, len: SO * 2, gaps: [[-4, 4]] },          // este
    { pos: [-SO, 0, 0], rot: Math.PI / 2, len: SO * 2, gaps: [[-4, 4]] },          // oeste
  ];

  let seed = 1;
  for (const side of sides) {
    const g = new THREE.Group();
    g.position.set(...side.pos);
    g.rotation.y = side.rot;
    ctx.add(g);

    let x = -side.len / 2;
    while (x < side.len / 2 - 2) {
      let w = 6 + Math.floor(rng() * 4) * 1.2;
      if (x + w > side.len / 2) w = side.len / 2 - x;
      // ¿cae en un hueco? Mapear coordenada local a la del eje del mundo
      const inGap = side.gaps.some(([a, b]) => {
        const s = localToAxis(side, x), e = localToAxis(side, x + w);
        const lo = Math.min(s, e), hi = Math.max(s, e);
        return hi > a && lo < b;
      });
      if (inGap) { x += 1.2; continue; }
      const floors = 3 + Math.floor(rng() * 4);
      makeBuilding(ctx, g, x + w / 2, w, D, floors, PALETTE[Math.floor(rng() * PALETTE.length)], seed++);
      x += w;
    }
  }

  // Edificios del fondo de las calles laterales, para cerrar la vista
  for (const sx of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(sx * (SO + D + 14), 0, 0);
    g.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    ctx.add(g);
    makeBuilding(ctx, g, 0, 12, D, 5, PALETTE[seed % PALETTE.length], seed++);
    // paredes laterales de la calle (medianeras sin ventanas visibles)
  }
}

// La coordenada x local de cada lado, expresada en el eje del mundo que recorre
function localToAxis(side, lx) {
  // rotación y: x local -> (cos r, -sin r) en (x, z) del mundo
  const c = Math.cos(side.rot), s = -Math.sin(side.rot);
  return Math.abs(c) > 0.5 ? side.pos[0] + lx * c : side.pos[2] + lx * s;
}

// Colisionador de un edificio girado: una caja sin dibujar que World mide y descarta
function molde(ctx, parent, w, h, d, x, y, z, tag, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  m.position.set(x, y, z);
  m.visible = false;
  m.userData.molde = true;
  parent.add(m); ctx.solid(m, tag, opts);
}

function azotea() {
  const m = new THREE.MeshStandardMaterial({ map: roofTexture(), roughness: 0.95 });
  m.userData.superficie = 'azotea';
  return m;
}

function makeBuilding(ctx, parent, cx, w, D, floors, [color, shutter], seed) {
  const H = GROUND_H + floors * FLOOR_H;
  const cols = Math.max(2, Math.round(w / 2.6));
  const plain = G.fachadas ? G.fachadas.estuco(color) : mat(new THREE.Color(color).getHex());
  if (!G.fachadas) {      // en realista la fachada se levanta al final, con sus balcones

  // Planta baja con tienda
  const gTex = groundFloorTexture(color, seed * 13);
  gTex.repeat.set(Math.max(1, Math.round(w / 7)), 1);
  const shop = new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.85, emissive: 0xffb060, emissiveIntensity: 0 });
  (ctx.anchors.shopMats ||= []).push(shop);
  const gMats = [plain, plain, plain, plain, shop, plain];
  const ground = mesh(new THREE.BoxGeometry(w, GROUND_H, D), gMats, { x: cx, y: GROUND_H / 2, z: -D / 2 });
  parent.add(ground);

  // Plantas superiores
  const fTex = facadeTexture(color, shutter, seed, 1, cols);
  fTex.repeat.set(1, floors);
  fTex.emissive.repeat.set(1, floors);
  fTex.rough.repeat.set(1, floors);
  const front = new THREE.MeshStandardMaterial({
    map: fTex, roughness: 1, roughnessMap: fTex.rough, metalness: 0.05,
    bumpMap: fTex, bumpScale: 1.2,
    emissive: 0xffffff, emissiveMap: fTex.emissive, emissiveIntensity: 0,
  });
  (ctx.anchors.windowMats ||= []).push(front);
  ROOF ||= azotea();
  const fMats = [plain, plain, ROOF, plain, front, plain];
  const upper = mesh(new THREE.BoxGeometry(w, H - GROUND_H, D), fMats, { x: cx, y: GROUND_H + (H - GROUND_H) / 2, z: -D / 2 });
  parent.add(upper);
  }

  // Un solo colisionador para todo el bloque
  molde(ctx, parent, w, H, D, cx, H / 2, -D / 2, 'roof');

  const balcones = new Set(), visto = !G.fachadas;      // visto: ¿se dibujan las piezas clásicas?
  const stone = mat(0xe9e1d0);
  const dark = mat(0x3a3a3a, { metalness: 0.4, roughness: 0.6 });

  // Imposta sobre la planta baja (repisa)
  const ledge = box(w, 0.22, 0.45, stone, { x: cx, y: GROUND_H + 0.11, z: 0.22 });
  ledge.visible = visto; parent.add(ledge); ctx.solid(ledge, 'ledge');

  // Cornisa en lo alto
  const cornice = box(w + 0.1, 0.35, 0.7, stone, { x: cx, y: H + 0.17, z: 0.25 });
  cornice.visible = visto; parent.add(cornice); ctx.solid(cornice, 'cornice');

  // Pretil de la azotea (delante y lados)
  const parH = 1.1, parT = 0.25;
  const par = [
    box(w, parH, parT, plain, { x: cx, y: H + parH / 2, z: -parT / 2 }),
    box(parT, parH, D, plain, { x: cx - w / 2 + parT / 2, y: H + parH / 2, z: -D / 2 }),
    box(parT, parH, D, plain, { x: cx + w / 2 - parT / 2, y: H + parH / 2, z: -D / 2 }),
  ];
  for (const p of par) { parent.add(p); ctx.solid(p, 'roof-edge'); }

  // Balcones
  const rng = ctx.rng;
  for (let f = 1; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      if (rng() > 0.45) continue;
      const bx = cx - w / 2 + (c + 0.5) * (w / cols);
      const by = GROUND_H + f * FLOOR_H;
      const slab = box(1.4, 0.12, 0.75, stone, { x: bx, y: by + 0.06, z: 0.375 });
      balcones.add(`${f},${c}`);
      slab.visible = visto; parent.add(slab); ctx.solid(slab, 'balcony');
      const rail = box(1.4, 0.05, 0.05, dark, { x: bx, y: by + 0.95, z: 0.72 });
      rail.visible = visto; parent.add(rail); ctx.solid(rail, 'railing');
      if (visto) for (let k = 0; k <= 6; k++) {
        parent.add(box(0.025, 0.85, 0.025, dark, { x: bx - 0.68 + k * (1.36 / 6), y: by + 0.52, z: 0.72 }, undefined));
      }
      // maceta a veces
      if (rng() < 0.5 && visto) {
        const pot = box(0.3, 0.25, 0.25, mat(0xa0522d), { x: bx + 0.4, y: by + 0.25, z: 0.45 });
        parent.add(pot);
        const plant = mesh(new THREE.IcosahedronGeometry(0.22, 0), mat(0x4f8a3a), { x: bx + 0.4, y: by + 0.5, z: 0.45 });
        parent.add(plant);
      }
    }
  }

  if (G.fachadas) {
    G.fachadas.edificioPlaza(ctx, parent, { cx, w, D, H, floors, cols, color, shutter, seed, balcones });
    const techo = new THREE.PlaneGeometry(w, D);
    parent.add(mesh(techo, ROOF ||= azotea(), { x: cx, y: H, z: -D / 2, rx: -Math.PI / 2 }));
  }

  // Toldo de la tienda
  if (rng() < 0.6) {
    const stripe = rng() < 0.5 ? 0x9b2d2d : 0x2d5a3a;
    const awning = box(Math.min(w - 1, 5), 0.08, 1.4, mat(stripe), { x: cx - w * 0.1, y: 3.1, z: 0.7, rx: 0.25 });
    parent.add(awning);
    // la lona cae hacia la calle: tres tramos que siguen la pendiente
    for (const i of [-1, 0, 1]) molde(ctx, parent, awning.geometry.parameters.width, 0.08, 0.45, awning.position.x, 3.1 - i * 0.115, 0.7 + i * 0.45, 'awning', { ia: i === 0 });
  }

  // Cosas en la azotea
  const roofY = H;
  const n = 1 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const t = rng();
    const rx = cx + (rng() - 0.5) * (w - 2);
    const rz = -1.5 - rng() * (D - 3);
    if (t < 0.45) {
      const ch = box(0.7, 1.4, 0.7, mat(0xa86a4a), { x: rx, y: roofY + 0.7, z: rz });
      parent.add(ch); ctx.solid(ch, 'chimney');
    } else if (t < 0.8) {
      const ac = box(1, 0.7, 0.6, mat(0xd8d8d8), { x: rx, y: roofY + 0.35, z: rz });
      parent.add(ac); ctx.solid(ac, 'ac-unit');
    } else {
      const mast = mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 5), dark, { x: rx, y: roofY + 1.25, z: rz });
      parent.add(mast);
      const bar = box(1.2, 0.04, 0.04, dark, { x: rx, y: roofY + 2.3, z: rz });
      parent.add(bar); ctx.solid(bar, 'antenna');
    }
  }
}
