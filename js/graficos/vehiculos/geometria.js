// Ayudas de geometría: cajas con canto, tubos, ruido 3D y mallas deformadas.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Caja con cantos redondeados, colocada en x, y, z. */
export function caja(w, h, d, x = 0, y = 0, z = 0, canto = 0.012, seg = 1) {
  if (canto <= 0.006) return new THREE.BoxGeometry(w, h, d).translate(x, y, z);      // piezas finas: el canto no se vería
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(canto, w / 2.05, h / 2.05, d / 2.05)).translate(x, y, z);
}

export const cilindro = (r0, r1, h, x = 0, y = 0, z = 0, n = 16, abierto = false) => new THREE.CylinderGeometry(r1, r0, h, n, 1, abierto).translate(x, y, z);

/** Barra redonda entre dos puntos. */
export function barra(a, b, r = 0.02, n = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
  return new THREE.CylinderGeometry(r, r, l, n, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}

export const torno = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
export const tubo = (pts, r, seg = 24, n = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, n);

/** Uv en metros según la cara que mira (para maderas y telas a escala real); largo = eje de la veta. */
export function uvMetros(geo, escala = 1, largo = 'x') {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2), otros = { x: ['y', 'z'], y: ['x', 'z'], z: ['x', 'y'] }[largo], G = { x: 'getX', y: 'getY', z: 'getZ' };
  const desfase = Math.abs(Math.sin(p.getX(0) * 91.7 + p.getY(0) * 37.1 + p.getZ(0) * 53.3)) * 7;
  for (let i = 0; i < p.count; i++) {
    const [a, b] = otros, transversal = Math.abs(n[G[a]](i)) > Math.abs(n[G[b]](i)) ? b : a;
    uv[i * 2] = p[G[largo]](i) / escala + desfase; uv[i * 2 + 1] = p[G[transversal]](i) / escala + desfase * 1.7;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

const H = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Ruido de valor 3D, 0-1. */
export function ruido3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), m = (a, b, t) => a + (b - a) * t;
  return m(m(m(H(i, j, k), H(i + 1, j, k), u), m(H(i, j + 1, k), H(i + 1, j + 1, k), u), v), m(m(H(i, j, k + 1), H(i + 1, j, k + 1), u), m(H(i, j + 1, k + 1), H(i + 1, j + 1, k + 1), u), v), w);
}

/** Mueve cada vértice con fn(v, normal) y recalcula las normales sin costuras. */
export function deforma(geo, fn) {
  const p = geo.attributes.position, n = geo.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); w.fromBufferAttribute(n, i); fn(v, w); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  const suma = new Map(), k = (i) => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`;
  for (let i = 0; i < p.count; i++) { const s = suma.get(k(i)) || suma.set(k(i), new THREE.Vector3()).get(k(i)); s.add(v.fromBufferAttribute(geo.attributes.normal, i)); }
  for (let i = 0; i < p.count; i++) { v.copy(suma.get(k(i))).normalize(); geo.attributes.normal.setXYZ(i, v.x, v.y, v.z); }
  return geo;
}
