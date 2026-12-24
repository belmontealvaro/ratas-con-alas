// Gestor de misiones: escucha eventos, cuenta progreso y guarda lo logrado.
import { MISSIONS } from '../data/missions.js';
import { MAPA } from '../world/layout.js';

const ACTIVE = 3;
const KEY = 'palomas.progress' + MAPA.guardado;
const GUARDAR_CADA = 500;   // ms de espera para juntar varios cambios de puntos en un guardado
const nuevo = () => ({ progress: 0, done: false, vistos: [] });

export class Missions {
  constructor(game) {
    this.game = game;
    this.defs = MISSIONS;
    this.state = new Map(MISSIONS.map((m) => [m.id, nuevo()]));
    this._load();

    const events = new Set(MISSIONS.filter((m) => m.event).map((m) => m.event));
    for (const ev of events) game.events.on(ev, (e) => this._on(ev, e));

    game.events.on('score', () => { clearTimeout(this._st); this._st = setTimeout(() => this._save(), GUARDAR_CADA); });
    addEventListener('pagehide', () => { if (this._st) this._save(); });   // al cerrar o cambiar de mapa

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

  get active() { return this.pending.slice(0, ACTIVE); }
  get completed() { return this.defs.filter((m) => this.state.get(m.id).done); }

  get pending() { return this.defs.filter((m) => !this.state.get(m.id).done); }

  _on(ev, e) {
    const aLaVista = this.active;
    // Todas las pendientes cuentan, aunque no estén a la vista
    for (const m of this.pending) {
      if (m.event !== ev) continue;
      if (m.filter && !m.filter(e, this.game)) continue;
      if (m.distinto) {
        const k = m.distinto(e, this.game), { vistos } = this.state.get(m.id);
        if (vistos.includes(k)) {
          if (aLaVista.includes(m)) this.game.events.emit('toast', { text: `${m.title}: eso ya cuenta, prueba con otra cosa` });
          continue;
        }
        vistos.push(k);
      }
      this._avanzar(m, this.state.get(m.id).progress + 1);
    }
  }

  _avanzar(m, hasta) {
    const s = this.state.get(m.id);
    if (s.done) return;
    s.progress = Math.min(m.goal, hasta);
    if (s.progress >= m.goal) {
      s.done = true;
      this.game.addScore(m.reward, 'misión');
      this.game.audio?.success();
      this.game.events.emit('mission', { mission: m });
      this.game.events.emit('toast', { text: `Misión cumplida: ${m.title} (+${m.reward})`, big: true });
    }
    if (s.done || !m.valor) this._save();   // lo que sube y baja solo no se guarda
    this.game.events.emit('missions-changed', {});
  }

  update() {
    if (!this.game.started) return;
    for (const m of this.pending) {
      if (m.valor) {
        const v = Math.min(m.goal, m.valor(this.game));
        if (v !== this.state.get(m.id).progress) this._avanzar(m, v);
      } else if (m.check?.(this.game)) this._avanzar(m, m.goal);
    }
  }

  reset() {
    for (const k of this.state.keys()) this.state.set(k, nuevo());
    this.game.score = 0;
    this._save();
    this.game.events.emit('missions-changed', {});
  }

  _save() {
    clearTimeout(this._st); this._st = 0;
    try {
      const o = {};
      for (const m of this.defs) {
        const { progress, done, vistos } = this.state.get(m.id);
        if (done || (progress && !m.valor)) o[m.id] = { progress, done, ...(!done && vistos.length ? { vistos } : {}) };
      }
      localStorage.setItem(KEY, JSON.stringify({ m: o, score: this.game.score }));
    } catch (_) {}
  }

  // Lo guardado puede ser de otra versión o estar dañado: se aprovecha solo lo que tenga sentido
  _load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!d) return;
      for (const m of this.defs) {
        const v = d.m?.[m.id];
        if (!v || typeof v !== 'object') continue;
        const s = this.state.get(m.id);
        s.done = v.done === true || (!m.valor && +v.progress >= m.goal);
        s.progress = s.done ? m.goal : m.valor ? 0 : Math.max(0, Math.floor(+v.progress) || 0);
        if (m.distinto && Array.isArray(v.vistos)) s.vistos = v.vistos.slice(0, m.goal);
      }
      if (Number.isFinite(+d.score)) this.game.score = Math.floor(+d.score);
    } catch (_) {}
  }
}
