// =============================================================
//  PoopSystem — proyectiles de caca y manchas (decals).
//  Los objetivos dinámicos se registran en game.targets:
//    { kind, hit(point) -> bool, onSplat(point) -> Object3D|null, human?, car? }
//  onSplat devuelve el objeto al que se pega la mancha (o null: sin mancha).
//  Emite: 'splat' { kind, tag, point }
// =============================================================
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { canvasTexture, rand } from '../core/utils.js';

function kindFromTag(tag) {
  if (!tag) return 'ground';
  if (tag.startsWith('statue')) return 'statue';
  if (tag.startsWith('church') || tag.startsWith('bell') || tag === 'spire' || tag === 'cross') return 'church';
  if (tag.startsWith('bench')) return 'bench';
  if (tag.startsWith('cafe') || tag === 'chair' || tag === 'umbrella') return 'cafe';
  if (tag.startsWith('fountain')) return 'fountain';
  if (tag.startsWith('lamp')) return 'lamp';
  if (['roof', 'ledge', 'cornice', 'balcony', 'railing', 'roof-edge', 'awning', 'chimney'].includes(tag)) return 'building';
  return tag;
}

const ARRIBA = new THREE.Vector3(0, 1, 0);
const PASO_MAX = 0.1;      // metros por tramo: ni el gato ni una paloma se cuelan entre dos tramos
const CERCA = 4;           // a más distancia en planta no se comprueba si da a una persona o un coche
const PASO_MIRA = 1 / 30;

// Caída exacta: el resultado no depende del tamaño del paso, así la mira y la caca coinciden
function cae(pos, vel, g, dt) {
  pos.addScaledVector(vel, dt); pos.y -= g * dt * dt / 2;
  vel.y -= g * dt;
}

export class PoopSystem {
  constructor(game) {
    this.game = game;
    const C = CONFIG.poop;
    this.C = C;
    this.active = [];
    this.splats = [];      // manchas pegadas a algo que se mueve (una malla cada una)

    const tex = canvasTexture(128, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const blob = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * Math.PI * 2, d = 18 + Math.random() * 26;
        blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 5 + Math.random() * 9, '#f4f3ec');
      }
      blob(64, 64, 34, '#f6f5ef');
      blob(60, 62, 16, '#8a8a78');
      blob(66, 68, 9, '#5d5c4c');
    });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    this.splatMat = new THREE.MeshStandardMaterial({
      map: tex, transparent: true, roughness: 0.4, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    this.splatGeo = new THREE.CircleGeometry(0.5, 10);
    // Manchas del escenario: todas en una sola llamada de dibujo; la más nueva pisa a la más vieja
    this.fijas = new THREE.InstancedMesh(this.splatGeo, this.splatMat.clone(), C.maxSplats);
    this.fijas.count = 0; this.nFijas = 0;
    this.fijas.receiveShadow = true;
    this.fijas.frustumCulled = false;
    this.fijas.renderOrder = -1;   // antes que cristales y agua
    game.scene.add(this.fijas);
    this._o = new THREE.Object3D();
    this.dropGeo = new THREE.SphereGeometry(C.radius, 6, 5).scale(1, 1.5, 1);
    this.dropMat = new THREE.MeshStandardMaterial({ color: 0xf2f1ea, roughness: 0.3 });
    this._v = new THREE.Vector3();

    // Mira: dónde caería la caca ahora mismo
    const rg = new THREE.RingGeometry(0.2, 0.28, 28); rg.rotateX(-Math.PI / 2);
    const dot = new THREE.CircleGeometry(0.05, 12); dot.rotateX(-Math.PI / 2);
    const mm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, fog: false });
    this.marker = new THREE.Mesh(rg, mm);
    this.marker.add(new THREE.Mesh(dot, mm));
    this.marker.renderOrder = 50;
    this.marker.children[0].renderOrder = 50;
    this.marker.visible = false;
    game.scene.add(this.marker);
  }

  // Dianas que pueden cruzarse en una caída desde `a` con velocidad `vel`, y a qué velocidad van ellas (en planta)
  _dianas(a, vel, segundos, vale) {
    const out = [], inv = 1 / Math.max(this.game.lastDt || 0, 1e-3);
    for (const t of this.game.targets) {
      if (!vale(t)) continue;
      const quien = t.human || t.car, d = t.human?.lastDelta || t.car?.delta;
      const vx = d ? d.x * inv : 0, vz = d ? d.z * inv : 0;
      if (quien) {
        // paso más cercano, visto desde la diana
        const lx = (vel.x - vx) * segundos, lz = (vel.z - vz) * segundos, l2 = lx * lx + lz * lz;
        const dx = quien.pos.x - a.x, dz = quien.pos.z - a.z;
        const k = l2 > 0 ? Math.min(1, Math.max(0, (dx * lx + dz * lz) / l2)) : 0;
        if (Math.hypot(lx * k - dx, lz * k - dz) > CERCA) continue;
      }
      out.push({ t, vx, vz });
    }
    return out;
  }

  // Simula la trayectoria y coloca la mira. Se pone roja si va a dar a alguien,
  // contando con que la gente y los coches seguirán andando mientras cae.
  _updateMarker() {
    const p = this.game.player;
    const show = p && p.flying && p.pos.y > 1.2 && this.game.settings.aim !== false;
    this.marker.visible = !!show;
    if (!show) return;
    const { origin: pos, vel: v } = p.poopLaunch(), G = this.C.gravity;
    const phys = this.game.world.physics;
    const caida = (v.y + Math.sqrt(v.y * v.y + 2 * G * pos.y)) / G;
    const dianas = this._dianas(pos, v, caida, (t) => t.owner !== 'player' && t.kind !== 'pigeon');
    let hitTarget = false;
    for (let t = 0; t < this.C.lifetime;) {
      const prevY = pos.y, dt = Math.min(PASO_MIRA, PASO_MAX / v.length());
      t += dt;
      cae(pos, v, G, dt);
      if (!hitTarget) hitTarget = dianas.some((d) => d.t.hit(this._v.set(pos.x - d.vx * t, pos.y, pos.z - d.vz * t)));
      const g = phys.groundAt(pos.x, pos.z, prevY, 0);
      if (pos.y <= g.y) { pos.y = g.y; break; }
      if (phys.pointInside(pos.x, pos.y, pos.z)) break;
    }
    this.marker.position.copy(pos).setY(pos.y + 0.03);
    const s = 1 + Math.min(2, (p.pos.y - pos.y) * 0.08);
    this.marker.scale.setScalar(s);
    this.marker.material.color.setHex(hitTarget ? 0xff4d4d : 0xffffff);
  }

  fire(origin, vel, owner = 'player') {
    const m = new THREE.Mesh(this.dropGeo, this.dropMat);
    m.position.copy(origin);
    m.castShadow = true;
    this.game.scene.add(m);
    // las palomas del barrio cagan desde dentro de su propia diana: que no se manchen a sí mismas
    const suya = owner === 'player' ? null : this.game.targets.find((t) => t.kind === 'pigeon' && t.hit(origin));
    this.active.push({ m, vel: vel.clone(), life: this.C.lifetime, owner, suya, prev: origin.clone() });
    this.game.audio?.plop(owner === 'player' ? null : origin);
  }

  update(dt) {
    this._updateMarker();
    for (let i = this.active.length - 1; i >= 0; i--) {
      const d = this.active[i];
      const tramos = Math.max(1, Math.ceil((d.vel.length() + this.C.gravity * dt) * dt / PASO_MAX));
      const dianas = this._dianas(d.m.position, d.vel, dt, (t) => t.owner !== d.owner && t !== d.suya);
      let done = false;
      for (let k = 0; k < tramos && !done; k++) {
        d.prev.copy(d.m.position);
        cae(d.m.position, d.vel, this.C.gravity, dt / tramos);
        done = this._choca(d, dianas);
      }
      d.life -= dt;
      if (done || d.life <= 0) {
        d.m.removeFromParent();
        this.active.splice(i, 1);
      }
    }
  }

  // ¿Ha dado en algo en este tramo? Mancha, sonido y evento
  _choca(d, dianas) {
    const p = d.m.position, phys = this.game.world.physics;
    // 1) objetivos dinámicos (humanos, coches, palomas)
    const t = dianas.find((x) => x.t.hit(p))?.t;
    if (t) {
      const kind = t.kindAt ? t.kindAt(p) : t.kind;
      const attach = t.onSplat(p.clone());
      if (attach) this._mancharMovil(p, attach);
      this.game.fx?.splatFx(p);
      this.game.audio?.splat(p);
      this.game.events.emit('splat', { kind, tag: kind, point: p.clone(), owner: d.owner, target: t });
      return true;
    }
    // 2) superficies estáticas
    const g = phys.groundAt(p.x, p.z, d.prev.y, 0);
    if (g.collider?.tag === 'fountain-water' && p.y <= this.game.world.anchors.fountain.water) {
      this.game.fx?.splash(p, 0.5);
      this.game.events.emit('splat', { kind: 'water', tag: 'fountain-water', point: p.clone(), owner: d.owner });
      return true;
    }
    if (p.y <= g.y) {
      p.y = g.y;
      this._mancharFija(p, ARRIBA);
      this._staticHit(p, g.collider, d.owner);
      return true;
    }
    const c = phys.pointInside(p.x, p.y, p.z);
    if (!c) return false;
    const n = this._normalOf(c, d.prev);
    p.copy(d.prev);
    this._mancharFija(p, n);
    this._staticHit(p, c, d.owner);
    return true;
  }

  _staticHit(p, collider, owner) {
    const tag = collider?.tag || 'ground';
    this.game.fx?.splatFx(p);
    this.game.audio?.splat(p);
    this.game.events.emit('splat', { kind: kindFromTag(tag), tag, point: p.clone(), owner });
  }

  _normalOf(c, from) {
    if (c.type === 'box') {
      const d = [
        [from.x - c.x0, -1, 0, 0], [c.x1 - from.x, 1, 0, 0],
        [from.z - c.z0, 0, 0, -1], [c.z1 - from.z, 0, 0, 1],
        [from.y - c.y0, 0, -1, 0],
      ];
      // la cara por la que entró es la que tiene el punto anterior fuera
      let best = null;
      for (const [dist, x, y, z] of d) if (dist < 0.05 && (!best || dist > best[0])) best = [dist, x, y, z];
      if (!best) best = d.sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))[0];
      return new THREE.Vector3(best[1], best[2], best[3]);
    }
    const v = new THREE.Vector3(from.x - c.x, 0, from.z - c.z);
    return v.lengthSq() > 0 ? v.normalize() : new THREE.Vector3(0, 1, 0);
  }

  _tamano() { return this.C.splatSize * rand(0.7, 1.3); }

  _mancharMovil(p, obj) {
    const m = new THREE.Mesh(this.splatGeo, this.splatMat);
    m.receiveShadow = true;
    obj.updateMatrixWorld(true);
    m.position.copy(obj.worldToLocal(p.clone()));
    m.scale.setScalar(this._tamano() * 0.6 / (obj.getWorldScale(this._v).x || 1));
    m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.28);
    obj.add(m);
    this.splats.push(m);
    if (this.splats.length > this.C.maxPegadas) this.splats.shift().removeFromParent();
  }

  _mancharFija(p, normal) {
    const o = this._o;
    o.position.copy(p).addScaledVector(normal, 0.01);
    o.lookAt(this._v.copy(o.position).add(normal));
    o.rotateZ(Math.random() * 6.28);
    o.scale.setScalar(this._tamano());
    o.updateMatrix();
    this.fijas.setMatrixAt(this.nFijas % this.C.maxSplats, o.matrix);
    this.nFijas++;
    this.fijas.count = Math.min(this.nFijas, this.C.maxSplats);
    this.fijas.instanceMatrix.needsUpdate = true;
  }

  clearOn(obj) {
    // Limpia las manchas pegadas a un objeto (p. ej. un humano que se limpia)
    for (let i = this.splats.length - 1; i >= 0; i--) {
      if (this.splats[i].parent === obj) { this.splats[i].removeFromParent(); this.splats.splice(i, 1); }
    }
  }
}
