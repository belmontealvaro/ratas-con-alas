// =============================================================
//  Physics — colisiones estáticas muy simples y rápidas.
//  Formas: 'box' (AABB), 'cyl' (cilindro vertical), 'ring' (anillo,
//  como el borde de la fuente). Cada forma tiene tapa superior
//  sobre la que cualquier criatura puede posarse.
//  Una rejilla espacial hace que escale a miles de colisionadores.
// =============================================================

import { rayBox, rayCyl, rayRing } from './Rayos.js';

const CELL = 6;
const EPS = 0.001;
const MAX_TROZOS = 24;   // tope de trozos por movimiento

export class Physics {
  constructor() {
    this.colliders = [];
    this.grid = new Map();
    this._qid = 0;
  }

  // ---------- Alta de colisionadores ----------
  _insert(c) {
    c.id = this.colliders.length;
    c.solid = c.solid !== false;
    c.perch = c.perch !== false;
    c._q = 0;
    this.colliders.push(c);
    const b = this._bounds(c);
    for (let gx = Math.floor(b.x0 / CELL); gx <= Math.floor(b.x1 / CELL); gx++)
      for (let gz = Math.floor(b.z0 / CELL); gz <= Math.floor(b.z1 / CELL); gz++) {
        const k = gx + ',' + gz;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(c);
      }
    return c;
  }

  _bounds(c) {
    if (c.type === 'box') return { x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1 };
    const r = c.type === 'ring' ? c.rOut : c.r;
    return { x0: c.x - r, x1: c.x + r, z0: c.z - r, z1: c.z + r };
  }

  // Caja por esquinas
  addBox(x0, y0, z0, x1, y1, z1, tag = 'box', opts = {}) {
    return this._insert({ type: 'box', x0, y0, z0, x1, y1, z1, tag, ...opts });
  }
  // Caja por centro de la base + tamaño
  addBoxAt(cx, by, cz, w, h, d, tag, opts) {
    return this.addBox(cx - w / 2, by, cz - d / 2, cx + w / 2, by + h, cz + d / 2, tag, opts);
  }
  addCyl(x, z, r, y0, y1, tag = 'cyl', opts = {}) {
    return this._insert({ type: 'cyl', x, z, r, y0, y1, tag, ...opts });
  }
  // Caja girada (ry) aproximada: exacta si el giro es múltiplo de 90º,
  // si no, una cadena de cilindros a lo largo del lado largo.
  addOrientedBox(cx, cz, ry, w, d, y0, y1, tag, opts = {}) {
    const q = ((ry % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
    if (q < 0.01 || q > Math.PI / 2 - 0.01) {
      const odd = Math.round(ry / (Math.PI / 2)) % 2 !== 0;
      const [W, Dd] = odd ? [d, w] : [w, d];
      return this.addBox(cx - W / 2, y0, cz - Dd / 2, cx + W / 2, y1, cz + Dd / 2, tag, opts);
    }
    const long = Math.max(w, d), short = Math.min(w, d);
    const ax = w >= d ? [Math.cos(ry), -Math.sin(ry)] : [Math.sin(ry), Math.cos(ry)];
    const n = Math.max(1, Math.ceil(long / short));
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      out.push(this.addCyl(cx + ax[0] * t * long, cz + ax[1] * t * long, short / 2 + 0.02, y0, y1, tag, opts));
    }
    return out;
  }

  addRing(x, z, rIn, rOut, y0, y1, tag = 'ring', opts = {}) {
    return this._insert({ type: 'ring', x, z, rIn, rOut, y0, y1, tag, ...opts });
  }

  // ---------- Consultas ----------
  _near(x, z, r = 0) {
    const out = [];
    const q = ++this._qid;
    for (let gx = Math.floor((x - r) / CELL); gx <= Math.floor((x + r) / CELL); gx++)
      for (let gz = Math.floor((z - r) / CELL); gz <= Math.floor((z + r) / CELL); gz++) {
        const cell = this.grid.get(gx + ',' + gz);
        if (!cell) continue;
        for (const c of cell) if (c._q !== q) { c._q = q; out.push(c); }
      }
    return out;
  }

  _contains(c, x, z, pad = 0) {
    if (c.type === 'box') return x >= c.x0 - pad && x <= c.x1 + pad && z >= c.z0 - pad && z <= c.z1 + pad;
    const d = Math.hypot(x - c.x, z - c.z);
    if (c.type === 'cyl') return d <= c.r + pad;
    return d >= c.rIn - pad && d <= c.rOut + pad;
  }

  // Altura del suelo bajo (x,z) que sea alcanzable desde y (+maxStep).
  // Devuelve { y, collider } — collider null = suelo de la calle.
  groundAt(x, z, y = Infinity, maxStep = 0.25, pad = 0) {
    let best = 0, bestC = null;
    for (const c of this._near(x, z, pad)) {
      if (!c.perch) continue;
      if (c.y1 > y + maxStep) continue;
      if (c.y1 <= best) continue;
      if (this._contains(c, x, z, pad)) { best = c.y1; bestC = c; }
    }
    return { y: best, collider: bestC };
  }

  // Mueve la cápsula d = (dx, dy, dz) a trozos más cortos que su radio, para que
  // no atraviese nada por muy rápido que vaya o muy largo que sea el fotograma.
  mover(pos, dx, dy, dz, radius, height, stepHeight, vel = null) {
    const n = Math.min(MAX_TROZOS, Math.max(1, Math.ceil(Math.hypot(dx, dz) / (radius * 0.9))));
    const info = { wall: false, ceiling: false, nx: 0, nz: 0, golpe: 0 };
    const y = pos.y;   // altura de partida: decide si se cae sobre una tapa o se choca de lado
    for (let i = 0; i < n; i++) {
      const x = pos.x, z = pos.z;
      const libre = !this._dentro(pos, height, stepHeight, y);
      pos.x += dx / n; pos.y += dy / n; pos.z += dz / n;
      this.resolve(pos, radius, height, stepHeight, vel, y, info);
      if (!libre || !this._dentro(pos, height, stepHeight, y)) continue;
      // En una esquina una pared puede empujar hacia otra: segunda pasada y, si no, quedarse donde estaba
      this.resolve(pos, radius, height, stepHeight, vel, y, info);
      if (this._dentro(pos, height, stepHeight, y)) { pos.x = x; pos.z = z; if (vel) { vel.x = 0; vel.z = 0; } }
    }
    return info;
  }

  // ¿El eje de la cápsula está metido en un sólido?
  _dentro(pos, height, stepHeight, desdeY) {
    for (const c of this._near(pos.x, pos.z)) {
      if (!c.solid || Math.max(pos.y, desdeY) >= c.y1 - stepHeight || pos.y + height <= c.y0 + EPS) continue;
      if (this._contains(c, pos.x, pos.z, -EPS)) return true;
    }
    return false;
  }

  // Empuja una cápsula vertical (pos = pies) fuera de los sólidos.
  // desdeY = altura antes de moverse: si venía de encima de una tapa, no es una pared.
  // Muta pos. Devuelve info de choques (golpe = velocidad perdida contra la pared).
  resolve(pos, radius, height, stepHeight = 0.2, vel = null, desdeY = pos.y, info = { wall: false, ceiling: false, nx: 0, nz: 0, golpe: 0 }) {
    for (const c of this._near(pos.x, pos.z, radius + 0.5)) {
      if (!c.solid) continue;
      if (Math.max(pos.y, desdeY) >= c.y1 - stepHeight) continue;   // por encima: es suelo
      if (pos.y + height <= c.y0) continue;            // por debajo, sin tocar

      // ¿Choque con el techo (venimos de abajo)?
      const fromBelow = pos.y < c.y0 && ((pos.y + height - c.y0) < 0.2 || desdeY + height <= c.y0 + EPS);

      if (c.type === 'box') {
        const cx = Math.max(c.x0, Math.min(pos.x, c.x1));
        const cz = Math.max(c.z0, Math.min(pos.z, c.z1));
        let dx = pos.x - cx, dz = pos.z - cz;
        const d = Math.hypot(dx, dz);
        if (d >= radius) continue;
        if (fromBelow && d < EPS) {
          pos.y = c.y0 - height; info.ceiling = true;
          if (vel && vel.y > 0) vel.y = 0;
          continue;
        }
        if (d > EPS) {
          const push = radius - d;
          dx /= d; dz /= d;
          pos.x += dx * push; pos.z += dz * push;
          this._hit(info, dx, dz, vel);
        } else {
          // Centro dentro de la caja: salir por la cara más cercana
          const opts = [
            [pos.x - c.x0, -1, 0], [c.x1 - pos.x, 1, 0],
            [pos.z - c.z0, 0, -1], [c.z1 - pos.z, 0, 1],
          ].sort((a, b) => a[0] - b[0]);
          const [pen, nx, nz] = opts[0];
          pos.x += nx * (pen + radius); pos.z += nz * (pen + radius);
          this._hit(info, nx, nz, vel);
        }
      } else if (c.type === 'cyl') {
        let dx = pos.x - c.x, dz = pos.z - c.z;
        const d = Math.hypot(dx, dz);
        const min = c.r + radius;
        if (d >= min) continue;
        if (fromBelow && d < c.r) {
          pos.y = c.y0 - height; info.ceiling = true;
          if (vel && vel.y > 0) vel.y = 0;
          continue;
        }
        if (d < EPS) { dx = 1; dz = 0; } else { dx /= d; dz /= d; }
        pos.x = c.x + dx * min; pos.z = c.z + dz * min;
        this._hit(info, dx, dz, vel);
      } else if (c.type === 'ring') {
        let dx = pos.x - c.x, dz = pos.z - c.z;
        const d = Math.hypot(dx, dz) || EPS;
        dx /= d; dz /= d;
        const mid = (c.rIn + c.rOut) / 2;
        if (d > mid) {
          if (d >= c.rOut + radius) continue;
          pos.x = c.x + dx * (c.rOut + radius); pos.z = c.z + dz * (c.rOut + radius);
          this._hit(info, dx, dz, vel);
        } else {
          if (d <= c.rIn - radius) continue;
          pos.x = c.x + dx * (c.rIn - radius); pos.z = c.z + dz * (c.rIn - radius);
          this._hit(info, -dx, -dz, vel);
        }
      }
    }
    return info;
  }

  _hit(info, nx, nz, vel) {
    info.wall = true; info.nx = nx; info.nz = nz;
    if (vel) {
      const vn = vel.x * nx + vel.z * nz;
      if (vn < 0) { info.golpe = Math.max(info.golpe, -vn); vel.x -= vn * nx; vel.z -= vn * nz; }
    }
  }

  // Punto más cercano (x,z) dentro de la tapa de un colisionador
  closestOnTop(c, x, z) {
    if (c.type === 'box') return { x: Math.max(c.x0, Math.min(x, c.x1)), z: Math.max(c.z0, Math.min(z, c.z1)) };
    const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1e-6;
    if (c.type === 'cyl') { const r = Math.min(d, c.r * 0.6); return { x: c.x + dx / d * r, z: c.z + dz / d * r }; }
    const r = (c.rIn + c.rOut) / 2;
    return { x: c.x + dx / d * r, z: c.z + dz / d * r };
  }

  // ¿Este punto está dentro de algo sólido?
  pointInside(x, y, z) {
    for (const c of this._near(x, z)) {
      if (!c.solid) continue;
      if (y < c.y0 || y > c.y1) continue;
      if (this._contains(c, x, z)) return c;
    }
    return null;
  }

  // Rayo contra todos los colisionadores (para la cámara y la caca).
  // Devuelve distancia del primer impacto o maxDist.
  raycast(ox, oy, oz, dx, dy, dz, maxDist) {
    let best = maxDist;
    let hitC = null;
    const r = maxDist;
    for (const c of this._near(ox + dx * r * 0.5, oz + dz * r * 0.5, r * 0.5 + 1)) {
      if (!c.solid) continue;
      let t;
      if (c.type === 'box') t = rayBox(ox, oy, oz, dx, dy, dz, c.x0, c.y0, c.z0, c.x1, c.y1, c.z1);
      else if (c.type === 'ring') t = rayRing(ox, oy, oz, dx, dy, dz, c.x, c.z, c.rIn, c.rOut, c.y0, c.y1);
      else t = rayCyl(ox, oy, oz, dx, dy, dz, c.x, c.z, c.r, c.y0, c.y1);
      if (t !== null && t >= 0 && t < best) { best = t; hitC = c; }
    }
    return { dist: best, collider: hitC };
  }
}
