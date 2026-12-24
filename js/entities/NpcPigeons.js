// =============================================================
//  NpcPigeons — la bandada del barrio: las crea, les reparte los avisos
//  (arrullos, campana, cacas) y evita que se pisen. Cada paloma, en ./palomas/.
// =============================================================
import { CONFIG } from '../config.js';
import { Perches } from '../world/Perches.js';
import { rand } from '../core/utils.js';
import { Paloma } from './palomas/Paloma.js';

const NP = CONFIG.npcPigeons;
const PP = CONFIG.pigeon;

export class NpcPigeons {
  constructor(game) {
    this.game = game;
    this.perches = new Perches(game.world.physics);
    this.list = [];
    for (let i = 0; i < NP.count; i++) this.list.push(new Paloma(this, i));
    // algunas empiezan posadas
    for (const n of this.list.slice(0, 5)) {
      const p = this.posadero({ high: true });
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

  // Posadero al azar que no quede dentro de una pared
  posadero(opts) {
    let p;
    for (let i = 0; i < 8; i++) { p = this.perches.random(opts); if (!this.game.world.physics.pointInside(p.x, p.y + PP.height / 2, p.z)) break; }
    return p;
  }

  // Que no se metan unas dentro de otras cuando se juntan a comer o a seguir al jugador
  _separar(dt) {
    const L = this.list, S = NP.separacion;
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      if (a.state === 'fly' || a.state === 'perched') continue;
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j];
        if (b.state === 'fly' || b.state === 'perched' || Math.abs(a.pos.y - b.pos.y) > 0.2) continue;
        let dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
        if (d >= S) continue;
        if (d < 1e-3) { dx = 1; dz = 0; d = 1; }
        const k = (S - Math.min(d, S)) * Math.min(0.5, 5 * dt) / d;
        a.pos.x -= dx * k; a.pos.z -= dz * k; b.pos.x += dx * k; b.pos.z += dz * k;
      }
    }
  }

  update(dt) {
    this._separar(dt);
    for (const n of this.list) {
      try { n.update(dt); } catch (e) { if (!n._err) { console.error('[NPC]', e); n._err = true; } n.state = 'wander'; }
    }
  }
}
