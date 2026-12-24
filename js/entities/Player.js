// =============================================================
//  Player — la paloma que controlas.
//  Estados: 'ground' (andando/posada) y 'fly' (volando).
//  Acciones: andar, correr, despegar, volar, planear, posarse en
//  cualquier superficie, cagar, comer, coger/soltar objetos,
//  arrullar, sentarse, tocar la campana, bañarse, beber, montarse
//  en coches o cabezas (plataformas móviles).
// =============================================================
import * as THREE from 'three';
import { CONFIG, ITEM_TYPES } from '../config.js';

import { crearPaloma } from './modelos.js';
import { PIGEON_VARIANTS } from './PigeonModel.js';
import { clamp, damp, dampAngle, wrapAngle } from '../core/utils.js';
import { LAYOUT, MAPA } from '../world/layout.js';
import { VUELO } from './jugador/vuelo.js';
import { ACCIONES } from './jugador/acciones.js';

const P = CONFIG.pigeon;

export class Player {
  constructor(game) {
    this.game = game;
    this.model = crearPaloma(Object.hasOwn(PIGEON_VARIANTS, game.settings.variant) ? game.settings.variant : 'bluebar');
    game.scene.add(this.model);

    this.pos = new THREE.Vector3(LAYOUT.spawn.x, 0, LAYOUT.spawn.z);
    this.vel = new THREE.Vector3();
    this.yaw = Math.PI;
    this.state = 'ground';
    this.stamina = P.staminaMax;
    this.belly = P.bellyStart;
    this.carried = null;
    this.sitting = false;
    this.inWater = false;
    this.waterTime = 0;
    this.bathed = false;
    this.poopTimer = 0;
    this.poopRegen = 0;
    this.cooTimer = 0;
    this.stun = 0;
    this.surface = null;      // colisionador / plataforma bajo los pies
    this.platform = null;
    this.prompt = '';
    this.altitudeMax = 0;
    this.airTime = 0;
    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
  }

  get flying() { return this.state === 'fly'; }
  get height() { return P.height; }

  // Punto más cercano entre suelo estático y plataformas móviles
  _ground(x, z, y, step) {
    const g = this.game.world.physics.groundAt(x, z, y, step, P.radius * 0.45);
    let best = { y: g.y, collider: g.collider, platform: null, tag: g.collider?.tag || 'ground' };
    for (const pl of this.game.platforms || []) {
      const top = pl.topAt(x, z, y + step);
      if (top !== null && top > best.y) best = { y: top, collider: null, platform: pl, tag: pl.tag };
    }
    return best;
  }

  update(dt) {
    const g = this.game, inp = g.input;
    const cam = g.cameraRig;
    const camYaw = cam ? cam.yaw : this.yaw;

    // Dirección de movimiento relativa a la cámara
    this._fwd.set(Math.sin(camYaw), 0, Math.cos(camYaw));
    this._right.set(-Math.cos(camYaw), 0, Math.sin(camYaw));
    const fIn = inp.axis('back', 'forward');
    const rIn = inp.axis('left', 'right');
    const move = new THREE.Vector3();
    this.stun = Math.max(0, this.stun - dt);
    if (this.stun <= 0) move.addScaledVector(this._fwd, fIn).addScaledVector(this._right, rIn);
    const hasMove = move.lengthSq() > 0.01;
    if (hasMove) move.normalize();

    // Plataforma móvil: arrastra a la paloma
    if (this.state === 'ground' && this.platform) this._arrastra(this.platform);

    if (this.state === 'ground') this._updateGround(dt, move, hasMove);
    else this._updateFly(dt, move, hasMove, fIn);

    // Límites del mundo
    const L = MAPA.limite;
    if (this.pos.x < L.x0 || this.pos.x > L.x1 || this.pos.z < L.z0 || this.pos.z > L.z1) {
      const x = clamp(this.pos.x, L.x0, L.x1), z = clamp(this.pos.z, L.z0, L.z1);
      if (x !== this.pos.x) this.vel.x = 0;
      if (z !== this.pos.z) this.vel.z = 0;
      this.pos.x = x; this.pos.z = z;
      if (!this._limitWarn || g.time - this._limitWarn > 4) { this._limitWarn = g.time; g.events.emit('toast', { text: MAPA.textos.limite }); }
    }

    this._actions(dt);
    this._resources(dt);

    // Modelo
    this.model.position.copy(this.pos);
    this.model.rotation.y = this.yaw;
    const a = this.model.anim;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    a.speed = this.state === 'ground' ? hs : 0;
    a.flying = this.state === 'fly';
    a.sit = this.sitting ? 1 : 0;
    a.inWater = this.inWater ? 1 : 0;
    a.puff = this.cooTimer > 0 ? 1 : 0;
    this.model.update(dt);
  }

  // -------------------- En el suelo --------------------
  _updateGround(dt, move, hasMove) {
    const g = this.game, inp = g.input;
    if (hasMove) this.sitting = false;
    const speed = (inp.isDown('run') ? P.runSpeed : P.walkSpeed) * (this.inWater ? 0.6 : 1);
    const tx = hasMove ? move.x * speed : 0, tz = hasMove ? move.z * speed : 0;
    this.vel.x = damp(this.vel.x, tx, 14, dt);
    this.vel.z = damp(this.vel.z, tz, 14, dt);
    if (hasMove) this.yaw = dampAngle(this.yaw, Math.atan2(move.x, move.z), P.turnSpeed, dt);

    this.vel.y -= P.gravity * dt;
    const prevY = this.pos.y;
    this._mueve(this.vel.x * dt, this.vel.y * dt, this.vel.z * dt, P.stepHeight);
    this._pushOutOfActors();

    const gr = this._ground(this.pos.x, this.pos.z, Math.max(prevY, this.pos.y), P.stepHeight);
    if (this.pos.y <= gr.y + 0.001) {
      this.pos.y = gr.y;
      this.vel.y = 0;
      this._setSurface(gr);
    } else if (this.pos.y > gr.y + 0.35) {
      // nos hemos caído de un borde: abrir alas
      this._alAire();
    }

    // Pasitos (sonido)
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (hs > 0.3 && this.pos.y <= gr.y + 0.01) {
      this._step = (this._step || 0) + hs * dt * 5.5;
      if (this._step > 1) { this._step = 0; g.audio?.step?.(this.inWater); }
    }

    // Agua
    const wasIn = this.inWater;
    this.inWater = this.state === 'ground' && this.surface?.tag === 'fountain-water';
    if (this.inWater) {
      this.waterTime += dt;
      if (!wasIn) { g.fx?.splash(this.pos.clone().setY(LAYOUT.fountain.water), 1); g.audio?.splash(); }
      if (Math.random() < dt * (hasMove ? 8 : 2)) g.fx?.splash(this.pos.clone().setY(LAYOUT.fountain.water + 0.02), 0.25);
      if (this.waterTime > 1.5 && !this.bathed) {
        this.bathed = true;
        g.events.emit('bathe', {});
        g.events.emit('toast', { text: '¡Qué gustito de baño!' });
      }
    } else { this.waterTime = 0; this.bathed = false; }

    if (g.input.wasPressed('up') && this.stun <= 0) this.takeoff();
  }

  // Desplaza a la paloma sin atravesar sólidos, sea cual sea el fotograma
  _mueve(dx, dy, dz, escalon, vel = this.vel) {
    return this.game.world.physics.mover(this.pos, dx, dy, dz, P.radius, P.height, escalon, vel);
  }

  // La plataforma se lleva a la paloma; en un coche, además, gira con él en las curvas
  _arrastra(pl) {
    const d = pl.delta;
    if (d.length() > P.platformJump) { this.platform = null; return; }   // se ha teletransportado
    this._mueve(d.x, d.y, d.z, P.stepHeight, null);
    const c = pl.car;
    if (!c) return;
    const ry = c.group.rotation.y, giro = this._ryCoche === undefined ? 0 : wrapAngle(ry - this._ryCoche);
    this._ryCoche = ry;
    const ox = this.pos.x - c.pos.x, oz = this.pos.z - c.pos.z, cs = Math.cos(giro), sn = Math.sin(giro);
    this.pos.x = c.pos.x + ox * cs + oz * sn;
    this.pos.z = c.pos.z - ox * sn + oz * cs;
    this.yaw += giro;
  }

  // Deja de pisar: lo que dependía de la superficie se olvida (si no, volver a
  // posarse en otra cabeza no contaría y seguiría «mojada» volando)
  _alAire() {
    this.state = 'fly';
    this.platform = null;
    this._ryCoche = undefined;
    this.surface = null;
    this.sitting = false;
    this.inWater = false;
  }

  // Obstáculos que se mueven: piernas de la gente, coches, el gato
  _pushOutOfActors() {
    const g = this.game, p = this.pos.clone();
    const push = (x, z, r, top) => {
      if (p.y >= top - 0.05) return;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), min = r + P.radius * 0.8;
      if (d >= min || d < 1e-5) return;
      p.x = x + dx / d * min; p.z = z + dz / d * min;
    };
    for (const h of g.humans?.list || []) if (!h.away && !h.seat) push(h.pos.x, h.pos.z, 0.18 * h.model.scale.x, h.pos.y + 0.9 * h.model.scale.y);
    for (const c of g.cats?.list || []) push(c.pos.x, c.pos.z, 0.14, c.pos.y + 0.4);
    for (const c of g.cars?.list || []) {
      const fx = Math.sin(c.group.rotation.y), fz = Math.cos(c.group.rotation.y);
      for (const o of [-1.3, 0, 1.3]) push(c.pos.x + fx * o, c.pos.z + fz * o, 0.85, 1.4);
    }
    // El empujón también respeta las paredes
    if (p.x !== this.pos.x || p.z !== this.pos.z) this._mueve(p.x - this.pos.x, 0, p.z - this.pos.z, P.stepHeight, null);
  }

  _setSurface(gr) {
    const antes = this.platform;
    this.surface = gr;
    this.platform = gr.platform;
    if (gr.platform === antes) return;
    this._ryCoche = undefined;
    gr.platform?.onLand?.(this);
  }

  takeoff(force = false) {
    if (this.stamina < 5 && !force) { this.game.events.emit('toast', { text: 'Estás agotada: descansa un poco' }); return; }
    this.vel.y = P.takeoffImpulse;
    this.vel.x += this._fwd.x * 0.5; this.vel.z += this._fwd.z * 0.5;
    if (this.platform) { this.vel.addScaledVector(this.platform.delta, 1 / Math.max(this.game.lastDt || 0.016, 0.001) * 0.6); }
    this._alAire();
    this.stamina = Math.max(0, this.stamina - 3);
    this.airTime = 0;
    this.game.audio?.flap(true);
    this.game.fx?.feather(this.pos.clone().setY(this.pos.y + 0.15), this.model.variant.wing, 1);
    this.game.events.emit('takeoff', { pos: this.pos.clone() });
  }

  _resources(dt) {
    const g = this.game;
    if (this.state === 'ground') {
      const regen = P.staminaRegenGround * (this.sitting ? 2.2 : 1);
      this.stamina = Math.min(P.staminaMax, this.stamina + regen * dt);
    } else {
      let cost = 0;
      if (g.input.isDown('up')) cost += P.staminaFlapCost;
      if (g.input.isDown('run') && g.input.axis('back', 'forward') > 0) cost += P.staminaBoostCost;
      if (cost === 0) this.stamina = Math.min(P.staminaMax, this.stamina + P.staminaRegenGlide * dt);
      else this.stamina = Math.max(0, this.stamina - cost * dt);
    }
    // La "carga" se regenera muy despacio aunque no comas
    this.poopRegen += dt;
    if (this.poopRegen > 12) { this.poopRegen = 0; if (this.belly < 3) this.belly += 1; }
  }

  setVariant(v) {
    const old = this.model;
    this.model = crearPaloma(v);
    this.model.position.copy(old.position);
    this.model.rotation.copy(old.rotation);
    this.game.scene.add(this.model);
    if (this.carried) this.game.items.attach(this.carried, this.model.beakSocket, this);
    Object.assign(this.model.anim, old.anim);
    old.removeFromParent();
  }

  teleport(x, y, z) {
    this.pos.set(x, y, z); this.vel.set(0, 0, 0); this._alAire(); this.airTime = 0;
  }
}

Object.assign(Player.prototype, VUELO, ACCIONES);

export { ITEM_TYPES };
