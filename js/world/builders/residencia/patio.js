// El patio andaluz: suelo de barro con olambrillas azules, galería de
// arcos y columnas blancas, terraza con balaustrada, macetas y mesas.
import * as THREE from 'three';
import { mat, mesh, seeded } from '../../../core/utils.js';
import { LAYOUT } from '../../layout.js';
import { cafeTable } from '../cafe.js';
import { suelo, conTextura, caja, maceta } from './piezas.js';

import { Q } from '../../../graficos/registro.js';

const FINO = Q.realista;         // más caras en columnas, arcos y balaustres
const ARCOS = 3;                 // por lado
const LOSA = 3.3;                // cara inferior de la terraza
const BARANDA = 0.95;

export function construirPatio(ctx) {
  const { abierto: A, muro: M } = LAYOUT.edificios.patio, G = LAYOUT.edificios.residencia.galeria;
  const z1 = LAYOUT.edificios.residencia.z1;

  // Suelos
  const galeria = conTextura(256, 256, (g, w, h) => {
    const r = seeded(51);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = `hsl(200,4%,${56 + r() * 8}%)`; g.fillRect(i * w / 4, j * h / 4, w / 4 - 1, h / 4 - 1); }
  }, { roughness: 0.45, userData: { superficie: 'galeria' } });
  suelo(ctx, { x0: -M, x1: M, z0: -M, z1: M }, galeria, 3, 1.6);
  suelo(ctx, { x0: -1.3, x1: 1.3, z0: M, z1 }, galeria, 3, 1.6);
  suelo(ctx, { x0: -A, x1: A, z0: -A, z1: A }, conTextura(512, 512, barro, { userData: { superficie: 'barro' } }), 4, 1.25);

  // Terraza de la primera planta: cuatro tramos con cornisa salmón
  const crema = mat(0xf6e6bd, { emissive: 0x3a3222, superficie: 'estuco' }), salmon = mat(0xd98955, { superficie: 'revoco' }), rojizo = mat(0xc77f63, { superficie: 'barro' });
  const tramos = [
    { x0: -M, x1: M, z0: -M, z1: -A }, { x0: -M, x1: M, z0: A, z1: M },
    { x0: -M, x1: -A, z0: -A, z1: A }, { x0: A, x1: M, z0: -A, z1: A },
  ];
  for (const r of tramos) {
    caja(ctx, r, LOSA, G - 0.03, crema, null);
    caja(ctx, r, G - 0.03, G, rojizo, null);
    ctx.physics.addBox(r.x0, LOSA, r.z0, r.x1, G, r.z1, 'balcony');
  }
  for (const s of [-1, 1]) {
    caja(ctx, { x0: -A, x1: A, z0: s * A - 0.06, z1: s * A + 0.06 }, LOSA - 0.1, LOSA + 0.06, salmon, null);
    caja(ctx, { x0: s * A - 0.06, x1: s * A + 0.06, z0: -A, z1: A }, LOSA - 0.1, LOSA + 0.06, salmon, null);
  }

  // Arcos, columnas y balaustrada de los cuatro lados
  const tramo = (2 * A) / ARCOS;
  for (let lado = 0; lado < 4; lado++) {
    const g = new THREE.Group();
    g.rotation.y = lado * Math.PI / 2;
    ctx.add(g);
    arcos(g, A, tramo, crema, salmon);
    balaustres(g, A, G);
    // posición en el mundo de un punto (t, -A) del lado sin girar
    const mundo = (t) => new THREE.Vector3(t, 0, -A).applyAxisAngle(new THREE.Vector3(0, 1, 0), lado * Math.PI / 2);
    for (let i = 0; i < ARCOS; i++) { const p = mundo(-A + i * tramo); columna(ctx, p.x, p.z); }
    const giraZ = lado % 2 === 1;
    for (let i = 0; i < ARCOS; i++) enjutas(ctx, mundo(-A + tramo * (i + 0.5)), giraZ, tramo);
    const a = mundo(-A), b = mundo(A), e = 0.12;
    ctx.physics.addBox(Math.min(a.x, b.x) - e, G, Math.min(a.z, b.z) - e, Math.max(a.x, b.x) + e, G + BARANDA, Math.max(a.z, b.z) + e, 'railing');
  }

  plantas(ctx, A);
  ctx.anchors.cafeTables ||= [];
  LAYOUT.mesasPatio.forEach((t, i) => cafeTable(ctx, t, i, { sombrilla: null }));

  // Apliques de luz en las paredes (se encienden de noche con las farolas)
  ctx.anchors.lampGlass ||= new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffc860, emissiveIntensity: 0, roughness: 0.3 });
  ctx.anchors.apliques = [];   // puntos de luz para el alumbrado realista
  for (const s of [-1, 1]) for (const t of [-3.3, 0, 3.3]) {
    ctx.anchors.apliques.push({ x: s * (M - 0.6), y: 2.45, z: t, k: 0.22 }, { x: s * (M - 0.6), y: G + 2.55, z: t, k: 0.22 });
    if (!(s === 1 && t === 0)) ctx.add(mesh(new THREE.SphereGeometry(0.12, 10, 8), ctx.anchors.lampGlass, { x: t, y: 2.4, z: s * (M - 0.12), cast: false }));
    ctx.add(mesh(new THREE.SphereGeometry(0.12, 10, 8), ctx.anchors.lampGlass, { x: s * (M - 0.12), y: 2.4, z: t, cast: false }));
    ctx.add(mesh(new THREE.SphereGeometry(0.12, 10, 8), ctx.anchors.lampGlass, { x: s * (M - 0.12), y: G + 2.5, z: t, cast: false }));
  }
}

// Ladrillo de barro con un azulejito azul y blanco cada dos piezas
function barro(g, w, h) {
  const r = seeded(52), n = 8, t = w / n;
  g.fillStyle = '#8a5a45'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    g.fillStyle = `hsl(${13 + r() * 6},${38 + r() * 8}%,${43 + r() * 8}%)`;
    g.fillRect(i * t + 1.5, j * t + 1.5, t - 3, t - 3);
  }
  for (let i = 0; i < n; i += 2) for (let j = 0; j < n; j += 2) {
    const x = (i + ((j / 2) % 2 ? 1 : 0)) * t, y = j * t, s = t * 0.44;
    g.fillStyle = '#dfe9ec'; g.fillRect(x + (t - s) / 2, y + (t - s) / 2, s, s);
    g.fillStyle = '#3f7fae'; g.beginPath(); g.arc(x + t / 2, y + t / 2, s * 0.3, 0, 7); g.fill();
  }
}

function arcos(g, A, tramo, crema, salmon) {
  const base = 2.35, alto = LOSA - base, r = tramo / 2 - 0.24;
  const forma = (ancho, hueco) => {
    const s = new THREE.Shape();
    s.moveTo(-ancho, 0); s.lineTo(-hueco, 0);
    s.absellipse(0, 0, hueco, 0.72, Math.PI, 0, true);      // arco rebajado
    s.lineTo(ancho, 0); s.lineTo(ancho, alto); s.lineTo(-ancho, alto); s.lineTo(-ancho, 0);
    return s;
  };
  const muro = new THREE.ExtrudeGeometry(forma(tramo / 2, r), { depth: 0.3, bevelEnabled: false, curveSegments: FINO ? 36 : 14 });
  const cinta = new THREE.Shape();
  const s = 0.012;                     // el ribete asoma un poco del intradós: sin parpadeos
  cinta.absellipse(0, 0, r + 0.13, 0.84, Math.PI, 0, true); cinta.absellipse(0, 0, r - s, 0.72 - s, 0, Math.PI, false);
  const ribete = new THREE.ExtrudeGeometry(cinta, { depth: 0.36, bevelEnabled: false, curveSegments: FINO ? 36 : 14 });
  for (let i = 0; i < ARCOS; i++) {
    const x = -A + tramo * (i + 0.5);
    g.add(mesh(muro, crema, { x, y: base, z: -A - 0.15 }));
    g.add(mesh(ribete, salmon, { x, y: base, z: -A - 0.18 }));
  }
}

// Choque de lo macizo que queda entre el arco y la terraza (por el hueco se vuela)
function enjutas(ctx, c, giraZ, tramo) {
  const r = tramo / 2 - 0.24, n = 5;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const t0 = r * i / n, t1 = i === n - 1 ? tramo / 2 : r * (i + 1) / n, y = 2.35 + 0.72 * Math.sqrt(1 - ((i + 0.5) / n) ** 2);
    const u0 = Math.min(s * t0, s * t1), u1 = Math.max(s * t0, s * t1), g = 0.15;
    if (giraZ) ctx.physics.addBox(c.x - g, y, c.z + u0, c.x + g, LOSA, c.z + u1, 'arco', { perch: false });
    else ctx.physics.addBox(c.x + u0, y, c.z - g, c.x + u1, LOSA, c.z + g, 'arco', { perch: false });
  }
}

const blanco = mat(0xf1efe9, { roughness: 0.7, superficie: 'estuco' });
const perfil = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

function columna(ctx, x, z) {
  ctx.add(mesh(perfil([[0.25, 0], [0.25, 0.12], [0.2, 0.2], [0.17, 0.28], [0.18, 1.1], [0.145, 2.05], [0.19, 2.12], [0.15, 2.18], [0.25, 2.28]], FINO ? 32 : 14), blanco, { x, z }));
  ctx.add(mesh(new THREE.BoxGeometry(0.52, 0.1, 0.52), blanco, { x, y: 2.32, z }));
  ctx.physics.addCyl(x, z, 0.2, 0, LOSA, 'column');
}

const balaustre = FINO
  ? perfil([[0.062, 0], [0.062, 0.045], [0.05, 0.06], [0.038, 0.09], [0.05, 0.13], [0.072, 0.19], [0.08, 0.25], [0.072, 0.32], [0.05, 0.41], [0.036, 0.5], [0.036, 0.52], [0.052, 0.535], [0.052, 0.555], [0.04, 0.57], [0.062, 0.6], [0.062, 0.65]], 14)
  : perfil([[0.055, 0], [0.055, 0.06], [0.035, 0.12], [0.08, 0.28], [0.035, 0.5], [0.055, 0.56], [0.055, 0.64]], 7);

function balaustres(g, A, G) {
  const z = -A;
  g.add(mesh(new THREE.BoxGeometry(2 * A, 0.12, 0.24), blanco, { y: G + 0.06, z }));
  g.add(mesh(new THREE.BoxGeometry(2 * A, 0.13, 0.26), blanco, { y: G + BARANDA - 0.065, z }));
  const n = Math.round(2 * A / 0.27);
  for (let i = 0; i < n; i++) {
    const x = -A + (i + 0.5) * 2 * A / n;
    if (i % 9 === 0) g.add(mesh(new THREE.BoxGeometry(0.24, BARANDA, 0.25), blanco, { x, y: G + BARANDA / 2, z }));
    else g.add(mesh(balaustre, blanco, { x, y: G + 0.12, z }));
  }
}

function plantas(ctx, A) {
  const e = A - 0.56, k = A - 0.5;      // separadas del fuste de las columnas
  for (const [x, z] of [[-k, -k], [k, -k], [k, k], [-k, k]]) maceta(ctx, x, z, 'arbusto', 1.25);
  for (const [x, z] of [[-e, 1.67], [e, -1.67], [1.67, -e], [-1.67, -e], [-2.9, e], [2.9, e]]) maceta(ctx, x, z, 'bola', 1);
  for (const [x, z] of [[-7.5, -7.5], [7.5, -7.5], [-7.5, 7.5], [7.5, 7.5]]) maceta(ctx, x, z, 'palma', 1.2);
}
