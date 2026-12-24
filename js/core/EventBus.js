// Bus de eventos mínimo. Los sistemas se comunican sin conocerse entre sí.
// Eventos usados (ver README): 'eat', 'poop', 'splat', 'land', 'takeoff',
// 'steal', 'bathe', 'coo', 'flock', 'bell', 'mission', 'score', 'toast'...
export class EventBus {
  constructor() { this.map = new Map(); }

  on(type, fn) {
    if (!this.map.has(type)) this.map.set(type, new Set());
    this.map.get(type).add(fn);
    return () => this.off(type, fn);
  }

  off(type, fn) { this.map.get(type)?.delete(fn); }

  emit(type, payload = {}) {
    const set = this.map.get(type);
    if (set) for (const fn of [...set]) {
      try { fn(payload); } catch (e) { console.error(`[EventBus] error en '${type}':`, e); }
    }
    const any = this.map.get('*');
    if (any) for (const fn of [...any]) {
      try { fn({ type, ...payload }); } catch (e) { console.error(`[EventBus] error en '*' (${type}):`, e); }
    }
  }
}
