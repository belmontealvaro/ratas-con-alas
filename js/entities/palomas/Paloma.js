// Comportamiento de una paloma: máquina de estados
//    wander → food → fly → perched → follow → court
// Reacciona a: comida, humanos, niños, coches, campana, arrullos.
import * as THREE from 'three';
import { CONFIG } from '../../config.js';
import { MAPA } from '../../world/layout.js';
import { enRect } from '../../world/mapas/caminos.js';
import { rand, damp, dampAngle, chance } from '../../core/utils.js';
import { ATASCO } from './PalomaBase.js';
import { ENTRADA, Voladora } from './Voladora.js';

const NP = CONFIG.npcPigeons;
const PP = CONFIG.pigeon;
const Z = MAPA.palomas;

export class Paloma extends Voladora {
  scare(from, fly = false) {
    if (this.state === 'fly') return;
    if (fly || chance(0.6)) {
      const high = chance(0.7);
      const goal = this.mgr.posadero({ high, near: this.pos, maxDist: high ? 45 : 20 });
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

  // --------- bucle ---------
  update(dt) {
    const g = this.game;
    const a = this.model.anim;
    this.timer -= dt;
    if (this.respuesta > 0 && (this.respuesta -= dt) <= 0) g.audio?.coo(rand(0.9, 1.2), this._vol() * 0.6, this.pos);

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
      if (h.away) continue;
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
    const it = this.game.items.nearest(this.pos, NP.foodSightRadius, (i) => i.def.edible && i.grounded && !i.keep && i.pos.y < 2 && i !== this.descartada && !this.game.world.physics.pointInside(i.pos.x, i.pos.y + 0.1, i.pos.z));
    if (!it) return false;
    this.food = it; this.atasco = 0; this.volado = false;
    const d = this.pos.distanceTo(it.pos);
    if (d > 6 || Math.abs(it.pos.y - this.pos.y) > 0.3) this._volarAComida();
    else this.state = 'food';
    return true;
  }

  _volarAComida() {
    const it = this.food;
    this.volado = true; this.atasco = 0;
    if (!this._hueco(it.pos, Z.aproximacion, ENTRADA, it.pos.y + 6)) { this.descartada = it; this._libre(rand(0.2, 1)); return; }   // bajo techo: no se puede entrar volando
    this.flyTo({ x: it.pos.x + rand(-0.3, 0.3), y: it.pos.y, z: it.pos.z + rand(-0.3, 0.3), tag: 'food' });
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
        this.flyTo(this.mgr.posadero({ high: chance(0.6), near: this.pos, maxDist: 40 }));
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
      this.flyTo(this._puntoSuelo());
      return;
    }
    // para que no se vayan de la plaza
    if (!enRect(Z.limite, this.pos.x, this.pos.z)) this.flyTo(this._puntoSuelo());
  }

  _food(dt) {
    const it = this.food;
    if (!it || it.removed || it.carriedBy) { this._libre(rand(0.2, 1)); return; }
    // con un muro o la fuente por medio: primero prueba volando y, si tampoco, la deja
    if (this.choca && (this.atasco += dt) > ATASCO) {
      if (!this.volado) this._volarAComida();
      else { this.descartada = it; this._libre(rand(0.2, 1)); }
      return;
    }
    const d = this._walkTo(dt, it.pos.x, it.pos.z, PP.runSpeed * 0.8);
    if (d < 0.16) {
      this.model.peck();
      this.game.fx?.crumbs(it.pos);
      this.game.items.remove(it);
      this.game.events.emit('eat', { type: it.type, by: 'npc' });
      this._libre(rand(0.3, 1.2));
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
      if (chance(0.5)) this.flyTo(this._puntoSuelo());
      else this.flyTo(this.mgr.posadero({ near: this.pos, maxDist: 30 }));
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
        if (p.flying) {
          this.flyTo({ x: p.pos.x, y: p.pos.y, z: p.pos.z, tag: 'follow-air' });
          this.flight.pts = [this.pos.clone()];      // _sitioEnBandada lo va moviendo
        } else this._volarJuntoAlJugador();
      }
      return;
    }
    if (d > 0.7) this._walkTo(dt, p.pos.x, p.pos.z, d > 2 ? PP.runSpeed : PP.walkSpeed);
    else { this.vel.x = damp(this.vel.x, 0, 8, dt); this.vel.z = damp(this.vel.z, 0, 8, dt); }
    // comer de camino
    const it = this.game.items.nearest(this.pos, 0.3, (i) => i.def.edible && i.grounded && !i.keep && i !== this.descartada);
    if (it) { this.food = it; this.atasco = 0; this.volado = true; this.state = 'food'; }
  }

  _court(dt) {
    const t = this.courtTarget || this.game.player;
    if (this.courtTarget) {
      // ronda de cortejo: da vueltas alrededor arrullando
      const ang = Math.atan2(this.pos.z - t.pos.z, this.pos.x - t.pos.x) + dt * 1.2;
      this._walkTo(dt, t.pos.x + Math.cos(ang) * 0.45, t.pos.z + Math.sin(ang) * 0.45, PP.walkSpeed * 0.6);
      this.yaw = dampAngle(this.yaw, Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z), 6, dt);
      if (chance(dt * 0.6)) this.game.audio?.coo(rand(0.9, 1.1), this._vol() * 0.4, this.pos);
      const seFue = t.state === 'fly' || t.pos.distanceTo(this.pos) > 2;
      if (this.timer <= 0 || seFue) { this.courtTarget = null; this._libre(rand(1, 3)); if (!seFue && chance(0.4)) this.game.fx?.heart(this.pos.clone().setY(this.pos.y + 0.45)); }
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
      this.state = 'court'; this.courtTarget = null; this.timer = 2.5;
      this.game.audio?.coo(1.25, 0.8, this.pos);
      this.game.events.emit('court', { npc: this });
      return;
    }
    if (d < NP.followCooRadius && chance(0.75)) {
      const was = this.state === 'follow';
      this.followUntil = this.game.time + NP.followDuration;
      if (!was) {
        this.state = 'follow'; this.timer = 0;
        this.respuesta = rand(0.2, 0.9);
      }
    }
  }
}
