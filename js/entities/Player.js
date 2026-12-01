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
import { PigeonModel } from './PigeonModel.js';
import { clamp, damp, dampAngle, wrapAngle } from '../core/utils.js';
import { LAYOUT } from '../world/layout.js';

const P = CONFIG.pigeon;

export class Player {
  constructor(game) {
    this.game = game;
    this.model = new PigeonModel(game.settings.variant || 'bluebar');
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
    const move = new THREE.Vector3().addScaledVector(this._fwd, fIn).addScaledVector(this._right, rIn);
    const hasMove = move.lengthSq() > 0.01;
    if (hasMove) move.normalize();

    this.stun = Math.max(0, this.stun - dt);
    if (this.stun > 0) { move.set(0, 0, 0); }

    // Plataforma móvil: arrastra a la paloma
    if (this.state === 'ground' && this.platform) this.pos.add(this.platform.delta);

    if (this.state === 'ground') this._updateGround(dt, move, hasMove);
    else this._updateFly(dt, move, hasMove, fIn);

    // Límites del mundo
    const LIM = 95;
    if (Math.abs(this.pos.x) > LIM || Math.abs(this.pos.z) > LIM) {
      this.pos.x = Math.max(-LIM, Math.min(LIM, this.pos.x));
      this.pos.z = Math.max(-LIM, Math.min(LIM, this.pos.z));
      if (!this._limitWarn || g.time - this._limitWarn > 4) { this._limitWarn = g.time; g.events.emit('toast', { text: 'Más allá no hay migas. Vuelve a la plaza.' }); }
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
    this.pos.addScaledVector(this.vel, dt);
    g.world.physics.resolve(this.pos, P.radius, P.height, P.stepHeight, this.vel);
    this._pushOutOfActors();

    const gr = this._ground(this.pos.x, this.pos.z, this.pos.y, P.stepHeight);
    if (this.pos.y <= gr.y + 0.001) {
      this.pos.y = gr.y;
      this.vel.y = 0;
      this._setSurface(gr);
    } else if (this.pos.y > gr.y + 0.35) {
      // nos hemos caído de un borde: abrir alas
      this.state = 'fly';
      this.platform = null;
      this.sitting = false;
    }

    // Pasitos (sonido)
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (hs > 0.3 && this.pos.y <= gr.y + 0.01) {
      this._step = (this._step || 0) + hs * dt * 5.5;
      if (this._step > 1) { this._step = 0; g.audio?.step?.(this.inWater); }
    }

    // Agua
    const wasIn = this.inWater;
    this.inWater = this.surface?.tag === 'fountain-water';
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

  // Obstáculos que se mueven: piernas de la gente, coches, el gato
  _pushOutOfActors() {
    const g = this.game, p = this.pos;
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
  }

  _setSurface(gr) {
    const prevTag = this.surface?.tag;
    this.surface = gr;
    this.platform = gr.platform;
    if (gr.platform && prevTag !== gr.tag) gr.platform.onLand?.(this);
  }

  takeoff(force = false) {
    if (this.stamina < 5 && !force) { this.game.events.emit('toast', { text: 'Estás agotada: descansa un poco' }); return; }
    this.state = 'fly';
    this.vel.y = P.takeoffImpulse;
    this.vel.x += this._fwd.x * 0.5; this.vel.z += this._fwd.z * 0.5;
    if (this.platform) { this.vel.addScaledVector(this.platform.delta, 1 / Math.max(this.game.lastDt || 0.016, 0.001) * 0.6); }
    this.platform = null;
    this.sitting = false;
    this.stamina -= 3;
    this.airTime = 0;
    this.game.audio?.flap(true);
    this.game.fx?.feather(this.pos.clone().setY(this.pos.y + 0.15), this.model.variant.wing, 1);
    this.game.events.emit('takeoff', { pos: this.pos.clone() });
  }

  // -------------------- Volando --------------------
  _updateFly(dt, move, hasMove, fIn) {
    const g = this.game, inp = g.input;
    this.airTime += dt;
    const boost = inp.isDown('run') && fIn > 0 && this.stamina > 1;
    let targetSpeed = P.flyHoverSpeed;
    if (hasMove) targetSpeed = fIn > 0 ? (boost ? P.flyBoostSpeed : P.flySpeed) : P.flySpeed * 0.45;
    const tx = hasMove ? move.x * targetSpeed : 0, tz = hasMove ? move.z * targetSpeed : 0;
    const accel = hasMove ? P.flyAccel : P.flyAccel * 0.8;
    this.vel.x = damp(this.vel.x, tx, accel, dt);
    this.vel.z = damp(this.vel.z, tz, accel, dt);

    // Vertical: subir/bajar con teclas + mirar arriba/abajo al ir hacia delante
    const hs = Math.hypot(this.vel.x, this.vel.z);
    const pitch = g.cameraRig ? g.cameraRig.pitch : 0;
    let vyT = hs > 3 ? -P.glideSink : -0.35;
    let flap = hs > 3 ? 0.25 : 0.7;
    if (fIn > 0 && hs > 2.5) vyT += clamp(-(pitch - 0.25), -1, 1) * hs * 0.45;
    const tired = this.stamina <= 0.5;
    if (inp.isDown('up') && !tired) { vyT = P.climbSpeed + Math.max(0, vyT * 0.5); flap = 1; }
    if (inp.isDown('down')) { vyT = -P.diveSpeed; flap = 0; }
    if (tired) vyT = Math.min(vyT, -1.6);
    if (this.pos.y > P.maxAltitude) vyT = Math.min(vyT, -0.5);
    this.vel.y = damp(this.vel.y, vyT, 3, dt);
    this.flapLevel = flap;
    if (boost) this.flapLevel = 1;

    const prevYaw = this.yaw;
    if (hs > 0.3) this.yaw = dampAngle(this.yaw, Math.atan2(this.vel.x, this.vel.z), 5, dt);
    else if (hasMove) this.yaw = dampAngle(this.yaw, Math.atan2(move.x, move.z), 5, dt);
    const yawRate = wrapAngle(this.yaw - prevYaw) / Math.max(dt, 1e-4);

    // Ayuda al aterrizaje: si bajas despacio cerca de un posadero estrecho, te centra encima
    if (hs < 3.5 && this.vel.y < 0.2 && !inp.isDown('up')) {
      const near = g.world.physics.groundAt(this.pos.x, this.pos.z, this.pos.y, 0.05, 0.4);
      const here = g.world.physics.groundAt(this.pos.x, this.pos.z, this.pos.y, 0.05, 0);
      if (near.collider && near.y > here.y + 0.2 && this.pos.y - near.y < 1.8) {
        const t = g.world.physics.closestOnTop(near.collider, this.pos.x, this.pos.z);
        this.pos.x += (t.x - this.pos.x) * Math.min(1, 4 * dt);
        this.pos.z += (t.z - this.pos.z) * Math.min(1, 4 * dt);
      }
    }

    const prevY = this.pos.y;
    this.pos.addScaledVector(this.vel, dt);
    const hit = g.world.physics.resolve(this.pos, P.radius, P.height, 0.05, this.vel);
    if (hit.wall && hs > 9) this._bonk();

    // ¿Aterrizamos?
    const gr = this._ground(this.pos.x, this.pos.z, Math.max(prevY, this.pos.y), 0.05);
    if (this.pos.y <= gr.y && this.vel.y <= 0.5 && this.airTime > 0.15) {
      this.pos.y = gr.y;
      this.state = 'ground';
      this.vel.y = 0;
      this.vel.x *= 0.3; this.vel.z *= 0.3;
      this._setSurface(gr);
      g.audio?.flap(false);
      if (gr.y > 0.3) g.fx?.dust(this.pos);
      g.events.emit('land', { tag: gr.tag, y: gr.y, pos: this.pos.clone(), platform: gr.platform });
    } else if (this.pos.y < gr.y) {
      this.pos.y = gr.y;
      this.vel.y = Math.max(0, this.vel.y);
    }
    this.altitudeMax = Math.max(this.altitudeMax, this.pos.y);

    // Animación de vuelo
    const a = this.model.anim;
    a.flap = this.flapLevel;
    a.bank = damp(a.bank, clamp(-yawRate * 0.12, -0.7, 0.7), 6, dt);
    a.pitch = damp(a.pitch, clamp(-this.vel.y * 0.08, -0.5, 0.6), 6, dt);
    if (this.flapLevel > 0.6 && Math.random() < dt * 3) g.audio?.flap(true, 0.4);
  }

  _bonk() {
    const g = this.game;
    this.stun = 0.9;
    this.vel.multiplyScalar(-0.2);
    g.fx?.feather(this.pos.clone().setY(this.pos.y + 0.2), this.model.variant.wing, 5);
    g.audio?.bonk();
    g.events.emit('bonk', {});
    g.events.emit('toast', { text: '¡Pum! Cristal no, pared…' });
  }

  // -------------------- Acciones --------------------
  _actions(dt) {
    const g = this.game, inp = g.input;
    this.poopTimer -= dt;
    this.cooTimer = Math.max(0, this.cooTimer - dt);

    // Cagar
    if ((inp.wasPressed('poop') || inp.mousePressed.has(0)) && this.poopTimer <= 0) this.poop();

    // Arrullar
    if (inp.wasPressed('coo') && this.cooTimer <= 0) {
      this.cooTimer = 1.4;
      g.audio?.coo(1);
      g.events.emit('coo', { pos: this.pos.clone(), by: 'player' });
    }

    // Sentarse
    if (inp.wasPressed('sit') && this.state === 'ground') this.sitting = !this.sitting;

    // Soltar
    if (inp.wasPressed('drop') && this.carried) this.dropCarried();

    // Interactuar (E o clic derecho)
    const action = this._findInteraction();
    this.prompt = action ? action.label : '';
    if ((inp.wasPressed('interact') || inp.mousePressed.has(2)) && action) action.run();
  }

  _findInteraction() {
    const g = this.game;
    const head = this.pos.clone(); head.y += 0.05;
    const mouth = head.clone().addScaledVector(new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 0.15);

    if (this.carried) {
      const it = this.carried;
      // ¿algo cercano acepta lo que llevo? (p. ej. el nido acepta ramitas)
      const acc = g.world.nearestInteractable(this.pos, (x) => x.accepts === it.type);
      if (acc) return { label: acc.label, run: () => acc.action(g, this) };
      if (it.def.edible) return { label: `Comerte ${it.def.name}`, run: () => this._eatCarried() };
      return { label: `Soltar ${it.def.name}`, run: () => this.dropCarried() };
    }
    if (this.state === 'ground') {
      const item = g.items.nearest(mouth, P.interactRadius);
      if (item) {
        if (item.def.carriable) return { label: `Coger ${item.def.name}`, run: () => this._pickUp(item) };
        if (item.def.edible) return { label: `Comer ${item.def.name}`, run: () => this._eat(item) };
      }
      if (this.inWater) {
        return { label: 'Pescar una moneda del fondo', run: () => {
          this.model.peck(); g.fx?.splash(this.pos.clone().setY(0.44), 0.5); g.audio?.splash();
          this._pickUp(g.items.spawn('coin', this.pos.clone()));
          g.events.emit('toast', { text: 'Una moneda… ¿a quién se la darás?' });
        } };
      }
      if (this.surface?.tag === 'fountain-rim') {
        return { label: 'Beber agua', run: () => this._drink() };
      }
    }
    const it = g.world.nearestInteractable(this.pos);
    if (it) return { label: it.label, run: () => it.action(g, this) };
    if (this.state === 'ground') {
      const near = g.npcs?.nearest(this.pos, 1.0);
      if (near) return { label: 'Cortejar (arrullo)', run: () => { this.cooTimer = 1.4; g.audio?.coo(1.1); g.events.emit('coo', { pos: this.pos.clone(), by: 'player', court: near }); } };
    }
    return null;
  }

  _eat(item) {
    const g = this.game;
    this.model.peck();
    g.fx?.crumbs(item.pos);
    g.items.remove(item);
    this.belly = Math.min(P.bellyMax, this.belly + item.def.nutrition);
    this.stamina = Math.min(P.staminaMax, this.stamina + item.def.nutrition * 4);
    g.audio?.peck();
    g.addScore(item.def.score, 'comer');
    g.events.emit('eat', { type: item.type, item, by: 'player' });
  }

  _pickUp(item) {
    const g = this.game;
    this.model.peck();
    g.items.attach(item, this.model.beakSocket, this);
    this.carried = item;
    g.audio?.peck();
    g.events.emit('pickup', { item, by: 'player' });
  }

  _eatCarried() {
    const it = this.carried;
    this.carried = null;
    it.carriedBy = null;
    this._eat(it);
  }

  dropCarried() {
    const it = this.carried;
    if (!it) return;
    this.carried = null;
    const wp = new THREE.Vector3(); it.mesh.getWorldPosition(wp);
    this.game.items.drop(it, wp, this.vel.clone().multiplyScalar(0.8));
    this.game.events.emit('drop', { item: it, by: 'player' });
  }

  _drink() {
    this.model.peck();
    this.stamina = P.staminaMax;
    this.game.audio?.sip();
    this.game.events.emit('drink', {});
    this.game.events.emit('toast', { text: 'Energía al máximo' });
  }

  poop() {
    const g = this.game;
    if (!P.infinitePoop && !g.settings.infinitePoop && this.belly < 1) {
      this.poopTimer = 0.6;
      g.events.emit('toast', { text: 'No te queda nada dentro: come algo' });
      return;
    }
    this.poopTimer = P.poopCooldown;
    if (!P.infinitePoop && !g.settings.infinitePoop) this.belly -= 1;
    const { origin, vel } = this.poopLaunch();
    g.poop.fire(origin, vel, 'player');
    this.model.poopKick();
    g.events.emit('poop', { pos: origin, flying: this.state === 'fly', height: this.pos.y });
  }

  // Punto de salida y velocidad inicial de la caca (también para la mira)
  poopLaunch() {
    const back = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const origin = this.pos.clone().addScaledVector(back, 0.17);
    origin.y += this.state === 'fly' ? 0.05 : 0.12;
    const vel = this.vel.clone().multiplyScalar(0.9);
    vel.y = Math.min(vel.y, 0) - 0.6;
    if (this.state === 'ground') vel.addScaledVector(back, 0.6);
    return { origin, vel };
  }

  _resources(dt) {
    const g = this.game;
    if (this.state === 'ground') {
      const regen = P.staminaRegenGround * (this.sitting ? 2.2 : 1);
      this.stamina = Math.min(P.staminaMax, this.stamina + regen * dt);
    } else {
      let cost = 0;
      if (g.input.isDown('up')) cost += P.staminaFlapCost;
      if (g.input.isDown('run')) cost += P.staminaBoostCost;
      if (cost === 0) this.stamina = Math.min(P.staminaMax, this.stamina + P.staminaRegenGlide * dt);
      else this.stamina = Math.max(0, this.stamina - cost * dt);
    }
    // La "carga" se regenera muy despacio aunque no comas
    this.poopRegen += dt;
    if (this.poopRegen > 12) { this.poopRegen = 0; if (this.belly < 3) this.belly += 1; }
  }

  setVariant(v) {
    const old = this.model;
    this.model = new PigeonModel(v);
    this.model.position.copy(old.position);
    this.model.rotation.copy(old.rotation);
    this.game.scene.add(this.model);
    if (this.carried) this.game.items.attach(this.carried, this.model.beakSocket, this);
    old.removeFromParent();
  }

  teleport(x, y, z) {
    this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.state = 'fly'; this.airTime = 0;
  }
}

export { ITEM_TYPES };
