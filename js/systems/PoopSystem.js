// =============================================================
//  PoopSystem — proyectiles de caca y manchas (decals).
//  Los objetivos dinámicos se registran en game.targets:
//    { kind, hit(point) -> bool, onSplat(point) -> Object3D|null }
//  onSplat devuelve el objeto al que se pega la mancha (o null).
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

export class PoopSystem {
  constructor(game) {
    this.game = game;
    const C = CONFIG.poop;
    this.C = C;
    this.active = [];
    this.splats = [];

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

  // Simula la trayectoria y coloca la mira. Se pone roja si va a dar a alguien.
  _updateMarker() {
    const p = this.game.player;
    const show = p && p.flying && p.pos.y > 1.2 && this.game.settings.aim !== false;
    this.marker.visible = !!show;
    if (!show) return;
    const { origin, vel } = p.poopLaunch();
    const pos = origin.clone(), v = vel.clone();
    const phys = this.game.world.physics;
    const dt = 1 / 30;
    let hitTarget = false;
    for (let i = 0; i < 120; i++) {
      const prevY = pos.y;
      v.y -= this.C.gravity * dt;
      pos.addScaledVector(v, dt);
      if (!hitTarget) for (const t of this.game.targets) {
        if (t.owner === 'player' || t.kind === 'pigeon') continue;
        if (t.hit(pos)) { hitTarget = true; break; }
      }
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
    this.active.push({ m, vel: vel.clone(), life: this.C.lifetime, owner, prev: origin.clone() });
    this.game.audio?.plop();
  }

  update(dt) {
    this._updateMarker();
    const phys = this.game.world.physics;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const d = this.active[i];
      d.prev.copy(d.m.position);
      d.vel.y -= this.C.gravity * dt;
      d.m.position.addScaledVector(d.vel, dt);
      d.life -= dt;
      const p = d.m.position;
      let done = d.life <= 0;

      // 1) objetivos dinámicos (humanos, coches, palomas)
      if (!done) for (const t of this.game.targets) {
        if (t.owner === d.owner) continue;
        if (t.hit(p)) {
          const kind = t.kindAt ? t.kindAt(p) : t.kind;
          const attach = t.onSplat(p.clone());
          this._makeSplat(p, attach, null);
          this.game.fx?.splatFx(p);
          this.game.audio?.splat(p);
          this.game.events.emit('splat', { kind, tag: kind, point: p.clone(), owner: d.owner, target: t });
          done = true;
          break;
        }
      }

      // 2) superficies estáticas
      if (!done) {
        const g = phys.groundAt(p.x, p.z, d.prev.y, 0.0);
        if (g.collider?.tag === 'fountain-water' && p.y <= this.game.world.anchors.fountain.water) {
          this.game.fx?.splash(p, 0.5);
          this.game.events.emit('splat', { kind: 'water', tag: 'fountain-water', point: p.clone(), owner: d.owner });
          done = true;
        } else if (p.y <= g.y) {
          p.y = g.y;
          this._makeSplat(p, null, new THREE.Vector3(0, 1, 0));
          this._staticHit(p, g.collider, d.owner);
          done = true;
        } else {
          const c = phys.pointInside(p.x, p.y, p.z);
          if (c) {
            const n = this._normalOf(c, d.prev);
            p.copy(d.prev);
            this._makeSplat(p, null, n);
            this._staticHit(p, c, d.owner);
            done = true;
          }
        }
      }

      if (done) {
        d.m.removeFromParent();
        this.active.splice(i, 1);
      }
    }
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

  _makeSplat(p, attachTo, normal) {
    const m = new THREE.Mesh(this.splatGeo, this.splatMat);
    const s = this.C.splatSize * rand(0.7, 1.3);
    m.scale.setScalar(s);
    m.receiveShadow = true;
    if (attachTo) {
      attachTo.updateMatrixWorld(true);
      const local = attachTo.worldToLocal(p.clone());
      m.position.copy(local);
      m.scale.setScalar(s * 0.6 / (attachTo.getWorldScale(this._v).x || 1));
      m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.28);
      attachTo.add(m);
    } else {
      m.position.copy(p).addScaledVector(normal, 0.01);
      m.lookAt(p.clone().add(normal));
      m.rotateZ(Math.random() * 6.28);
      this.game.scene.add(m);
    }
    this.splats.push(m);
    if (this.splats.length > this.C.maxSplats) this.splats.shift().removeFromParent();
    return m;
  }

  clearOn(obj) {
    // Limpia las manchas pegadas a un objeto (p. ej. un humano que se limpia)
    for (let i = this.splats.length - 1; i >= 0; i--) {
      if (this.splats[i].parent === obj) { this.splats[i].removeFromParent(); this.splats.splice(i, 1); }
    }
  }
}
