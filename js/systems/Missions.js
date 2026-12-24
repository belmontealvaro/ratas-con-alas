// Gestor de misiones: escucha eventos, cuenta progreso y guarda lo logrado.
import { MISSIONS } from '../data/missions.js';
import { MAPA } from '../world/layout.js';

const ACTIVE = 3;
const KEY = 'palomas.progress' + MAPA.guardado;

export class Missions {
  constructor(game) {
    this.game = game;
    this.defs = MISSIONS;
    this.state = new Map(MISSIONS.map((m) => [m.id, { progress: 0, done: false }]));
    this._load();
    this._lampSet = new Set();

    const events = new Set(MISSIONS.filter((m) => m.event).map((m) => m.event));
    for (const ev of events) game.events.on(ev, (e) => this._on(ev, e));

    game.events.on('score', () => { clearTimeout(this._st); this._st = setTimeout(() => this._save(), 500); });

    // 'binned': soltar papel/colilla junto a una papelera
    game.events.on('drop', ({ item }) => {
      if (!['paper', 'butt'].includes(item.type)) return;
      const bin = game.world.interactables.find((i) => i.id === 'bin' && Math.hypot(i.pos.x - item.pos.x, i.pos.z - item.pos.z) < 0.6);
      if (bin) {
        game.items.remove(item);
        game.events.emit('binned', {});
        game.events.emit('toast', { text: '¡Qué paloma más cívica!' });
      }
    });
  }

  get active() {
    return this.defs.filter((m) => !this.state.get(m.id).done).slice(0, ACTIVE);
  }
  get completed() { return this.defs.filter((m) => this.state.get(m.id).done); }

  get pending() { return this.defs.filter((m) => !this.state.get(m.id).done); }

  _on(ev, e) {
    // Todas las pendientes cuentan, aunque no estén a la vista
    for (const m of this.pending) {
      if (m.event !== ev) continue;
      if (m.filter && !m.filter(e, this.game)) continue;
      if (m.id === 'lamp') {
        const k = Math.round(e.pos.x) + ',' + Math.round(e.pos.z);
        if (this._lampSet.has(k)) continue;
        this._lampSet.add(k);
      }
      this._advance(m);
    }
  }

  _advance(m, n = 1) {
    const s = this.state.get(m.id);
    if (s.done) return;
    s.progress = Math.min(m.goal, s.progress + n);
    if (s.progress >= m.goal) {
      s.done = true;
      this.game.addScore(m.reward, 'misión');
      this.game.audio?.success();
      this.game.events.emit('mission', { mission: m });
      this.game.events.emit('toast', { text: `Misión cumplida: ${m.title} (+${m.reward})`, big: true });
    }
    this._save();
    this.game.events.emit('missions-changed', {});
  }

  update() {
    for (const m of this.pending) if (m.check && m.check(this.game)) this._advance(m);
  }

  reset() {
    for (const s of this.state.values()) { s.progress = 0; s.done = false; }
    this._lampSet.clear();
    this._save();
    this.game.events.emit('missions-changed', {});
  }

  _save() {
    try {
      const o = {};
      for (const [k, v] of this.state) if (v.progress) o[k] = v;
      localStorage.setItem(KEY, JSON.stringify({ m: o, score: this.game.score }));
    } catch (_) {}
  }

  _load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!d) return;
      for (const [k, v] of Object.entries(d.m || {})) if (this.state.has(k)) this.state.set(k, v);
      this.game.score = d.score || 0;
    } catch (_) {}
  }
}
