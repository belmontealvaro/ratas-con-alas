// Constructor de geometría vegetal: acumula tarjetas de hoja, tubos (troncos, ramas) y piezas sueltas
// con los atributos que entiende material.js.
import * as THREE from 'three';

// Celdas del atlas de hojas (6 columnas × 4 filas). Las hornea el atlas en este orden.
const COLS = 6, FILAS = 4, MARGEN = 0.004;
const NOMBRES = ['n0', 'n1', 'n2', 'n3', 'b0', 'b1', 'a0', 'a1', 'palma', 'g0', 'g1', 'w0', 'f1', 'f2', 'seca', 'fol', 'vinca', 'seto', 'l0', 'l1', 'n4', 'n5', 'a2', 'h0'];
export const CAPA = { corteza: 0, palmera: 1, barro: 2, tierra: 3, piedra: 4 };

/** Rectángulo uv [u0, v0, u1, v1] de una celda; sub = [columna, fila, columnas, filas] dentro de ella. */
export function celda(nombre, sub) {
  const i = NOMBRES.indexOf(nombre), w = 1 / COLS, h = 1 / FILAS;
  let u0 = (i % COLS) * w, v1 = 1 - Math.floor(i / COLS) * h, u1 = u0 + w, v0 = v1 - h;
  if (sub) { const [c, f, nc, nf] = sub, a = w / nc, b = h / nf; u0 += c * a; u1 = u0 + a; v1 -= f * b; v0 = v1 - b; }
  return [u0 + MARGEN * w, v0 + MARGEN * h, u1 - MARGEN * w, v1 - MARGEN * h];
}

export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const A = v3(), B = v3(), C = v3(), P = v3();

export class Malla {
  constructor(rnd) { this.rnd = rnd; this.pos = []; this.nor = []; this.uv = []; this.col = []; this.dat = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  azar(a, b) { return a + this.rnd() * (b - a); }

  vert(p, n, u, v, c, capa, flex, fase, tr) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v);
    if (typeof c === 'number') this.col.push(c, c, c); else this.col.push(c[0], c[1], c[2]);
    this.dat.push(capa, flex, fase, tr);
  }

  /**
   * Tarjeta con la base en p que crece hacia `crece` y da la cara a `cara`.
   * normal: función(punto) → normal suave de la copa. caida: cuánto se dobla. filas: tramos.
   */
  tarjeta(p, crece, cara, { ancho, largo, uv, normal, luz = 1, flex = 0.03, flexBase = 0, tr = 0.5, caida = 0.25, filas = 2, espejo = false }) {
    const y = A.copy(crece).normalize(), x = B.crossVectors(y, cara).normalize(), z = C.crossVectors(x, y);
    const [a, v0, b, v1] = uv, u0 = espejo ? b : a, u1 = espejo ? a : b, fase = this.rnd() * 6.28, i0 = this.n, L = v3();
    for (let f = 0; f <= filas; f++) for (const s of [-0.5, 0.5]) {
      const t = f / filas;
      P.copy(p).addScaledVector(x, s * ancho).addScaledVector(y, largo * t).addScaledVector(z, -largo * caida * t * t);
      this.vert(P, normal ? normal(P, L) : z, s < 0 ? u0 : u1, v0 + (v1 - v0) * t, luz, -1, flexBase + (flex - flexBase) * t, fase, tr);
    }
    for (let f = 0; f < filas; f++) { const k = i0 + f * 2; this.idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }

  /** Tubo por una lista de puntos con radio lineal o función. escala: metros por repetición de la textura. */
  tubo(ps, r0, r1, { lados = 6, tramos = 4, capa = 0, escala = 0.6, luz = 1, flex0 = 0, flex1 = 0, tapa = false } = {}) {
    const cu = ps.length > 2 ? new THREE.CatmullRomCurve3(ps) : new THREE.LineCurve3(ps[0], ps[1]);
    const largo = cu.getLength(), i0 = this.n, radio = typeof r0 === 'function' ? r0 : (t) => r0 + (r1 - r0) * t;
    const vueltas = Math.max(1, Math.round(6.283 * radio(0.3) / escala)), d = v3(), ref = v3(0.13, 0, 1), fase = this.rnd() * 6;
    for (let i = 0; i <= tramos; i++) {
      const t = i / tramos, c = cu.getPoint(t); cu.getTangent(t, d);
      if (Math.abs(d.dot(ref)) > 0.95) ref.set(1, 0.1, 0);
      const x = v3().crossVectors(ref, d).normalize(), z = v3().crossVectors(d, x), r = radio(t);
      for (let k = 0; k <= lados; k++) {
        const a = (k / lados) * Math.PI * 2, n = v3().addScaledVector(x, Math.cos(a)).addScaledVector(z, Math.sin(a));
        this.vert(P.copy(c).addScaledVector(n, r), n, (k / lados) * vueltas, (t * largo) / escala, typeof luz === 'function' ? luz(t) : luz, capa, flex0 + (flex1 - flex0) * t, fase, 0);
      }
    }
    const w = lados + 1;
    for (let i = 0; i < tramos; i++) for (let k = 0; k < lados; k++) { const q = i0 + i * w + k; this.idx.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
    if (tapa) for (let k = 1; k < lados - 1; k++) { const q = i0 + tramos * w; this.idx.push(q, q + k, q + k + 1); }
    return cu;
  }

  /** Añade una geometría de three (con normal y uv). hoja: uv dentro de una celda del atlas. */
  geo(g, { capa = 0, luz = 1, uvRep = [1, 1], hoja = null, tr = 0, flex = 0 } = {}) {
    const i0 = this.n, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, N = v3();
    for (let i = 0; i < p.count; i++) {
      P.fromBufferAttribute(p, i); N.fromBufferAttribute(n, i);
      const a = u.getX(i), b = u.getY(i);
      this.vert(P, N, hoja ? hoja[0] + (hoja[2] - hoja[0]) * (a % 1.0001) : a * uvRep[0], hoja ? hoja[1] + (hoja[3] - hoja[1]) * (b % 1.0001) : b * uvRep[1],
        typeof luz === 'function' ? luz(P) : luz, hoja ? -1 : capa, flex, 0, tr);
    }
    if (g.index) for (const i of g.index.array) this.idx.push(i0 + i); else for (let i = 0; i < p.count; i++) this.idx.push(i0 + i);
    g.dispose();
  }

  fin() {
    const g = new THREE.BufferGeometry();
    for (const [n, a, k] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['color', this.col, 3], ['aDat', this.dat, 4]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    g.setIndex(this.idx); g.computeBoundingSphere();
    return g;
  }
}

/** Direcciones repartidas por igual en la esfera (espiral de Fibonacci). */
export function direccion(i, n, giro = 0) {
  const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + giro;
  return v3(Math.cos(a) * r, y, Math.sin(a) * r);
}

/** Copa llena de ramitas: tarjetas en varias capas de una forma radial. radio(dir) → vector al borde. */
export function follaje(m, { centro, radio, celdas, capas, tam, hueco = 0.4, abajo = 0.75, tono = 1, flex = 0.05, tr = 0.5, filas = 2, caida = 0.25, salida = 0.5 }) {
  const uvs = celdas.map((c) => (Array.isArray(c) ? c : celda(c)));
  for (const [n, desde, hasta, esc = 1] of capas) for (let i = 0; i < n; i++) {
    const d = direccion(i, n, m.rnd() * 0.6), R = radio(d), f = m.azar(desde, hasta), p = v3().copy(centro).addScaledVector(R, f);
    const nor = v3(d.x, d.y, d.z).normalize(), azar = v3(m.azar(-1, 1), m.azar(-0.6, 1), m.azar(-1, 1));
    const crece = nor.clone().multiplyScalar(salida).addScaledVector(azar, 0.75).add(v3(0, 0.3, 0)).normalize();
    const cara = nor.clone().addScaledVector(v3(m.azar(-1, 1), m.azar(-1, 1), m.azar(-1, 1)), 0.55);
    if (Math.abs(cara.clone().normalize().dot(crece)) > 0.93) cara.set(-nor.z, 0.3, nor.x);
    const L = tam * esc * m.azar(0.8, 1.2), luz = tono * (hueco + (1 - hueco) * Math.pow(f, 1.8)) * (abajo + (1 - abajo) * (d.y * 0.5 + 0.5)) * m.azar(0.85, 1.1);
    m.tarjeta(p.addScaledVector(crece, -L * 0.4), crece, cara, {
      ancho: L, largo: L, uv: uvs[Math.floor(m.rnd() * uvs.length)], luz, flex, flexBase: flex * 0.55, tr: tr * f, filas, caida, espejo: m.rnd() < 0.5,
      normal: (q, o) => o.copy(q).sub(centro).normalize().addScaledVector(nor, 0.5).normalize(),
    });
  }
}
