// =============================================================
//  Cats — el peligro de la plaza. El gato acecha palomas en el suelo,
//  se agazapa y salta. Si te pilla pierdes plumas, buche y puntos.
//  Una caca bien puesta lo manda a esconderse un rato.
//  Emite: 'cat-catch' { victim }, 'cat-miss' { victim }
// =============================================================
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { MAPA } from '../world/layout.js';
import { enRect, puntoEnRect } from '../world/mapas/caminos.js';
import { G } from '../graficos/registro.js';
import { mat, box, mesh, rand, pick, damp, dampAngle, clamp, chance } from '../core/utils.js';

const C = CONFIG.cats;
const Z = MAPA.gato;
const CADENCIA = 6;                      // pasos por segundo como mucho
const PATA = G.paloma ? 0.155 : 0.2;     // largo de la pata del modelo
const enAgua = (p) => p.inWater || p.surfaceTag === 'fountain-water';     // ahí no se mete

class Cat {
  constructor(mgr, i) {
    this.mgr = mgr;
    this.game = mgr.game;
    this.color = [0xd9822b, 0x2a2a2a, 0xe8e2d6, 0x8a8a8a][i % 4];
    this.model = this._build();
    this.game.scene.add(this.model);
    this.pos = this.model.position;
    this.home = Z.casa;            // junto a la terraza (hay comida)
    this.pos.set(this.home.x, 0, this.home.z);
    this.yaw = 0;
    this.state = 'idle';
    this.timer = rand(3, 8);
    this.prey = null;
    this.vel = new THREE.Vector3();
    this.crouch = 0;
    this.phase = 0;

    this.target = {
      kind: 'cat', owner: null,
      hit: (p) => Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 0.3 && p.y > this.pos.y && p.y < this.pos.y + 0.45,
      onSplat: () => { this.scareAway(); return this.body; },
    };
    this.game.targets.push(this.target);
  }

  _build() {
    if (G.paloma?.crearGato) {                // gato realista: mismas piezas móviles
      const { grupo, ...piezas } = G.paloma.crearGato(this.color);
      Object.assign(this, piezas);
      return grupo;
    }
    const g = new THREE.Group();
    const fur = mat(this.color), dark = mat(0x1a1a1a), pink = mat(0xe89aa0), eye = mat(0x9bd35a, { emissive: 0x2a4a10 });
    this.rig = new THREE.Group(); g.add(this.rig);
    this.body = mesh(new THREE.SphereGeometry(0.15, 10, 8), fur, { y: 0.24 });
    this.body.scale.set(0.85, 0.8, 1.8);
    this.rig.add(this.body);
    this.head = new THREE.Group(); this.head.position.set(0, 0.34, 0.27); this.rig.add(this.head);
    this.head.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), fur));
    for (const s of [-1, 1]) {
      this.head.add(mesh(new THREE.ConeGeometry(0.04, 0.08, 4), fur, { x: s * 0.055, y: 0.09, z: -0.01 }));
      this.head.add(mesh(new THREE.SphereGeometry(0.018, 6, 4), eye, { x: s * 0.04, y: 0.02, z: 0.085, cast: false }));
      this.head.add(mesh(new THREE.SphereGeometry(0.008, 4, 3), dark, { x: s * 0.04, y: 0.02, z: 0.1, cast: false }));
    }
    this.head.add(mesh(new THREE.SphereGeometry(0.014, 5, 4), pink, { y: -0.015, z: 0.1, cast: false }));
    this.legs = [];
    for (const [x, z] of [[-0.07, 0.17], [0.07, 0.17], [-0.07, -0.17], [0.07, -0.17]]) {
      const l = new THREE.Group(); l.position.set(x, 0.2, z); this.rig.add(l);
      l.add(mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.2, 5).translate(0, -0.1, 0), fur));
      this.legs.push(l);
    }
    this.tail = [];
    let parent = this.rig, pz = -0.26, py = 0.28;
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Group(); seg.position.set(0, i ? 0 : py, i ? -0.07 : pz);
      seg.add(mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.075, 5).rotateX(Math.PI / 2).translate(0, 0, -0.035), fur));
      parent.add(seg); parent = seg; this.tail.push(seg);
    }
    return g;
  }

  scareAway() {
    this.state = 'flee';
    this.timer = 25;
    this.prey = null;
    // al borde de su zona, alejándose del centro
    const L = Z.limite, cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2, R = Math.max(L.x1 - L.x0, L.z1 - L.z0) / 2;
    const a = Math.atan2(this.pos.z - cz, this.pos.x - cx);
    this.goal = { x: clamp(cx + Math.cos(a) * R, L.x0, L.x1), z: clamp(cz + Math.sin(a) * R, L.z0, L.z1) };
    this.game.audio?.hiss?.(this.pos);
    this.game.bubbles?.say(this, '¡FFFSSST!', 1.5);
    this.game.events.emit('cat-scared', {});
  }

  headY() { return 0.35; }

  _pickPrey() {
    const g = this.game;
    const cands = g.npcs.list.filter((n) => n.state !== 'fly' && n.pos.y < 0.3 && !enAgua(n));
    const p = g.player;
    if (g.started && p.state === 'ground' && p.pos.y < 0.3 && !enAgua(p)) cands.push(p);
    let best = null, bd = C.sight;
    for (const c of cands) {
      if (!enRect(Z.limite, c.pos.x, c.pos.z, -0.5)) continue;
      const d = Math.hypot(c.pos.x - this.pos.x, c.pos.z - this.pos.z);
      const w = c === p ? d * 0.8 : d;  // le gusta más el jugador :)
      if (w < bd) { bd = w; best = c; }
    }
    return best;
  }

  _frenar(dt, k = 13) { this.vel.x = damp(this.vel.x, 0, k, dt); this.vel.z = damp(this.vel.z, 0, k, dt); }

  _move(dt, tx, tz, speed) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { this._frenar(dt); return d; }
    const s = Math.min(speed, d * 4);
    this.vel.x = damp(this.vel.x, (dx / d) * s, 8, dt);
    this.vel.z = damp(this.vel.z, (dz / d) * s, 8, dt);
    this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 8, dt);
    return d;
  }

  update(dt) {
    const g = this.game;
    this.timer -= dt;
    let crouch = 0;
    switch (this.state) {
      case 'idle': {
        this._frenar(dt);
        if (this.timer <= 0) {
          this.prey = this._pickPrey();
          if (this.prey && chance(g.day?.isNight ? 0.9 : 0.6)) { this.state = 'stalk'; this.timer = 14; this.warned = false; }
          else { this.state = 'walk'; this.goal = puntoEnRect(Z.pasea); this.timer = 10; }
        }
        break;
      }
      case 'walk': {
        const d = this._move(dt, this.goal.x, this.goal.z, 0.9);
        if (d < 0.3 || this.timer <= 0) { this.state = 'idle'; this.timer = rand(2, 6); }
        break;
      }
      case 'stalk': {
        const p = this.prey;
        if (!p || (p.state === 'fly') || (p.flying) || p.pos.y > 0.3 || enAgua(p) || this.timer <= 0) { this.state = 'idle'; this.timer = rand(2, 5); break; }
        crouch = 1;
        const d = this._move(dt, p.pos.x, p.pos.z, 0.55);
        if (p === g.player && d < 5 && !this.warned) {
          this.warned = true;
          g.events.emit('toast', { text: 'Un gato te está acechando… ¡vuela!' });
          g.audio?.hiss?.(this.pos);
        }
        if (d < C.pounceDist) {
          this.state = 'pounce';
          const dir = new THREE.Vector3(p.pos.x - this.pos.x, 0, p.pos.z - this.pos.z);
          const T = 2 * C.pounceUp / C.gravity;          // tiempo de vuelo del salto
          dir.multiplyScalar(1 / T);
          this.vel.set(dir.x, C.pounceUp, dir.z);
          this.timer = 0.8;
          g.audio?.hiss?.(this.pos);
        }
        // las palomas a veces lo ven venir
        if (p !== g.player && d < 2.5 && chance(dt * 0.8)) p.scare?.(this.pos, true);
        break;
      }
      case 'pounce': {
        this.vel.y -= C.gravity * dt;
        crouch = -0.5;
        const p = this.prey;
        if (p && Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) < 0.32 && Math.abs(p.pos.y - this.pos.y) < 0.6) this._catch(p);
        if (this.pos.y <= 0 && this.vel.y < 0) {
          this.pos.y = 0; this.vel.set(0, 0, 0);
          if (this.state === 'pounce') {
            if (p === g.player) { g.events.emit('cat-miss', { victim: p }); g.events.emit('toast', { text: '¡Te has librado del gato por una pluma!' }); }
            this.state = 'idle'; this.timer = rand(4, 8);
          }
        }
        break;
      }
      case 'flee': {
        const d = this._move(dt, this.goal.x, this.goal.z, 4.2);
        if (d < 0.5) this._frenar(dt, 40);
        if (this.timer <= 0) { this.state = 'walk'; this.goal = { x: this.home.x, z: this.home.z }; this.timer = 15; }
        break;
      }
      case 'eat': {
        this._frenar(dt);
        if (this.timer <= 0) { this.state = 'idle'; this.timer = rand(5, 10); }
        break;
      }
    }

    // si caza o se asusta en pleno salto, termina de caer
    if (this.state !== 'pounce') this.vel.y = this.pos.y > 0 ? this.vel.y - C.gravity * dt : 0;
    this.pos.addScaledVector(this.vel, dt);
    if (this.state !== 'pounce' && this.pos.y < 0) this.pos.y = 0;
    g.world.physics.resolve(this.pos, 0.14, 0.35, 0.1, this.vel);      // bancos, sillas, árboles
    // fuera de la fuente, estatua y quiosco
    for (const { x: ox, z: oz, r } of Z.evita) {
      const d = Math.hypot(this.pos.x - ox, this.pos.z - oz);
      if (d < r) { this.pos.x = ox + (this.pos.x - ox) * r / d; this.pos.z = oz + (this.pos.z - oz) * r / d; }
    }
    this.pos.x = clamp(this.pos.x, Z.limite.x0, Z.limite.x1); this.pos.z = clamp(this.pos.z, Z.limite.z0, Z.limite.z1);

    // animación
    const sp = Math.hypot(this.vel.x, this.vel.z);
    const abre = Math.min(1, sp) * 0.7;
    if (abre > 0.001) this.phase += Math.min(CADENCIA, sp / (4 * PATA * Math.sin(abre))) * Math.PI * 2 * dt;    // zancada = lo que da la pata: no patina
    this.crouch = damp(this.crouch, crouch, 6, dt);
    this.model.rotation.y = this.yaw;
    this.rig.position.y = -this.crouch * 0.09;
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(this.phase + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * abre; });
    const t = g.time;
    this.tail.forEach((s, i) => {
      s.rotation.x = i === 0 ? -0.9 + this.crouch * 0.7 : 0.25;
      s.rotation.y = Math.sin(t * (this.state === 'stalk' ? 6 : 2) + i * 0.6) * (this.state === 'stalk' ? 0.25 : 0.15);
    });
    this.head.rotation.x = this.crouch * 0.3;
  }

  _catch(p) {
    const g = this.game;
    this.state = 'eat'; this.timer = 3;
    g.fx?.feather(p.pos.clone().setY(p.pos.y + 0.15), p.model.variant.wing, 8);
    if (p === g.player) {
      p.belly = Math.max(0, p.belly - 3);
      g.addScore(-15, 'gato');
      p.takeoff(true); p.vel.set(rand(-2, 2), 5, rand(-2, 2)); p.stun = 0.6;
      g.cameraRig.shake = 0.5;
      g.audio?.bonk();
      g.events.emit('toast', { text: '¡EL GATO! Has perdido plumas y comida (−15)', big: true });
      g.events.emit('cat-catch', { victim: 'player' });
    } else {
      p.scare(this.pos, true);
      g.events.emit('cat-catch', { victim: 'npc' });
    }
  }
}

export class Cats {
  constructor(game) {
    this.game = game;
    this.list = [];
    for (let i = 0; i < C.count; i++) this.list.push(new Cat(this, i));
  }
  update(dt) {
    for (const c of this.list) {
      try { c.update(dt); } catch (e) { if (!c._err) { console.error('[Cat]', e); c._err = true; } }
    }
  }
}
