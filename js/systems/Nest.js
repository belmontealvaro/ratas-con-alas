// =============================================================
//  Nest — construir un nido en el campanario con ramitas.
//  Las ramitas caen bajo los árboles (tipo 'twig'). Llévalas en el pico
//  y suéltalas (G) o pulsa E en el campanario. Con NEED ramitas el nido
//  aparece: sentarse en él recarga la energía a toda velocidad.
//  Emite: 'nest-twig' { count }, 'nest-built'
// =============================================================
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { LAYOUT, MAPA } from '../world/layout.js';
import { rand, clamp, mat } from '../core/utils.js';
import { G } from '../graficos/registro.js';

const NEED = 5;
const RECARGA = 30;   // energía extra por segundo dentro del nido
const KEY = 'palomas.nest' + MAPA.guardado;

export class Nest {
  constructor(game) {
    this.game = game;
    const b = game.world.anchors.belfry;
    // el nido va en una esquina del campanario, lejos de la campana
    this.pos = new THREE.Vector3(b.x - 1.4, b.y, b.z + 1.4);
    this.count = 0;
    try { this.count = clamp(Math.floor(+localStorage.getItem(KEY)) || 0, 0, NEED); } catch (_) {}

    // malla del nido: se va completando con cada ramita
    this.group = new THREE.Group();
    this.group.position.copy(this.pos);
    game.scene.add(this.group);
    const twigMat = mat(0x7a5634), V = G.vehiculos?.iniciar(game);
    this.sticks = [];
    for (let i = 0; i < NEED * 6; i++) {
      const a = (i / (NEED * 6)) * Math.PI * 2 * 3 + rand(-0.2, 0.2);
      const r = 0.17 + (i % 3) * 0.025;
      const m = V ? V.palito(rand(0.22, 0.32)) : new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, rand(0.22, 0.32), 4), twigMat);
      m.position.set(Math.cos(a) * r, 0.02 + Math.floor(i / 10) * 0.025, Math.sin(a) * r);
      m.rotation.set(Math.PI / 2 + rand(-0.12, 0.12), 0, a + Math.PI / 2 + rand(-0.25, 0.25));
      if (V) m.rotation.set(Math.PI / 2 + rand(-0.14, 0.14), rand(-0.45, 0.45) - a, 0, 'YXZ');   // rodeando el cuenco
      m.castShadow = true;
      this.group.add(m);
      this.sticks.push(m);
    }
    // cuenco de paja/barro
    this.bowl = V ? V.cuencoNido() : new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.06, 6, 16), mat(0x6b4a2e, { roughness: 1 }));
    this.bowl.rotation.x = -Math.PI / 2; this.bowl.scale.z = 0.7; this.bowl.position.y = 0.04;
    this.bowl.castShadow = true;
    this.group.add(this.bowl);
    this._refresh();

    // posadero del nido
    this.collider = game.world.physics.addCyl(this.pos.x, this.pos.z, 0.26, this.pos.y, this.pos.y + 0.05, 'nest', { solid: false });

    // interacción: dejar ramita en el campanario
    const self = this;
    game.world.interactables.push({
      id: 'nest',
      get label() { return self.count >= NEED ? 'Acurrucarte en tu nido' : `Añadir ramita al nido (${self.count}/${NEED})`; },
      pos: this.pos, radius: 1.6, accepts: 'twig',
      get enabled() { return self.count >= NEED || game.player?.carried?.type === 'twig'; },
      action(g, player) {
        if (self.count >= NEED) {
          player.pos.set(self.pos.x, self.pos.y + 0.05, self.pos.z);
          player.state = 'ground'; player.sitting = true; player.vel.set(0, 0, 0);
          g.events.emit('toast', { text: 'En casa. La energía se recupera rapidísimo' });
          return;
        }
        if (player.carried?.type !== 'twig') return;
        const it = player.carried; player.carried = null; it.carriedBy = null; g.items.remove(it);
        self.addTwig();
      },
    });

    // soltar una ramita cerca también cuenta
    game.events.on('drop', ({ item, by }) => {
      if (by !== 'player' || item.type !== 'twig' || this.built) return;   // ya terminado: la ramita se queda ahí
      if (item.pos.distanceTo(this.pos) > 2) return;
      game.items.remove(item);
      this.addTwig();
    });
  }

  get built() { return this.count >= NEED; }

  addTwig() {
    if (this.built) return;
    const g = this.game;
    this.count = Math.min(NEED, this.count + 1);
    try { localStorage.setItem(KEY, this.count); } catch (_) {}
    this._refresh();
    g.audio?.rustle();
    g.fx?.dust(this.pos);
    g.events.emit('nest-twig', { count: this.count });
    if (this.built) {
      g.addScore(80, 'nido');
      g.audio?.success();
      g.events.emit('nest-built', {});
      g.events.emit('toast', { text: `¡Nido terminado! Ya tienes casa en ${MAPA.textos.nido}`, big: true });
    } else {
      g.events.emit('toast', { text: `Ramita al nido: ${this.count}/${NEED}` });
    }
  }

  reset() {
    this.count = 0;
    try { localStorage.removeItem(KEY); } catch (_) {}
    this._refresh();
  }

  _refresh() {
    const show = Math.round((this.count / NEED) * this.sticks.length);
    this.sticks.forEach((s, i) => { s.visible = i < show; });
    this.bowl.visible = this.count > 0;
    this.bowl.scale.set(0.5 + 0.5 * this.count / NEED, 0.5 + 0.5 * this.count / NEED, 0.7);
  }

  init() {
    // ramitas bajo los árboles
    for (const t of LAYOUT.trees) {
      for (let i = 0; i < 2; i++) this.game.items.spawn('twig', { x: t.x + rand(-1.2, 1.2), y: 0.4, z: t.z + rand(-1.2, 1.2) });
    }
    this._t = 30;
  }

  update(dt) {
    // reponer ramitas de vez en cuando (el viento)
    this._t -= dt;
    if (this._t <= 0) {
      this._t = 40;
      const n = this.game.items.list.filter((i) => i.type === 'twig').length;
      if (n < 6) {
        const t = LAYOUT.trees[Math.floor(Math.random() * LAYOUT.trees.length)];
        this.game.items.spawn('twig', { x: t.x + rand(-1.2, 1.2), y: 4, z: t.z + rand(-1.2, 1.2) }, true);
      }
    }
    // dentro del nido se descansa mejor
    const p = this.game.player;
    if (this.built && p.state === 'ground' && p.surface?.tag === 'nest') p.stamina = Math.min(CONFIG.pigeon.staminaMax, p.stamina + RECARGA * dt);
  }
}
