// Busca posaderos en altura a partir de los colisionadores del mundo.
// La IA de las palomas los usa para decidir a dónde volar.
import { pick } from '../core/utils.js';

const GOOD_TAGS = new Set([
  'roof', 'cornice', 'ledge', 'balcony', 'railing', 'roof-edge', 'chimney', 'ac-unit', 'antenna',
  'church-roof', 'church-ledge', 'bell-tower', 'bell-tower-top', 'lamp', 'statue-head', 'statue-hand',
  'statue-pedestal', 'tree-top', 'tree-branch', 'kiosk-roof', 'wire', 'pole-top', 'umbrella', 'awning',
  'fountain-top', 'fountain-bowl', 'fountain-rim', 'bench-back',
  'pergola', 'solar-panel', 'sign', 'mural-top',
]);

const INTENTOS = 24;   // sorteos hasta dar con un punto despejado

export class Perches {
  constructor(physics) {
    this.physics = physics;
    // Fuera los que quedan casi enteros dentro de otra pieza (p. ej. tras el muro)
    this.list = physics.colliders.filter((c) => c.perch && c.ia !== false && GOOD_TAGS.has(c.tag) && c.y1 > 0.4 && this._despejado(c));
    this.low = this.list.filter((c) => c.y1 < 4);
    this.high = this.list.filter((c) => c.y1 >= 4);
  }

  // ¿Cabe una paloma de pie, o hay un muro encima del punto?
  _libre(p) { return !this.physics.pointInside(p.x, p.y + 0.15, p.z); }

  _despejado(c) {
    let n = 0;
    for (let i = 0; i < INTENTOS; i++) if (this._libre(this._punto(c))) n++;
    return n >= INTENTOS / 4;
  }

  // Punto aleatorio y despejado sobre la tapa de un colisionador (los balcones, por ejemplo, entran en el muro)
  pointOn(c) {
    let p;
    for (let i = 0; i < INTENTOS; i++) if (this._libre(p = this._punto(c))) break;
    return p;
  }

  _punto(c) {
    if (c.type === 'box') {
      const m = 0.15;
      const x = c.x0 + m + Math.random() * Math.max(0, c.x1 - c.x0 - 2 * m);
      const z = c.z0 + m + Math.random() * Math.max(0, c.z1 - c.z0 - 2 * m);
      return { x: c.x0 + m > c.x1 - m ? (c.x0 + c.x1) / 2 : x, y: c.y1, z: c.z0 + m > c.z1 - m ? (c.z0 + c.z1) / 2 : z, tag: c.tag };
    }
    if (c.type === 'ring') {
      const a = Math.random() * Math.PI * 2, r = (c.rIn + c.rOut) / 2;
      return { x: c.x + Math.cos(a) * r, y: c.y1, z: c.z + Math.sin(a) * r, tag: c.tag };
    }
    const a = Math.random() * Math.PI * 2, r = Math.random() * c.r * 0.5;
    return { x: c.x + Math.cos(a) * r, y: c.y1, z: c.z + Math.sin(a) * r, tag: c.tag };
  }

  random({ high = null, near = null, maxDist = 60 } = {}) {
    let pool = high === null ? this.list : high ? this.high : this.low;
    if (near) {
      const f = pool.filter((c) => {
        const cx = c.type === 'box' ? (c.x0 + c.x1) / 2 : c.x;
        const cz = c.type === 'box' ? (c.z0 + c.z1) / 2 : c.z;
        return Math.hypot(cx - near.x, cz - near.z) < maxDist;
      });
      if (f.length) pool = f;
    }
    return this.pointOn(pick(pool));
  }
}
