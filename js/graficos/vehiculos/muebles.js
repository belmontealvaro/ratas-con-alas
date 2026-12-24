// Mobiliario urbano en instancias: bancos, farolas, papeleras, mesas, sillas,
// sombrillas y servicio de café. Solo lo visual: las colisiones siguen en los builders.
import * as THREE from 'three';
import { seeded } from '../../core/utils.js';
import { pinta, unir } from './paleta.js';
import { matriz } from './instancias.js';
import { caja, cilindro, torno, deforma, ruido3 } from './geometria.js';
import { fotografico, materialTela } from './recursos.js';

const ANCHO_LONA = 1.35;

export async function prepararMuebles(Q, paleta, M) {
  const k = Q.modelos > 1 ? 1 : 0.65;                         // «Alto» cambia antes a la versión ligera
  const [banco, farola, plastico, sillaM, mesaM, taza] = await Promise.all(['banco', 'farola', 'silla_plastico', 'silla_madera', 'mesa_madera', 'taza'].map((n) => fotografico(n)));
  // barniz de exterior y fundición, menos apagados que en la foto
  farola.color.set(0xa8b0ae);
  const cristal = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffc870, emissiveIntensity: 0, roughness: 0.12, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  cristal.userData.realista = true;
  const tela = materialTela();
  const dos = (nombre, mat, d1, radio, max = 160) => [nombre, { radio, niveles: [{ hasta: d1 * k, partes: [{ geo: M[nombre], mat }] }, { hasta: max, partes: [{ geo: M[nombre + '1'], mat }] }] }];
  const tipos = [
    dos('banco', banco, 10, 1.2), dos('silla_plastico', plastico, 9, 0.7, 90), dos('silla_madera', sillaM, 9, 0.7, 90), dos('mesa_madera', mesaM, 9, 0.8, 90),
    ['farola', { radio: 5.2, niveles: [{ hasta: 11 * k, partes: [{ geo: M.farola, mat: farola }, { geo: M.farola_cristal, mat: cristal, sombra: false }] }, { hasta: 220, partes: [{ geo: M.farola1, mat: farola }, { geo: M.farola_cristal1, mat: cristal, sombra: false }] }] }],
    ['taza', { radio: 0.1, niveles: [{ hasta: 14, partes: [{ geo: M.taza, mat: taza }] }] }],
    ['papelera', { radio: 0.6, niveles: [{ hasta: 9 * k, partes: [{ geo: papelera(), mat: paleta }] }, { hasta: 120, partes: [{ geo: papelera(true), mat: paleta }] }] }],
    ['mesa_blanca', { radio: 0.8, niveles: [{ hasta: 10, partes: [{ geo: mesaBlanca(40), mat: paleta }] }, { hasta: 90, partes: [{ geo: mesaBlanca(12), mat: paleta }] }] }],
    ['servilletero', { radio: 0.1, niveles: [{ hasta: 16, partes: [{ geo: servilletero(), mat: paleta }] }] }],
    ['sombrilla', { radio: 2.8, color: true, niveles: [{ hasta: 150, partes: [{ geo: lona(), mat: tela }] }] }],
    ['varillas', { radio: 2.8, niveles: [{ hasta: 60, partes: [{ geo: varillas(), mat: paleta }] }] }],
  ];
  return { tipos, cristal, tela };
}

/** Papelera de lamas de fundición con su bolsa y algo de basura. */
function papelera(lejos = false) {
  const l = [], n = lejos ? 10 : 26, R = 0.27;
  const p = (g, c) => l.push(pinta(g, c));
  p(torno([[0, 0.02], [0.2, 0.02], [0.21, 0.05], [0.2, 0.08], [0, 0.08]], n), 'verdeOscuro');
  if (lejos) p(torno([[0.235, 0.08], [0.25, 0.4], [R, 0.88]], n), 'verdeOscuro');
  else for (let i = 0; i < n; i++) p(caja(0.042, 0.8, 0.012, 0, 0, 0, 0.005).rotateX(0.045).translate(0, 0.48, 0.25).rotateY((i / n) * Math.PI * 2), 'verdeOscuro');
  for (const [y, r] of [[0.13, 0.238], [0.6, 0.262], [0.885, 0.283]]) p(new THREE.TorusGeometry(r, y > 0.8 ? 0.02 : 0.012, lejos ? 4 : 8, lejos ? 12 : 36).rotateX(Math.PI / 2).translate(0, y, 0), 'verdeOscuro');
  if (lejos) { p(new THREE.CircleGeometry(0.25, 10).rotateX(-Math.PI / 2).translate(0, 0.82, 0), 'bolsa'); return unir(l); }
  // bolsa que asoma por el borde
  const bolsa = deforma(new THREE.LatheGeometry([[0.2, 0.12], [0.225, 0.5], [0.25, 0.86], [0.272, 0.905], [0.295, 0.895], [0.3, 0.84], [0.296, 0.78]].map(([r, y]) => new THREE.Vector2(r, y)), 48), (v) => { const a = Math.atan2(v.z, v.x), h = v.y > 0.7 ? 1 : 0.4, q = 1 + h * 0.035 * (ruido3(Math.cos(a) * 5 + 9, Math.sin(a) * 5 + 9, v.y * 6) - 0.5) + h * 0.012 * Math.sin(a * 23); v.x *= q; v.z *= q; if (v.y < 0.8) v.y += 0.05 * ruido3(a * 3 + 9, 2, 5); });
  const dentro = bolsa.clone(), ix = dentro.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  dentro.computeVertexNormals(); p(bolsa, 'bolsa'); p(dentro, 'bolsa');
  p(new THREE.CircleGeometry(0.24, 24).rotateX(-Math.PI / 2).translate(0, 0.66, 0), 'bolsa');
  const r = seeded(8), puesto = (g, c, x, y, z) => p(g.rotateX(r() * 3).rotateY(r() * 6).translate(x, y, z), c);
  puesto(cilindro(0.033, 0.033, 0.115, 0, 0, 0, 16), 'lata', 0.1, 0.72, 0.05);
  puesto(torno([[0.025, -0.05], [0.036, 0.05], [0.038, 0.052], [0.036, 0.05]], 16), 'papel', -0.09, 0.73, 0.08);
  for (let i = 0; i < 5; i++) puesto(arruga(0.045 + r() * 0.03, i), i % 2 ? 'papel' : 'carton', (r() - 0.5) * 0.26, 0.69 + r() * 0.04, (r() - 0.5) * 0.26);
  return unir(l);
}

/** Bola de papel arrugado. */
export function arruga(radio, semilla = 0, detalle = 4) {
  return deforma(new THREE.IcosahedronGeometry(radio, detalle), (v) => {
    const d = v.clone().normalize(), f = (e, s) => 1 - Math.abs(2 * ruido3(d.x * e + s, d.y * e + s * 2 + 9, d.z * e + s * 3 + 5) - 1);
    v.multiplyScalar(0.62 + 0.34 * f(1.3, semilla + 11) + 0.24 * f(2.6, semilla + 31) - 0.05 * f(5, semilla + 50));
    v.y *= 0.8;
  });
}

/** Mesa redonda de plástico blanco, la de toda la vida. */
function mesaBlanca(n) {
  const l = [torno([[0.03, 0.735], [0.41, 0.735], [0.425, 0.7], [0.44, 0.7], [0.452, 0.72], [0.45, 0.757], [0.44, 0.767], [0.425, 0.77], [0.42, 0.764], [0.03, 0.764], [0.022, 0.76], [0.022, 0.735]], n)];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, g = caja(0.075, 0.74, 0.035, 0, 0, 0, 0.014).applyMatrix4(new THREE.Matrix4().makeRotationX(-0.16)).translate(0, 0.37, 0.33).rotateY(a);
    l.push(g);
  }
  l.push(new THREE.TorusGeometry(0.3, 0.012, 4, n).rotateX(Math.PI / 2).translate(0, 0.3, 0));
  return pinta(unir(l), 'blanco');
}

function servilletero() {
  const l = [pinta(caja(0.1, 0.085, 0.055, 0, 0.0445, 0, 0.007, 2), 'aluminio'), pinta(caja(0.078, 0.06, 0.003, 0, 0.046, 0.0275, 0.001), 'hueco'), pinta(caja(0.07, 0.05, 0.004, 0, 0.046, 0.028, 0.001), 'papel'), pinta(caja(0.07, 0.03, 0.002, 0, 0, 0, 0.001).rotateX(-0.6).translate(0, 0.053, 0.037), 'papel')];
  return unir(l);
}

/** Lona de sombrilla: ocho paños que ceden entre varillas y un faldón. */
function lona() {
  const G = 8, S = 64, F = 10, pos = [], uv = [], ind = [];
  for (let j = 0; j <= F + 2; j++) for (let i = 0; i <= S; i++) {
    const a = (i / S) * Math.PI * 2, u = (i / S * G) % 1, seno = Math.sin(u * Math.PI), t = Math.min(1, 0.03 + j / F);
    let r = ANCHO_LONA * t, y = 2.74 - 0.44 * t ** 1.12 - 0.05 * seno * t * t;
    r *= 1 - (1 - Math.cos(Math.PI / G)) * seno * 0.9;                       // borde recto entre varillas
    if (j > F) { const f = (j - F) / 2; y -= 0.13 * f * (0.75 + 0.25 * Math.abs(Math.sin(u * Math.PI * 3))); r += 0.012 * f * Math.sin(u * Math.PI * 6); }
    pos.push(Math.cos(a) * r, y, Math.sin(a) * r); uv.push(i / S * 6, (j / F) * 1.1);
  }
  for (let j = 0; j < F + 2; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; ind.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind); g.computeVertexNormals();
  return g;
}

function varillas() {
  const l = [cilindro(0.02, 0.02, 2.0, 0, 1.74, 0, 12), cilindro(0.035, 0.035, 0.09, 0, 2.2, 0, 12), new THREE.SphereGeometry(0.032, 10, 8).translate(0, 2.76, 0)];
  const barra = (r0, y0, r1, y1, a, e) => { const L = Math.hypot(r1 - r0, y1 - y0); return cilindro(e, e, L, 0, 0, 0, 5).rotateZ(-Math.atan2(r1 - r0, y1 - y0)).translate((r0 + r1) / 2, (y0 + y1) / 2, 0).rotateY(-a); };
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; l.push(barra(0.02, 2.71, 1.33, 2.285, a, 0.006), barra(0.03, 2.2, 0.66, 2.505, a, 0.005)); }
  return pinta(unir(l), 'aluminio');
}

const COLOR = (c) => new THREE.Color(c);
/** Colocación. Cada función pone las copias; las colisiones las añade el builder. */
export const FabricaMuebles = (gestor, { cristal }) => ({
  banco(x, z, ry) { gestor.huella(x, z, 2.3, 0.95, ry); gestor.poner('banco', matriz(x, 0, z, ry)); },
  papelera(x, z) { gestor.huella(x, z, 0.75, 0.75); gestor.poner('papelera', matriz(x, 0, z, x * 3)); },
  cristalFarola: cristal,
  farola: (x, z) => gestor.huella(x, z, 0.6, 0.6) && gestor.poner('farola', matriz(x, 0, z, (Math.round(x + z) % 2) * Math.PI / 2)),
  silla: (x, z, ry, blanca) => gestor.huella(x, z, 0.75, 0.75, ry) && gestor.poner(blanca ? 'silla_plastico' : 'silla_madera', matriz(x, 0, z, ry + Math.sin(x * 7 + z * 3) * 0.12)),
  mesa(x, z, giro, blanca) {
    gestor.huella(x, z, 1.1, 1.1, -giro);
    gestor.poner(blanca ? 'mesa_blanca' : 'mesa_madera', matriz(x, 0, z, -giro));
    const pon = (n, a, r, ry) => gestor.poner(n, matriz(x + Math.cos(a) * r, blanca ? 0.765 : 0.763, z + Math.sin(a) * r, ry));
    pon('taza', giro + Math.PI + 0.25, 0.24, giro); pon('servilletero', giro + 1.75, 0.2, giro + 0.4);
  },
  sombrilla(x, z, color) { const m = matriz(x, 0, z, x + z); gestor.poner('sombrilla', m, COLOR(color)); gestor.poner('varillas', m); },
});
