// =============================================================
//  Humans — gestor de vecinos. Cada rol (./roles/) crea a los suyos
//  en spawn() y define su comportamiento en update().
// =============================================================
import { Human } from './Human.js';
import { ROLES } from './roles/index.js';
import { MAPA } from '../../world/layout.js';

export class Humans {
  constructor(game) {
    this.game = game;
    game.platforms = game.platforms || [];
    this.list = [];
    this._updaters = [];
    for (const name of MAPA.roles) {
      try { ROLES[name].spawn(this); } catch (e) { console.error(`[Humans] No se pudo crear el rol '${name}':`, e); }
    }
  }

  // Crea un humano de un rol y lo añade a la plaza
  add(role, opts) {
    const h = new Human(this, role, opts);
    this.list.push(h);
    return h;
  }

  // Lógica extra por frame a nivel de gestor (p. ej. el flash de los turistas)
  onUpdate(fn) { this._updaters.push(fn); }

  init() {
    for (const h of this.list) h.R.init?.(h);
  }

  update(dt) {
    for (const fn of this._updaters) fn(dt);
    for (const h of this.list) {
      try { h.update(dt); } catch (e) { if (!h._err) { console.error('[Human]', h.role, e); h._err = true; } }
    }
  }
}
