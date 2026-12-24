// Obra: va acumulando muros, detalles e instancias por zonas del mapa y al final
// los convierte en unas pocas mallas (una por zona y material).
import * as THREE from 'three';
import { seeded } from '../../core/utils.js';
import { Malla } from './geometria.js';
import { TIPOS, FONDO, Z_CRISTAL, Z_PERSIANA, CAJON, puerta } from './ventanas.js';

const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const PROYECTAN = new Set(['balcon', 'aire']);      // instancias que dan sombra
const ENCENDIDAS = 0.5;

export class Obra {
  constructor(piezas, mats) {
    this.piezas = piezas; this.mats = mats; this.zonas = {}; this.rotulos = [];
    this.rnd = seeded(977);
    this.zona('general');
  }

  zona(nombre) { this.z = this.zonas[nombre] ||= { muros: {}, detalle: new Malla(), inst: {} }; }
  muro(base = 'estuco') { return this.z.muros[base] ||= new Malla(); }
  get fino() { return this.muro('fino'); }      // relieves de pocos centímetros: sin sombra arrojada (parpadearía)
  get detalle() { return this.z.detalle; }

  instancia(nombre, matriz, datos = {}) { (this.z.inst[nombre] ||= []).push({ matriz, ...datos }); }

  /** Paño rectangular de muro; hueco: { cx, cy, w, h } o null. */
  celda(M, x0, y0, x1, y1, color, hueco = null, base = 'estuco') {
    const m = this.muro(base), n = [0, 0, 1];
    if (!hueco) return m.quad(M, [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], n, color);
    const { cx, cy, w, h } = hueco, hw = w / 2, a = cx - hw, b = cx + hw, c = cy - h / 2, d = cy + h / 2;
    const X = [x0, a, b, x1], Y = [y0, c, d, y1], dato = (x, y) => [x - cx, y - c - 0.001, hw, 0];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      if ((i === 1 && j === 1) || X[i + 1] - X[i] < 1e-3 || Y[j + 1] - Y[j] < 1e-3) continue;
      const P = [[X[i], Y[j]], [X[i + 1], Y[j]], [X[i + 1], Y[j + 1]], [X[i], Y[j + 1]]];
      m.quad(M, P.map(([x, y]) => [x, y, 0]), n, color, P.map(([x, y]) => dato(x, y)));
    }
    const f = -FONDO, D = [[0, 0, 0, 1], [0, 0, 0, 1], [1, 0, 0, 1], [1, 0, 0, 1]];      // jambas, dintel y base
    m.quad(M, [[a, d, 0], [a, c, 0], [a, c, f], [a, d, f]], [1, 0, 0], color, D);
    m.quad(M, [[b, c, 0], [b, d, 0], [b, d, f], [b, c, f]], [-1, 0, 0], color, D);
    m.quad(M, [[b, d, 0], [a, d, 0], [a, d, f], [b, d, f]], [0, -1, 0], color, D);
    m.quad(M, [[a, c, 0], [b, c, 0], [b, c, f], [a, c, f]], [0, 1, 0], color, D);
    m.quad(M, [[a, c, f], [b, c, f], [b, d, f], [a, d, f]], n, '#0c0b0a');      // fondo: que no se cuele la luz
  }

  /** Cristal con habitación. clase: 0 vivienda, 1 tienda, 2 oficina. suelo: altura del centro sobre el piso. */
  cristal(M, x, y, w, h, { clase = 0, suelo = 1.8, z = Z_CRISTAL, ancho = Math.max(1.5, w / 2 + 0.4), techo = h / 2 + 0.35, encendidas = ENCENDIDAS, semilla = this.rnd(), cortina = this.rnd() } = {}) {
    this.instancia('cristal', M.clone().multiply(T(x, y, z)).multiply(new THREE.Matrix4().makeScale(w, h, 1)), {
      vano: [semilla, clase, cortina, this.rnd() < encendidas ? 1 : 0],
      sala: [ancho, -suelo, techo, clase === 1 ? 5 : 3.2 + this.rnd() * 1.4],
    });
  }

  /** Hoja de lamas de w × h centrada en x,y,z. */
  lamas(M, x, y, z, w, h, color, { paso = 0.048, margen = 0, brillo = 1, grueso = 0.014, giro = 0 } = {}) {
    const m = M.clone().multiply(T(x, y, z));
    if (giro) m.multiply(new THREE.Matrix4().makeRotationY(giro));
    this.instancia('persiana', m.multiply(new THREE.Matrix4().makeScale(w, h, grueso)), { color, hoja: [paso, margen, brillo] });
  }

  /** Ventana completa en un hueco. persiana: 0..1 bajada, color. */
  ventana(M, tipo, x, y, { persiana = 0, color = '#ebe8df', reja = false, ...sala } = {}) {
    const t = TIPOS[tipo], L = t.h - (t.cajon ? CAJON : 0);
    const C = M.clone().multiply(T(x, y, 0));
    this.instancia(tipo, C);
    if (persiana < 0.98) this.cristal(M, x, y, t.w - 0.06, t.h - 0.06, sala);
    if (t.cajon && persiana > 0) this.lamas(C, 0, t.h / 2 - CAJON - (L * persiana) / 2, Z_PERSIANA + 0.012, t.w - 0.085, L * persiana, color);
    if (reja) this.instancia('reja-calle', C);
  }

  /** Muro cortina: nx × ny vidrios con perfiles. */
  acristalar(M, x0, y0, w, h, nx, ny, color, { z = -0.1, perfil = 0.05, tiradores = false, ...sala } = {}) {
    const d = this.detalle, a = w / nx, b = h / ny, semilla = this.rnd();
    for (let i = 0; i <= nx; i++) d.caja(M, perfil, h, 0.08, x0 + i * a, y0 + h / 2, z, color, 'eof');
    for (let j = 0; j <= ny; j++) d.caja(M, w, perfil, 0.07, x0 + w / 2, y0 + j * b, z, color, 'abf');
    if (tiradores) for (const s of [-1, 1]) d.caja(M, 0.03, 0.6, 0.03, x0 + w / 2 + s * 0.1, y0 + 1.1, z + 0.08, '#c3c7ca', 'eoabf');
    if (sala.clase === 1) return this.cristal(M, x0 + w / 2, y0 + h / 2, w, h, { z, semilla, ...sala });
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) this.cristal(M, x0 + (i + 0.5) * a, y0 + (j + 0.5) * b, a, b, { z, ...sala });
  }

  puerta(M, x, y, w, h, color, opts) { puerta(this.detalle, M.clone().multiply(T(x, y, 0)), w, h, color, opts); }

  bajante(M, x, y0, y1, color = '#8f8a80') {
    const d = this.detalle, cil = (r, h, y, c) => d.geo(M.clone().multiply(T(x, y, 0.075)), new THREE.CylinderGeometry(r, r, h, 8, 1, true), c);
    cil(0.045, y1 - y0, (y0 + y1) / 2, color);
    if (y0 < 0.3) cil(0.055, 1.6, y0 + 0.8, '#4a4744');
    for (let y = y0 + 1.6; y < y1; y += 1.65) { cil(0.056, 0.035, y, '#6d6a64'); d.caja(M, 0.13, 0.03, 0.03, x, y, 0.016, '#6d6a64', 'eoabf'); }
    d.caja(M, 0.2, 0.16, 0.14, x, y1 - 0.08, 0.072, color, 'eoabf');
  }

  /** Cable grapado a la fachada, con un poco de catenaria entre grapas. */
  cable(M, x0, x1, y, { cada = 1.7, r = 0.007, color = '#2c2b2a' } = {}) {
    const n = Math.max(1, Math.round((x1 - x0) / cada)), pts = [];
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      pts.push([x, y, 0.02]);
      if (i < n) pts.push([x + (x1 - x0) / n / 2, y - 0.012 - this.rnd() * 0.025, 0.026]);
    }
    this.detalle.tubo(M, pts, r, color, 4);
  }

  aire(M, x, y) { this.instancia('aire', M.clone().multiply(T(x, y, 0))); }
  balcon(M, x, y) { this.instancia('balcon', M.clone().multiply(T(x, y, 0))); }

  /** Convierte todo en mallas dentro de root. */
  terminar(root) {
    const pon = (m, sombra) => { m.castShadow = sombra; m.receiveShadow = true; m.userData.dynamic = true; root.add(m); };
    for (const z of Object.values(this.zonas)) {
      for (const [base, m] of Object.entries(z.muros)) pon(new THREE.Mesh(m.aGeometria(true), this.mats.muro(base === 'fino' ? 'estuco' : base)), base !== 'fino');
      if (!z.detalle.vacia) pon(new THREE.Mesh(z.detalle.aGeometria(), this.mats.detalle), true);
      for (const [nombre, lista] of Object.entries(z.inst)) pon(this._instanciar(nombre, lista), PROYECTAN.has(nombre));
    }
    this.zonas = {}; this.zona('general');
  }

  _instanciar(nombre, lista) {
    const geo = this.piezas[nombre].clone(), n = lista.length;
    const at = (k, tam) => geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(lista.flatMap((i) => i[tam])), lista[0][tam].length));
    if (nombre === 'cristal') { at('aVano', 'vano'); at('aSala', 'sala'); }
    if (nombre === 'persiana') at('aHoja', 'hoja');
    const mat = this.mats[nombre] || (['balcon', 'reja-calle'].includes(nombre) ? this.mats.forja : this.mats.carpinteria);
    const m = new THREE.InstancedMesh(geo, mat, n), c = new THREE.Color();
    lista.forEach((i, k) => { m.setMatrixAt(k, i.matriz); if (i.color) m.setColorAt(k, c.set(i.color)); });
    m.computeBoundingSphere();
    return m;
  }
}
