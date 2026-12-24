// Quiosco de prensa de hierro y madera, y los postes con sus cables.
import * as THREE from 'three';
import { mesh, seeded } from '../../core/utils.js';
import { pinta, unir } from './paleta.js';
import { caja, cilindro, barra, torno, tubo, uvMetros } from './geometria.js';
import { PRENSA, enPrensa } from './recursos.js';

/** Pila o ejemplar de papel impreso: tapa con la zona del atlas y cantos de hojas. */
export function impreso(zona, w, alto, h) {
  const c = new THREE.BoxGeometry(w, alto, h).toNonIndexed(), tapa = [], canto = [];
  const saca = (i0, dst) => { for (let i = i0; i < i0 + 6; i++) dst.push(i); };
  for (let f = 0; f < 6; f++) saca(f * 6, f === 2 ? tapa : canto);
  const parte = (l) => { const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) { const a = c.attributes[n], v = []; l.forEach((i) => { for (let k = 0; k < a.itemSize; k++) v.push(a.array[i * a.itemSize + k]); }); g.setAttribute(n, new THREE.Float32BufferAttribute(v, a.itemSize)); } return g; };
  return unir([enPrensa(parte(tapa), zona), enPrensa(parte(canto), PRENSA.canto)]);
}

export function quiosco({ paleta, madera, prensa }) {
  const g = new THREE.Group(), r = seeded(12), l = [], m = [], pr = [], p = (x, c) => l.push(pinta(x, c));
  const W = 2.6, D = 2;
  p(caja(W + 0.08, 0.14, D + 0.08, 0, 0.07, 0, 0.015), 'hierroViejo');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { p(caja(0.13, 2.3, 0.13, sx * (W / 2 - 0.065), 1.25, sz * (D / 2 - 0.065), 0.02), 'verdeOscuro'); p(caja(0.17, 0.09, 0.17, sx * (W / 2 - 0.065), 2.3, sz * (D / 2 - 0.065), 0.015), 'verde'); }
  // paredes: trasera y costados con cuarterones; delante, medio cuerpo y hueco de venta
  p(caja(W - 0.2, 2.2, 0.05, 0, 1.24, -D / 2 + 0.08), 'verde'); p(caja(W - 0.2, 0.92, 0.05, 0, 0.6, D / 2 - 0.08), 'verde'); p(caja(W - 0.2, 0.22, 0.06, 0, 2.29, D / 2 - 0.08), 'verde');
  for (const s of [-1, 1]) p(caja(0.05, 2.2, D - 0.2, s * (W / 2 - 0.08), 1.24, 0), 'verde');
  const cuarteron = (w, h, x, y, z, ry) => { const q = [caja(w, 0.045, 0.03, 0, h / 2, 0), caja(w, 0.045, 0.03, 0, -h / 2, 0), caja(0.045, h, 0.03, -w / 2, 0, 0), caja(0.045, h, 0.03, w / 2, 0, 0), caja(w - 0.16, h - 0.16, 0.022, 0, 0, 0, 0.01)]; p(unir(q).rotateY(ry).translate(x, y, z), 'verdeOscuro'); };
  for (let i = 0; i < 3; i++) { const x = -0.76 + i * 0.76; cuarteron(0.62, 0.66, x, 0.6, D / 2 - 0.05, 0); for (const [y, h] of [[0.6, 0.66], [1.62, 1.1]]) cuarteron(0.62, h, x, y, -D / 2 + 0.05, 0); }
  for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) for (const [y, h] of [[0.6, 0.66], [1.62, 1.1]]) cuarteron(0.66, h, s * (W / 2 - 0.05), y, z, Math.PI / 2);
  // interior con estantes de revistas
  p(new THREE.PlaneGeometry(W - 0.3, 1.2).translate(0, 1.65, 0.05), 'hueco');
  for (let f = 0; f < 3; f++) { const y = 1.12 + f * 0.36, z = 0.35 - f * 0.08; m.push(uvMetros(caja(W - 0.3, 0.02, 0.12, 0, y, z), 1.5)); for (let i = 0; i < 10; i++) pr.push(enPrensa(new THREE.PlaneGeometry(0.21, 0.29), PRENSA.revista(Math.floor(r() * 16))).rotateX(-0.2).rotateZ((r() - 0.5) * 0.04).translate(-1.02 + i * 0.227, y + 0.16, z)); }
  // mostrador, prensa apilada y revistas colgadas en los laterales
  m.push(uvMetros(caja(2.7, 0.05, 0.6, 0, 1.02, 1.25, 0.014), 1.6));
  for (const x of [-1.15, 1.15]) p(tubo([[x, 0.98, 1.48], [x, 0.9, 1.3], [x, 0.7, 1.02], [x, 0.55, 0.98]], 0.016, 14, 6), 'hierro');
  for (let i = 0; i < 9; i++) { const n = 0.012 + (i % 3) * 0.016, z = i % 4 === 1 ? PRENSA.diario : PRENSA.revista((i * 5) % 16); pr.push(impreso(z, 0.25, n, 0.33).rotateY((r() - 0.5) * 0.25).translate(-1.13 + i * 0.283, 1.046 + n / 2, 1.27)); }
  for (const s of [-1, 1]) for (let f = 0; f < 2; f++) for (let i = 0; i < 5; i++) pr.push(enPrensa(new THREE.PlaneGeometry(0.24, 0.33), PRENSA.revista(Math.floor(r() * 16))).rotateY(s * Math.PI / 2).rotateX((r() - 0.5) * 0.05).translate(s * (W / 2 + 0.012), 1.4 + f * 0.38, -0.62 + i * 0.31));
  // toldillo a rayas
  const tol = new THREE.PlaneGeometry(2.6, 0.75, 26, 6), q = tol.attributes.position;
  for (let i = 0; i < q.count; i++) { const t = 0.5 - q.getY(i) / 0.75; q.setXYZ(i, q.getX(i), 2.34 - t * 0.34 - Math.sin(t * Math.PI) * 0.03, 1.0 + t * 0.72); }
  tol.computeVertexNormals();
  const t2 = tol.toNonIndexed(), rayas = [[], []];
  for (let c = 0; c < t2.attributes.position.count; c += 3) { const x = (t2.attributes.position.getX(c) + t2.attributes.position.getX(c + 1) + t2.attributes.position.getX(c + 2)) / 3; rayas[Math.floor((x + 1.3) / 0.2) % 2].push(c, c + 1, c + 2); }
  rayas.forEach((ix, k) => { const a = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) { const s = t2.attributes[n].array, v = []; ix.forEach((i) => v.push(s[i * 3], s[i * 3 + 1], s[i * 3 + 2])); a.setAttribute(n, new THREE.Float32BufferAttribute(v, 3)); }
    const b = a.clone(), P = b.attributes.position.array, N = b.attributes.normal.array; for (let i = 0; i < P.length; i += 9) for (let j = 0; j < 3; j++) [P[i + j], P[i + 3 + j]] = [P[i + 3 + j], P[i + j]]; for (let i = 0; i < N.length; i++) N[i] = -N[i];
    p(a, k ? 'crema' : 'verde'); p(b, k ? 'crema' : 'verde'); });
  for (const s of [-1.28, 1.28]) p(barra([s, 2.02, 1.7], [s, 1.98, 1.0], 0.012, 6), 'hierro');
  p(barra([-1.3, 1.99, 1.72], [1.3, 1.99, 1.72], 0.014, 8), 'hierro');
  // cornisa, rótulo y tejado a cuatro aguas con remate
  p(caja(W + 0.3, 0.1, D + 0.3, 0, 2.42, 0, 0.02), 'verde'); p(caja(W + 0.44, 0.05, D + 0.44, 0, 2.49, 0, 0.015), 'verdeOscuro');
  pr.push(enPrensa(new THREE.PlaneGeometry(1.9, 0.228), PRENSA.rotulo).translate(0, 2.62, D / 2 + 0.13), enPrensa(new THREE.PlaneGeometry(1.9, 0.228), PRENSA.rotulo).rotateY(Math.PI).translate(0, 2.62, -D / 2 - 0.13));
  for (const s of [-1, 1]) p(caja(1.98, 0.27, 0.03, 0, 2.62, s * (D / 2 + 0.11), 0.01), 'verdeOscuro');
  const techo = torno([[2.14, 2.51], [1.75, 2.66], [1.2, 2.86], [0.62, 3.03], [0.3, 3.1], [0.24, 3.16], [0, 3.17]], 4).rotateY(Math.PI / 4).scale(1, 1, 0.82).toNonIndexed(); techo.computeVertexNormals(); p(techo, 'verdeOscuro');
  for (const a of [1, 3, 5, 7]) { const s = Math.sin(a * Math.PI / 4), c = Math.cos(a * Math.PI / 4) * 0.82; p(tubo([[2.14 * s, 2.52, 2.14 * c], [1.2 * s, 2.875, 1.2 * c], [0.3 * s, 3.11, 0.3 * c]], 0.022, 10, 6), 'verde'); }
  p(torno([[0.1, 3.15], [0.06, 3.2], [0.035, 3.24], [0.075, 3.29], [0.075, 3.33], [0.03, 3.38], [0.012, 3.46], [0, 3.5]], 14), 'verde');
  g.add(mesh(unir(l), paleta), mesh(unir(m), madera), mesh(unir(pr), prensa));
  return g;
}

export function poste({ paleta, madera }, x, z, h) {
  const g = new THREE.Group(), w = [], p = [];
  const palo = cilindro(0.125, 0.095, h, 0, h / 2, 0, 14); { const uv = palo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * h / 1.3, uv.getX(i) * 1.0); }
  w.push(palo, uvMetros(caja(1.0, 0.1, 0.09, 0, h - 0.4, 0.09, 0.012), 1.3), uvMetros(caja(0.09, 0.1, 1.0, 0.09, h - 0.42, 0, 0.012), 1.3, 'z'));
  for (const s of [-0.4, 0.4]) p.push(pinta(torno([[0.012, h - 0.35], [0.034, h - 0.345], [0.036, h - 0.33], [0.02, h - 0.32], [0.03, h - 0.31], [0.016, h - 0.29], [0, h - 0.285]], 12).translate(0, 0, s), 'ceramica'));
  for (const y of [h - 0.6, h - 0.25, 1.9]) p.push(pinta(new THREE.TorusGeometry(y > 3 ? 0.1 : 0.12, 0.008, 5, 18).rotateX(Math.PI / 2).translate(0, y, 0), 'galvanizado'));
  p.push(pinta(cilindro(0.11, 0.1, 0.02, 0, h + 0.01, 0, 14), 'galvanizado'));
  g.add(mesh(unir(w), madera), mesh(unir(p), paleta));
  g.position.set(x, 0, z);
  return g;
}
