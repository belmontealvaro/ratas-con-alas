// Acciones de la paloma del jugador: cagar, comer, coger, beber, arrullar…
// Son métodos de Player (se añaden a su prototipo en Player.js).
import * as THREE from 'three';
import { CONFIG } from '../../config.js';

const P = CONFIG.pigeon;

export const ACCIONES = {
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
  },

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
  },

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
  },

  _pickUp(item) {
    const g = this.game;
    this.model.peck();
    g.items.attach(item, this.model.beakSocket, this);
    this.carried = item;
    g.audio?.peck();
    g.events.emit('pickup', { item, by: 'player' });
  },

  _eatCarried() {
    const it = this.carried;
    this.carried = null;
    it.carriedBy = null;
    this._eat(it);
  },

  dropCarried() {
    const it = this.carried;
    if (!it) return;
    this.carried = null;
    const wp = new THREE.Vector3(); it.mesh.getWorldPosition(wp);
    this.game.items.drop(it, wp, this.vel.clone().multiplyScalar(0.8));
    this.game.events.emit('drop', { item: it, by: 'player' });
  },

  _drink() {
    this.model.peck();
    this.stamina = P.staminaMax;
    this.game.audio?.sip();
    this.game.events.emit('drink', {});
    this.game.events.emit('toast', { text: 'Energía al máximo' });
  },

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
  },

  // Punto de salida y velocidad inicial de la caca (también para la mira)
  poopLaunch() {
    const back = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const origin = this.pos.clone().addScaledVector(back, 0.17);
    origin.y += this.state === 'fly' ? 0.05 : 0.12;
    const vel = this.vel.clone().multiplyScalar(0.9);
    vel.y = Math.min(vel.y, 0) - 0.6;
    if (this.state === 'ground') vel.addScaledVector(back, 0.6);
    return { origin, vel };
  },
};
