// =============================================================
//  NpcPigeons — la bandada del barrio.
//  Cada paloma tiene una máquina de estados sencilla:
//    wander → food → flee → fly → perched → follow → court
//  Reaccionan a: comida, humanos, niños, coches, campana, arrullos.
// =============================================================
import * as THREE from 'three';
import { CONFIG, ITEM_TYPES } from '../config.js';
import { PIGEON_VARIANTS } from './PigeonModel.js';
import { crearPaloma } from './modelos.js';
import { Perches } from '../world/Perches.js';
import { MAPA } from '../world/layout.js';
import { enRect, puntoEnRect } from '../world/mapas/caminos.js';
import { rand, pick, damp, dampAngle, chance, clamp } from '../core/utils.js';

const NP = CONFIG.npcPigeons;
const PP = CONFIG.pigeon;
const Z = MAPA.palomas;
const puntoSuelo = () => ({ ...puntoEnRect(pick(Z.suelo)), y: 0, tag: 'ground' });
const VARIANTS = Object.keys(PIGEON_VARIANTS);

class NpcPigeon {
  constructor(mgr, i) {
    this.mgr = mgr;
    this.game = mgr.game;
    const variant = i === 0 ? 'white' : pick(VARIANTS);
    this.model = crearPaloma(variant, rand(0.92, 1.06));
    this.game.scene.add(this.model);
    const n = puntoEnRect(pick(Z.nacen)), f = this.game.world.anchors.fountain;
    this.pos = new THREE.Vector3(n.x, 0, n.z);
    const r = f.rOut + 0.8;
    if (Math.hypot(n.x - f.x, n.z - f.z) < r) this.pos.x += r * (Z.sorteaTejados ? 1 : 1.6);
    this.vel = new THREE.Vector3();
    this.yaw = rand(0, Math.PI * 2);
    this.state = 'wander';
    this.timer = rand(0, 3);
    this.goal = null;
    this.flight = null;
    this.food = null;
    this.followUntil = 0;
    this.fear = 0;
    this.name = pick(['Paca', 'Rufo', 'Lola', 'Manolo', 'Pichi', 'Turuta', 'Chencho', 'Remedios', 'Toñi', 'Gorrión Jr.', 'Cuca', 'Paco', 'Mari', 'Fermín', 'Blanca', 'Pepa']);
    this.hearts = 0;

    // diana para la caca del jugador
    this.target = {
      kind: 'pigeon', owner: null,
      hit: (p) => Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 0.16 && p.y > this.pos.y && p.y < this.pos.y + 0.32,
      onSplat: () => { this.scare(this.pos, true); return this.model.rig; },
    };
    this.game.targets.push(this.target);
  }

  // --------- utilidades ---------
  _walkTo(dt, tx, tz, speed) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.08) { this.vel.x = damp(this.vel.x, 0, 10, dt); this.vel.z = damp(this.vel.z, 0, 10, dt); return d; }
    const s = Math.min(speed, d * 3);
    this.vel.x = damp(this.vel.x, (dx / d) * s, 10, dt);
    this.vel.z = damp(this.vel.z, (dz / d) * s, 10, dt);
    this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 9, dt);
    return d;
  }

  _groundPhysics(dt) {
    const phys = this.game.world.physics;
    this.vel.y -= PP.gravity * dt;
    this.pos.addScaledVector(this.vel, dt);
    const hit = phys.resolve(this.pos, PP.radius * 0.9, PP.height, PP.stepHeight, this.vel);
    const g = phys.groundAt(this.pos.x, this.pos.z, this.pos.y, PP.stepHeight, 0.05);
    if (this.pos.y <= g.y) { this.pos.y = g.y; this.vel.y = 0; this.surfaceTag = g.collider?.tag || 'ground'; }
    else if (this.pos.y > g.y + 0.4) {
      // se ha caído de un borde: vuela al suelo cerca
      this.flyTo({ x: this.pos.x + rand(-3, 3), y: 0, z: this.pos.z + rand(-3, 3), tag: 'ground' });
    }
    return hit;
  }

  flyTo(goal) {
    const start = this.pos.clone();
    let cruise = Math.max(start.y, goal.y) + rand(1.5, 4);
    let obstaculo = false;
    if (Z.sorteaTejados) {
      // hay edificios por medio: subir por encima del más alto del trayecto
      const phys = this.game.world.physics, n = Math.ceil(Math.hypot(goal.x - start.x, goal.z - start.z) / 1.5);
      for (let i = 1; i < n; i++) {
        const top = phys.groundAt(start.x + (goal.x - start.x) * i / n, start.z + (goal.z - start.z) * i / n).y;
        if (top > 2) obstaculo = true;
        cruise = Math.max(cruise, top + 1.2);
      }
    }
    // aproximación desde el lado de la plaza
    const out = new THREE.Vector3(-goal.x, 0, -goal.z);
    if (out.lengthSq() < 0.01) out.set(1, 0, 0);
    out.normalize();
    const approach = new THREE.Vector3(goal.x + out.x * Z.aproximacion, goal.y + 1.2, goal.z + out.z * Z.aproximacion);
    this.flight = { pts: [new THREE.Vector3(start.x, cruise, start.z), new THREE.Vector3(approach.x, Math.max(cruise, approach.y), approach.z), approach, new THREE.Vector3(goal.x, goal.y, goal.z)], i: 0 };
    if (goal.y < 1 && start.y < 1 && !obstaculo) this.flight.pts.splice(1, 2); // vuelo bajo y directo
    this.goal = goal;
    this.state = 'fly';
    this.vel.y = 3;
    this.game.audio?.flap(true, this._vol() * 0.6, this.pos);
  }

  scare(from, fly = false) {
    if (this.state === 'fly') return;
    this.fear = 1;
    if (fly || chance(0.6)) {
      const high = chance(0.7);
      const goal = this.mgr.perches.random({ high, near: this.pos, maxDist: high ? 45 : 20 });
      this.flyTo(goal);
      this.game.fx?.feather(this.pos.clone().setY(this.pos.y + 0.15), this.model.variant.wing, 1);
    } else {
      // saltito para apartarse
      const away = new THREE.Vector3(this.pos.x - from.x, 0, this.pos.z - from.z).normalize();
      this.vel.x = away.x * 2.2; this.vel.z = away.z * 2.2; this.vel.y = 2.2;
      this.yaw = Math.atan2(away.x, away.z);
      this.state = 'wander'; this.timer = 1;
    }
  }

  _vol() {
    const c = this.game.camera.position;
    return clamp(1 - this.pos.distanceTo(c) / 25, 0, 1);
  }

  // --------- bucle ---------
  update(dt) {
    const g = this.game;
    const a = this.model.anim;
    this.timer -= dt;
    this.fear = Math.max(0, this.fear - dt * 0.3);

    if (this.state !== 'fly') this._checkThreats();

    switch (this.state) {
      case 'wander': this._wander(dt); break;
      case 'food': this._food(dt); break;
      case 'fly': this._fly(dt); break;
      case 'perched': this._perched(dt); break;
      case 'follow': this._follow(dt); break;
      case 'court': this._court(dt); break;
    }

    if (this.state !== 'fly') this._groundPhysics(dt);

    this.model.position.copy(this.pos);
    this.model.rotation.y = this.yaw;
    // a lo lejos no se ven: ahorramos dibujarlas
    this.model.visible = this.pos.distanceToSquared(g.camera.position) < 55 * 55;
    a.speed = this.state === 'fly' ? 0 : Math.hypot(this.vel.x, this.vel.z);
    a.flying = this.state === 'fly';
    a.puff = this.state === 'court' ? 1 : 0;
    a.inWater = this.surfaceTag === 'fountain-water' && this.state !== 'fly' ? 1 : 0;
    if (a.inWater && chance(dt * 1.5)) g.fx?.splash(this.pos.clone().setY(0.44), 0.25);
    if (this.model.visible) this.model.update(dt);
  }

  _checkThreats() {
    const g = this.game;
    // humanos andando cerca
    for (const h of g.humans?.list || []) {
      const d = Math.hypot(h.pos.x - this.pos.x, h.pos.z - this.pos.z);
      if (Math.abs(this.pos.y - h.pos.y) > 2) continue;
      if (h.isKid && h.moving && d < NP.fleeRadiusKid) { this.scare(h.pos, true); return; }
      if (h.moving && d < NP.fleeRadiusHuman && h.speed > 0.3) { this.scare(h.pos, d < 0.6); return; }
      if (h.shooing && d < 2.5) { this.scare(h.pos, true); return; }
    }
    for (const c of g.cars?.list || []) {
      if (this.pos.y > 1.5) continue;
      const d = Math.hypot(c.pos.x - this.pos.x, c.pos.z - this.pos.z);
      if (d < 3.2 && c.speed > 1) { this.scare(c.pos, true); return; }
    }
    // el jugador corriendo hacia ellas
    const p = g.player;
    if (p && p.state === 'ground' && this.state !== 'follow') {
      const d = this.pos.distanceTo(p.pos);
      const ps = Math.hypot(p.vel.x, p.vel.z);
      if (d < 0.45 && ps > 2) this.scare(p.pos, false);
    }
  }

  _lookForFood() {
    if (this.pos.y > 4) return false;
    const it = this.game.items.nearest(this.pos, NP.foodSightRadius, (i) => i.def.edible && i.grounded && !i.keep && i.pos.y < 2);
    if (!it) return false;
    this.food = it;
    const d = this.pos.distanceTo(it.pos);
    if (d > 6 || Math.abs(it.pos.y - this.pos.y) > 0.3) this.flyTo({ x: it.pos.x + rand(-0.3, 0.3), y: it.pos.y, z: it.pos.z + rand(-0.3, 0.3), tag: 'food' });
    else this.state = 'food';
    return true;
  }

  _wander(dt) {
    if (this.timer <= 0) {
      if (this._lookForFood()) return;
      const r = Math.random();
      if (r < 0.5) {
        this.goal = { x: this.pos.x + rand(-2.5, 2.5), z: this.pos.z + rand(-2.5, 2.5) };
        this.timer = rand(1.5, 4);
      } else if (r < 0.8) {
        this.goal = null; this.timer = rand(1, 3);
        if (chance(0.6)) this.model.peck();
      } else if (r < 0.88) {
        this.flyTo(this.mgr.perches.random({ high: chance(0.6), near: this.pos, maxDist: 40 }));
        return;
      } else if (r < 0.91) {
        // a darse un baño en la fuente
        const f = this.game.world.anchors.fountain, a = rand(0, Math.PI * 2), rr = rand(...Z.bano);
        this.flyTo({ x: f.x + Math.cos(a) * rr, y: 0.18, z: f.z + Math.sin(a) * rr, tag: 'bath' });
        return;
      } else if (r < 0.95) {
        // cortejar a otra paloma cercana
        const other = this.mgr.list.find((o) => o !== this && o.state === 'wander' && o.pos.distanceTo(this.pos) < 1.5);
        if (other) { this.state = 'court'; this.courtTarget = other; this.timer = rand(2.5, 4.5); return; }
        this.goal = null; this.timer = 1;
      } else {
        this.goal = null; this.timer = rand(2, 5);
        if (chance(0.5)) this.game.audio?.coo(rand(0.85, 1.15), this._vol() * 0.5, this.pos);
      }
    }
    if (this.goal) {
      const d = this._walkTo(dt, this.goal.x, this.goal.z, PP.walkSpeed * 0.75);
      if (d < 0.1) this.goal = null;
    } else { this.vel.x = damp(this.vel.x, 0, 8, dt); this.vel.z = damp(this.vel.z, 0, 8, dt); }
    // si está en la fuente, al rato sale volando
    if (this.surfaceTag === 'fountain-water' && chance(dt * 0.12)) {
      this.flyTo(puntoSuelo());
      return;
    }
    // para que no se vayan de la plaza
    if (!enRect(Z.limite, this.pos.x, this.pos.z)) this.flyTo(puntoSuelo());
  }

  _food(dt) {
    const it = this.food;
    if (!it || it.removed || it.carriedBy) { this.state = 'wander'; this.timer = rand(0.2, 1); return; }
    const d = this._walkTo(dt, it.pos.x, it.pos.z, PP.runSpeed * 0.8);
    if (d < 0.16) {
      this.model.peck();
      this.game.fx?.crumbs(it.pos);
      this.game.items.remove(it);
      this.game.events.emit('eat', { type: it.type, by: 'npc' });
      this.state = 'wander'; this.timer = rand(0.3, 1.2);
    }
  }

  _fly(dt) {
    const f = this.flight;
    const tgt = f.pts[f.i];
    const to = tgt.clone().sub(this.pos);
    const d = to.length();
    const last = f.i === f.pts.length - 1;
    const speed = last ? Math.min(6, 1.2 + d * 2.5) : 7.5;
    const desired = to.normalize().multiplyScalar(speed);
    this.vel.lerp(desired, 1 - Math.exp(-4 * dt));
    this.pos.addScaledVector(this.vel, dt);
    if (Math.hypot(this.vel.x, this.vel.z) > 0.2) this.yaw = dampAngle(this.yaw, Math.atan2(this.vel.x, this.vel.z), 6, dt);
    const a = this.model.anim;
    a.flap = this.vel.y > 0.2 || last ? 1 : 0.35;
    a.pitch = clamp(-this.vel.y * 0.08, -0.5, 0.5);
    a.bank = 0;
    if (d < (last ? 0.1 : 0.8)) {
      f.i++;
      if (f.i >= f.pts.length) {
        this.pos.copy(tgt);
        this.vel.set(0, 0, 0);
        this.flight = null;
        if (this.goal?.tag === 'food' && this.food) { this.state = 'food'; }
        else if (this.goal && this.goal.y > 0.8) { this.state = 'perched'; this.timer = rand(6, 22); }
        else { this.state = 'wander'; this.timer = rand(0.5, 2); }
        if (this.followUntil > this.game.time) this.state = 'follow';
      }
    }
  }

  _perched(dt) {
    this.vel.x = 0; this.vel.z = 0;
    if (chance(dt * 0.05)) this.model.peck();
    // a veces cagan desde arriba (ambiente)
    if (this.pos.y > 2 && chance(dt * 0.03)) {
      const back = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this.game.poop.fire(this.pos.clone().addScaledVector(back, 0.15).setY(this.pos.y + 0.1), new THREE.Vector3(back.x * 0.3, -0.5, back.z * 0.3), 'npc');
      this.model.poopKick();
    }
    if (this.timer <= 0) {
      if (this._lookForFood()) return;
      if (chance(0.5)) this.flyTo(puntoSuelo());
      else this.flyTo(this.mgr.perches.random({ near: this.pos, maxDist: 30 }));
    }
  }

  _follow(dt) {
    const p = this.game.player;
    if (this.game.time > this.followUntil) { this.state = 'wander'; this.timer = 1; return; }
    const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    const dy = p.pos.y - this.pos.y;
    if (p.flying || Math.abs(dy) > 0.6 || d > 7) {
      if (this.timer <= 0) {
        this.timer = 1.2;
        const off = new THREE.Vector3(rand(-1.2, 1.2), 0, rand(-1.2, 1.2));
        const gy = this.game.world.physics.groundAt(p.pos.x + off.x, p.pos.z + off.z, p.pos.y + 0.5, 0.5).y;
        if (!p.flying) this.flyTo({ x: p.pos.x + off.x, y: gy, z: p.pos.z + off.z, tag: 'follow' });
        else this.flyTo({ x: p.pos.x + off.x, y: Math.max(0, p.pos.y - rand(0, 1)), z: p.pos.z + off.z, tag: 'follow-air' });
      }
      return;
    }
    if (d > 0.7) this._walkTo(dt, p.pos.x, p.pos.z, d > 2 ? PP.runSpeed : PP.walkSpeed);
    else { this.vel.x = damp(this.vel.x, 0, 8, dt); this.vel.z = damp(this.vel.z, 0, 8, dt); }
    // comer de camino
    const it = this.game.items.nearest(this.pos, 0.3, (i) => i.def.edible && i.grounded && !i.keep);
    if (it) { this.food = it; this.state = 'food'; }
  }

  _court(dt) {
    const t = this.courtTarget || this.game.player;
    if (this.courtTarget) {
      // ronda de cortejo: da vueltas alrededor arrullando
      const ang = Math.atan2(this.pos.z - t.pos.z, this.pos.x - t.pos.x) + dt * 1.2;
      this._walkTo(dt, t.pos.x + Math.cos(ang) * 0.45, t.pos.z + Math.sin(ang) * 0.45, PP.walkSpeed * 0.6);
      this.yaw = dampAngle(this.yaw, Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z), 6, dt);
      if (chance(dt * 0.6)) this.game.audio?.coo(rand(0.9, 1.1), this._vol() * 0.4, this.pos);
      if (this.timer <= 0) { this.state = 'wander'; this.courtTarget = null; this.timer = rand(1, 3); if (chance(0.4)) this.game.fx?.heart(this.pos.clone().setY(this.pos.y + 0.45)); }
      return;
    }
    this.yaw = dampAngle(this.yaw, Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z), 6, dt);
    this.vel.x = damp(this.vel.x, 0, 8, dt); this.vel.z = damp(this.vel.z, 0, 8, dt);
    if (chance(dt * 3)) this.game.fx?.heart(this.pos.clone().setY(this.pos.y + 0.45));
    if (this.timer <= 0) { this.state = 'follow'; this.followUntil = this.game.time + NP.followDuration; }
  }

  // eventos externos
  onCoo({ pos, court }) {
    if (this.state === 'fly') return;
    const d = this.pos.distanceTo(pos);
    if (court === this) {
      this.state = 'court'; this.courtTarget = null; this.timer = 2.5; this.hearts++;
      this.game.audio?.coo(1.25, 0.8, this.pos);
      this.game.events.emit('court', { npc: this });
      return;
    }
    if (d < NP.followCooRadius && chance(0.75)) {
      const was = this.state === 'follow';
      this.followUntil = this.game.time + NP.followDuration;
      if (!was) {
        this.state = 'follow'; this.timer = 0;
        setTimeout(() => this.game.audio?.coo(rand(0.9, 1.2), this._vol() * 0.6, this.pos), rand(200, 900));
      }
    }
  }
}

export class NpcPigeons {
  constructor(game) {
    this.game = game;
    this.perches = new Perches(game.world.physics);
    this.list = [];
    for (let i = 0; i < NP.count; i++) this.list.push(new NpcPigeon(this, i));
    // algunas empiezan posadas
    for (const n of this.list.slice(0, 5)) {
      const p = this.perches.random({ high: true });
      n.pos.set(p.x, p.y, p.z); n.state = 'perched'; n.timer = rand(5, 30); n.goal = p;
    }

    game.events.on('coo', (e) => { for (const n of this.list) n.onCoo(e); });
    game.events.on('bell', (e) => {
      if (e.auto) {
        // campanadas de la hora: solo se espantan las del campanario
        if (this._lastAuto && game.time - this._lastAuto < 5) return;
        this._lastAuto = game.time;
        for (const n of this.list) if (n.state !== 'fly' && Math.hypot(n.pos.x - e.pos.x, n.pos.z - e.pos.z) < 14) n.scare(n.pos, true);
        return;
      }
      for (const n of this.list) if (n.state !== 'fly') n.scare(n.pos, true);
      this.game.events.emit('toast', { text: '¡DONG! Desbandada general' });
    });
    game.events.on('splat', (e) => {
      // una caca cerca asusta un poco
      if (e.kind === 'ground') for (const n of this.list) if (n.pos.distanceTo(e.point) < 0.4) n.scare(e.point, false);
    });
  }

  nearest(pos, r) {
    let best = null, bd = r;
    for (const n of this.list) {
      if (n.state === 'fly') continue;
      const d = n.pos.distanceTo(pos);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  get followers() { return this.list.filter((n) => n.followUntil > this.game.time && (n.state === 'follow' || n.state === 'fly' || n.state === 'food')); }

  update(dt) {
    for (const n of this.list) {
      try { n.update(dt); } catch (e) { if (!n._err) { console.error('[NPC]', e); n._err = true; } n.state = 'wander'; }
    }
  }
}

export { ITEM_TYPES };
