// Objetos sueltos del mundo: migas, patatas, cruasanes, papeles…
// Los tipos se definen en config.js (ITEM_TYPES); su aspecto aquí (MESHES).
import * as THREE from 'three';
import { ITEM_TYPES } from '../config.js';
import { rand, pick } from '../core/utils.js';
import { LAYOUT, MAPA } from '../world/layout.js';
import { G } from '../graficos/registro.js';
import { puntoEnRect } from '../world/mapas/caminos.js';

const MAX_ITEMS = 140;
const GRAVEDAD = 9.8;

const MESHES = {
  crumb: (t) => new THREE.Mesh(new THREE.DodecahedronGeometry(t.size, 0), matFor(t.color)),
  seeds: (t) => new THREE.Mesh(new THREE.SphereGeometry(t.size * 0.6, 5, 3).scale(1, 0.6, 1.6), matFor(t.color)),
  fry: (t) => new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, t.size * 1.6), matFor(t.color)),
  croissant: (t) => {
    const g = new THREE.TorusGeometry(t.size * 0.6, t.size * 0.35, 6, 10, Math.PI * 1.2);
    g.rotateX(Math.PI / 2);
    return new THREE.Mesh(g, matFor(t.color));
  },
  churro: (t) => {
    const g = new THREE.CylinderGeometry(0.014, 0.014, t.size * 1.8, 6);
    g.rotateX(Math.PI / 2);
    return new THREE.Mesh(g, matFor(t.color));
  },
  newspaper: (t) => {
    const grp = new THREE.Group();
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.13), matFor(t.color));
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.004, 0.03), matFor(0xb03a3a));
    b.position.set(0, 0.011, 0.03); grp.add(a, b);
    return grp;
  },
  twig: (t) => {
    const g = new THREE.CylinderGeometry(0.007, 0.01, t.size * 1.6, 4);
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, matFor(t.color));
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, t.size * 0.6, 4).rotateX(Math.PI / 2).rotateY(0.6), matFor(t.color));
    b.position.set(0.02, 0, 0.03);
    const grp = new THREE.Group(); grp.add(m, b);
    return grp;
  },
  coin: (t) => {
    const g = new THREE.CylinderGeometry(t.size * 0.5, t.size * 0.5, 0.008, 12);
    return new THREE.Mesh(g, matFor(t.color, { metalness: 0.9, roughness: 0.25 }));
  },
  paper: (t) => new THREE.Mesh(new THREE.IcosahedronGeometry(t.size * 0.6, 0), matFor(t.color, { flatShading: true })),
  butt: (t) => {
    const grp = new THREE.Group();
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.03, 6).rotateX(Math.PI / 2), matFor(t.color));
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0072, 0.015, 6).rotateX(Math.PI / 2), matFor(0xd9822b));
    b.position.z = 0.02; grp.add(a, b);
    return grp;
  },
};

const mats = new Map();
function matFor(c, extra = {}) {
  const k = c + JSON.stringify(extra);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...extra }));
  return mats.get(k);
}

// Un modelo por tipo: cada objeto es una copia que comparte geometría y material
const modelos = new Map();
function crearMalla(type, def) {
  if (!modelos.has(type)) modelos.set(type, (MESHES[type] || MESHES.crumb)(def));
  return modelos.get(type).clone();
}

export class Items {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.group = new THREE.Group();
    game.scene.add(this.group);
  }

  init() {
    // Basurilla inicial por la plaza
    const O = MAPA.objetos;
    for (const [tipo, n] of O.sueltos) for (let i = 0; i < n; i++) { const p = puntoEnRect(pick(O.zonas)); this.spawn(tipo, { x: p.x, y: 0.5, z: p.z }); }
    for (const [tipo, x, z] of O.fijos) this.spawn(tipo, { x, y: 0.5, z });
  }

  spawn(type, p, toss = false, vel = null) {
    const def = ITEM_TYPES[type];
    if (!def) { console.warn('Item desconocido', type); return null; }
    if (this.list.length >= MAX_ITEMS) this._hacerSitio();
    const mesh = G.vehiculos ? G.vehiculos.iniciar(this.game).objeto(type) : crearMalla(type, def);
    mesh.castShadow = true;
    mesh.traverse((o) => { o.castShadow = true; });
    mesh.rotation.y = Math.random() * Math.PI * 2;
    mesh.position.set(p.x, p.y, p.z);
    this.group.add(mesh);
    const item = {
      type, def, mesh,
      pos: mesh.position,
      vel: vel ? vel.clone() : new THREE.Vector3(toss ? rand(-1, 1) : 0, toss ? rand(1, 2.5) : 0, toss ? rand(-1, 1) : 0),
      grounded: false, carriedBy: null, age: 0, reserved: null,
    };
    this.list.push(item);
    return item;
  }

  // Lleno: se va el más viejo del tipo que más abunda (así las migas no acaban con las ramitas)
  _hacerSitio() {
    const libres = this.list.filter((i) => !i.carriedBy && !i.keep), n = {};
    for (const i of libres) n[i.type] = (n[i.type] || 0) + 1;
    const sobra = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
    const old = libres.find((i) => i.type === sobra);
    if (old) this.remove(old);
  }

  remove(item) {
    const i = this.list.indexOf(item);
    if (i >= 0) this.list.splice(i, 1);
    item.mesh.removeFromParent();
    item.mesh.userData.soltar?.();
    item.removed = true;
  }

  nearest(pos, radius, filter = () => true) {
    let best = null, bd = radius;
    for (const it of this.list) {
      if (it.carriedBy || !filter(it)) continue;
      const d = Math.hypot(it.pos.x - pos.x, (it.pos.y - pos.y) * 0.5, it.pos.z - pos.z);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }

  attach(item, socket, carrier) {
    item.carriedBy = carrier;
    socket.add(item.mesh);
    item.mesh.position.set(0, 0, item.def.size * 0.5);
    item.mesh.rotation.set(0, 0, 0);
  }

  drop(item, worldPos, vel) {
    item.carriedBy = null;
    this.group.add(item.mesh);
    item.mesh.position.copy(worldPos);
    item.vel.copy(vel || new THREE.Vector3());
    item.grounded = false;
  }

  // Si se ha metido en un muro (venía de fuera), vuelve a donde estaba y rebota flojo
  _pared(it, x, y, z) {
    const phys = this.game.world.physics;
    if (!phys.pointInside(it.pos.x, y, it.pos.z) || phys.pointInside(x, y, z)) return;
    it.pos.x = x; it.pos.z = z;
    it.vel.x *= -0.2; it.vel.z *= -0.2;
  }

  update(dt) {
    const phys = this.game.world.physics;
    for (const it of [...this.list]) {
      if (it.carriedBy) continue;
      it.age += dt;
      if (it.grounded) continue;
      const antes = it.pos.y;
      it.vel.y -= GRAVEDAD * dt;
      it.pos.addScaledVector(it.vel, dt);
      this._pared(it, it.pos.x - it.vel.x * dt, Math.max(antes, it.pos.y) + 0.02, it.pos.z - it.vel.z * dt);
      // se busca suelo desde la altura anterior: así no atraviesa tejados ni mesas al caer rápido
      const g = phys.groundAt(it.pos.x, it.pos.z, Math.max(antes, it.pos.y) + 0.05, 0.05);
      const floor = g.collider?.tag === 'fountain-water' ? null : g.y;
      if (floor !== null && it.pos.y <= floor + 0.01) {
        it.pos.y = floor + 0.01;
        it.vel.set(0, 0, 0);
        it.grounded = true;
        it.surface = g.collider?.tag || 'ground';
      }
      if (floor === null && it.pos.y < LAYOUT.fountain.water) { // al agua: se hunde y desaparece
        this.game.fx?.splash(it.pos, 0.4);
        this.remove(it);
      }
    }
  }
}
