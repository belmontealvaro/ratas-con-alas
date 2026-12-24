// Coches dando vueltas a la plaza. Frenan ante peatones en los pasos de
// cebra y ante otros coches. Se puede cagar en ellos o viajar en el techo.
import * as THREE from 'three';
import { CONFIG, PHRASES } from '../config.js';
import { LAYOUT, MAPA } from '../world/layout.js';
import { mat, box, mesh, damp, pick, rand } from '../core/utils.js';
import { G } from '../graficos/registro.js';

const _l = new THREE.Vector3();
const COLORS = [0xc0392b, 0x2e86c1, 0xf4d03f, 0xecf0f1, 0x27ae60, 0x34495e, 0xe67e22, 0x8e44ad];

// Recorrido: rectángulo con esquinas redondeadas, sentido antihorario visto desde arriba
function buildLane() {
  const { x0, x1, z0, z1, cornerR: r } = LAYOUT.carLane;
  const pts = [];
  const seg = (ax, az, bx, bz, n) => { for (let i = 0; i < n; i++) pts.push(new THREE.Vector3(ax + (bx - ax) * i / n, 0, az + (bz - az) * i / n)); };
  const arc = (cx, cz, a0, n) => { for (let i = 0; i < n; i++) { const a = a0 + (Math.PI / 2) * i / n; pts.push(new THREE.Vector3(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r)); } };
  seg(x1 - r, z1, x0 + r, z1, 20); arc(x0 + r, z1 - r, Math.PI / 2, 6);
  seg(x0, z1 - r, x0, z0 + r, 20); arc(x0 + r, z0 + r, Math.PI, 6);
  seg(x0 + r, z0, x1 - r, z0, 20); arc(x1 - r, z0 + r, -Math.PI / 2, 6);
  seg(x1, z0 + r, x1, z1 - r, 20); arc(x1 - r, z1 - r, 0, 6);
  const curva = new THREE.CatmullRomCurve3(pts, true);
  curva.arcLengthDivisions = 1500;      // con las 200 de serie el coche iba a tirones
  return curva;
}

class Car {
  constructor(mgr, t) {
    this.mgr = mgr;
    this.game = mgr.game;
    this.t = t;
    this.speed = CONFIG.cars.speed;
    this.maxSpeed = CONFIG.cars.speed * rand(0.85, 1.15);
    this.color = pick(COLORS);
    this.group = this._build();
    this.game.scene.add(this.group);
    this.pos = this.group.position;
    this.honkT = 0;
    this.splats = 0;
    this.delta = new THREE.Vector3();
    this._v = new THREE.Vector3();
    this.roofY = 1.45;

    this.target = {
      kind: 'car', owner: null, car: this,
      hit: (p) => this._localInside(p, 0.05),
      onSplat: () => {
        this.splats++;
        if (this.splats === 1 || Math.random() < 0.3) this.game.bubbles?.say(this, pick(PHRASES.car), 2);
        this.honk();
        return this.body;
      },
    };
    this.game.targets.push(this.target);

    this.platform = {
      tag: 'car-roof', delta: this.delta, car: this,
      topAt: (x, z, yMax) => {
        const top = this.roofY;
        if (top > yMax) return null;
        return this._localInside(this._v.set(x, top - 0.1, z), 0) ? top : null;
      },
      onLand: () => this.game.events.emit('ride-car', { car: this }),
    };
    this.game.platforms.push(this.platform);
  }

  _localInside(p, pad) {
    const l = this.group.worldToLocal(_l.copy(p));
    return Math.abs(l.x) < 0.85 + pad && Math.abs(l.z) < 2.0 + pad && l.y > 0.2 && l.y < 1.45 + pad &&
      (l.y < 0.85 || Math.abs(l.z + 0.2) < 1.05 + pad);
  }

  _build() {
    if (G.vehiculos) return G.vehiculos.iniciar(this.game).enMarcha(this, this.mgr.list.length);
    const g = new THREE.Group();
    const paint = mat(this.color, { metalness: 0.4, roughness: 0.35 });
    const glass = mat(0x1d2833, { metalness: 0.6, roughness: 0.15 });
    const tire = mat(0x151515);
    this.body = box(1.7, 0.6, 4, paint, { y: 0.55 });
    g.add(this.body);
    g.add(box(1.5, 0.55, 2.1, glass, { y: 1.12, z: -0.2 }));
    g.add(box(1.52, 0.06, 1.9, paint, { y: 1.42, z: -0.2 }));
    for (const [x, z] of [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]]) {
      g.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12), tire, { x, y: 0.34, z, rz: Math.PI / 2 }));
    }
    const lightF = mat(0xfff5cc, { emissive: 0xfff0b0, emissiveIntensity: 0.6 });
    const lightB = mat(0xaa1111, { emissive: 0xff2222, emissiveIntensity: 0.4 });
    for (const x of [-0.6, 0.6]) {
      g.add(box(0.3, 0.14, 0.05, lightF, { x, y: 0.62, z: 2.0, cast: false }));
      g.add(box(0.3, 0.14, 0.05, lightB, { x, y: 0.62, z: -2.0, cast: false }));
    }
    this.brake = g.children.at(-1).material = g.children.at(-3).material = lightB.clone();    // la suya: el material de mat() es de todos
    return g;
  }

  honk() {
    if (this.honkT > 0) return;
    this.honkT = 1.5;
    this.game.audio?.honk(this.pos);
  }

  update(dt) {
    const mgr = this.mgr, curve = mgr.curve, len = mgr.length;
    this.honkT = Math.max(0, this.honkT - dt);
    // ¿Hay que frenar?
    const here = curve.getPointAt(this.t);
    const ahead = curve.getPointAt((this.t + 7 / len) % 1);
    let want = this.maxSpeed;
    // otros coches delante
    for (const c of mgr.list) {
      if (c === this) continue;
      let dt2 = (c.t - this.t + 1) % 1;
      if (dt2 * len < 7) want = Math.min(want, Math.max(0, (dt2 * len - 4.5) * 2));
    }
    // peatones en la calzada delante
    for (const h of this.game.humans?.list || []) {
      if (h.seat || h.away) continue;
      if (!MAPA.enCalzada(h.pos.x, h.pos.z)) continue;
      const d = ahead.distanceTo(h.pos);
      if (d < 4.5 || here.distanceTo(h.pos) < 3) want = 0;
    }
    // la paloma en mitad de la carretera: pitar
    const p = this.game.player;
    if (p.pos.y < 0.4) {
      if (ahead.distanceTo(p.pos) < 3) { this.honk(); want = Math.min(want, 2); }
      // ya la tiene delante del morro: parar del todo
      const l = this.group.worldToLocal(this._v.copy(p.pos));
      if (l.z > 0 && l.z < CONFIG.cars.pararAnte && Math.abs(l.x) < 1.3) { this.honk(); want = 0; }
    }

    this.speed = damp(this.speed, want, want < this.speed ? 4 : 1.2, dt);
    this.brake.emissiveIntensity = want < this.speed - 0.5 ? 2.2 : 0.4;
    const prev = this.pos.clone();
    this.t = (this.t + (this.speed * dt) / len) % 1;
    const pt = curve.getPointAt(this.t);
    const tan = curve.getTangentAt(this.t);
    this.pos.copy(pt);
    this.group.rotation.y = Math.atan2(tan.x, tan.z);
    this.rodar?.(this.speed * dt);      // ruedas (solo gráficos realistas)
    this.group.updateMatrixWorld();
    this.delta.subVectors(this.pos, prev);
  }
}

export class Cars {
  constructor(game) {
    this.game = game;
    game.platforms = game.platforms || [];
    this.curve = buildLane();
    this.length = this.curve.getLength();
    this.list = [];
    const n = MAPA.coches ?? CONFIG.cars.count;
    for (let i = 0; i < n; i++) this.list.push(new Car(this, i / n));
  }
  update(dt) { for (const c of this.list) c.update(dt); }
}
