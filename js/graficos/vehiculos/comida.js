// Lo que se picotea y lo que se lleva en el pico, muy de cerca: miga de pan con
// poros y corteza, churro con azúcar, patata frita, pipas, papel, moneda, ramitas…
import * as THREE from 'three';
import { seeded } from '../../core/utils.js';
import { pinta, unir, texturaCanvas, ruidoCanvas } from './paleta.js';
import { cilindro, torno, deforma, ruido3, tubo, caja } from './geometria.js';
import { fotografico, lienzo, PRENSA } from './recursos.js';
import { arruga } from './muebles.js';
import { impreso } from './quiosco.js';

const PISO = -0.01;             // los objetos descansan 1 cm por debajo de su posición (ver Items)
const VER = 45;                 // m a partir de los que no se dibuja
// Atlas 4×2 de comida: nombre → [columna, fila]
const ZONA = { miga: [0, 0], corteza: [1, 0], patata: [2, 0], churro: [3, 0], pipa: [0, 1], arrugado: [1, 1], colilla: [2, 1], azucar: [3, 1] };

/** Uv planas (según la cara que mira) dentro de una zona del atlas. tam: metros que abarca la zona. */
function zona(geo, nombre, tam) {
  const [c, f] = ZONA[nombre], p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2), pp = (t) => { const k = Math.abs(((t % 2) + 2) % 2 - 1); return 0.03 + k * 0.94; };
  for (let i = 0; i < p.count; i += 3) {
    const a = Math.abs(n.getX(i)) + Math.abs(n.getX(i + 1)) + Math.abs(n.getX(i + 2)), b = Math.abs(n.getY(i)) + Math.abs(n.getY(i + 1)) + Math.abs(n.getY(i + 2)), d = Math.abs(n.getZ(i)) + Math.abs(n.getZ(i + 1)) + Math.abs(n.getZ(i + 2));
    for (let k = i; k < i + 3; k++) { const [u, v] = b > a && b > d ? [p.getX(k), p.getZ(k)] : a > d ? [p.getZ(k), p.getY(k)] : [p.getX(k), p.getY(k)]; uv[k * 2] = (c + pp(u / tam + 0.37)) / 4; uv[k * 2 + 1] = 1 - (f + pp(v / tam + 0.61)) / 2; }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
/** Uv 0-1 de la propia geometría llevadas a la zona. */
function enZona(geo, nombre, ru = 1, rv = 1) {
  const [c, f] = ZONA[nombre], uv = geo.attributes.uv, pp = (t) => 0.02 + 0.96 * (1 - Math.abs(1 - (((t % 2) + 2) % 2)));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (c + pp(uv.getX(i) * ru)) / 4, 1 - (f + pp((1 - uv.getY(i)) * rv)) / 2);
  return geo;
}

function materialComida(Q) {
  const C = Q.modelos > 1 ? 512 : 384, W = C * 4, H = C * 2, r = seeded(77);
  const nube = ruidoCanvas(256, [[5, 0.4], [16, 0.3], [64, 0.3]], 41), fino = ruidoCanvas(256, [[48, 0.5], [128, 0.5]], 42);
  const color = lienzo(W, H, () => {}), relieve = lienzo(W, H, () => {}), orm = lienzo(W, H, () => {}), [g, b, o] = [color, relieve, orm].map((c) => c.getContext('2d'));
  const celda = (n, base, rug, fn) => {
    const [c, f] = ZONA[n];
    for (const [k, est] of [[g, base], [b, '#808080'], [o, `rgb(255,${rug * 255 | 0},0)`]]) { k.save(); k.beginPath(); k.rect(c * C, f * C, C, C); k.clip(); k.translate(c * C, f * C); k.scale(C / 512, C / 512); k.fillStyle = est; k.fillRect(0, 0, 512, 512); }
    fn(); for (const k of [g, b, o]) k.restore();
  };
  const mezcla = (k, img, modo, alfa, tam = 512) => { k.globalCompositeOperation = modo; k.globalAlpha = alfa; k.drawImage(img, 0, 0, tam, tam); k.globalAlpha = 1; k.globalCompositeOperation = 'source-over'; };
  const puntos = (n, r0, r1, col, rel, alfa = 1) => { for (let i = 0; i < n; i++) { const x = r() * 512, y = r() * 512, t = r0 + r() ** 3 * (r1 - r0), a = r() * 3, e = 0.55 + r() * 0.45; for (const [k, c] of [[g, col], [b, rel]]) if (c) { k.globalAlpha = alfa * (0.5 + r() * 0.5); k.fillStyle = c; k.beginPath(); k.ellipse(x, y, t, t * e, a, 0, 7); k.fill(); } } g.globalAlpha = b.globalAlpha = 1; };
  celda('miga', '#dcbf86', 0.88, () => { mezcla(g, nube, 'multiply', 0.22); puntos(150, 10, 46, '#b98d4e', '#3a3a3a', 0.5); puntos(420, 4, 24, '#94692f', '#0c0c0c', 0.6); puntos(500, 2, 7, '#7d5524', '#000000', 0.5); puntos(600, 2, 6, '#f0dcae', '#e0e0e0', 0.55); mezcla(b, fino, 'overlay', 0.5); });
  celda('corteza', '#9a5a22', 0.6, () => { mezcla(g, nube, 'overlay', 0.8); mezcla(g, nube, 'multiply', 0.35); puntos(90, 6, 40, '#7d4014', '#6a6a6a', 0.3); puntos(500, 1, 4, '#f0d9a8', '#c0c0c0', 0.4); mezcla(b, nube, 'overlay', 0.8); mezcla(b, fino, 'overlay', 0.4); });
  celda('patata', '#eebc4f', 0.4, () => { mezcla(g, nube, 'overlay', 0.5); const d = g.createLinearGradient(0, 0, 0, 512); d.addColorStop(0, 'rgba(150,80,20,.75)'); d.addColorStop(0.16, 'rgba(200,120,40,.12)'); d.addColorStop(0.84, 'rgba(200,120,40,.1)'); d.addColorStop(1, 'rgba(140,72,18,.8)'); g.fillStyle = d; g.fillRect(0, 0, 512, 512); puntos(70, 4, 26, '#c27a26', '#6e6e6e', 0.3); puntos(160, 3, 14, '#f9dc8c', '#a8a8a8', 0.4); puntos(70, 2, 5, '#fffdf4', '#f0f0f0', 1); mezcla(b, nube, 'overlay', 0.7); });
  celda('churro', '#bf7a2e', 0.55, () => { mezcla(g, nube, 'overlay', 0.7); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '110,58,16' : '232,176,92'},.16)`; g.fillRect(r() * 512, 0, 3 + r() * 20, 512); } puntos(260, 2, 12, '#8a4c17', '#4a4a4a', 0.4); puntos(1500, 1.5, 4.5, '#fff6e4', '#eeeeee', 0.85); mezcla(b, fino, 'overlay', 0.5); });
  celda('pipa', '#2a2622', 0.5, () => { for (let i = 0; i < 13; i++) { g.strokeStyle = `rgba(222,214,196,${0.5 + r() * 0.5})`; g.lineWidth = 6 + r() * 15; g.beginPath(); const x = i * 42 + r() * 14; g.moveTo(x, 0); g.quadraticCurveTo(x + 20 * (r() - 0.5), 256, x, 512); g.stroke(); } mezcla(b, fino, 'overlay', 0.4); });
  celda('arrugado', '#e6e3da', 0.85, () => { mezcla(g, nube, 'multiply', 0.12); g.fillStyle = 'rgba(70,74,96,.5)'; for (let y = 30; y < 500; y += 24) { let x = 24; while (x < 470) { const w = 8 + r() * 42; if (r() < 0.86) g.fillRect(x, y, w, 7); x += w + 8; } } for (let i = 0; i < 60; i++) { b.strokeStyle = r() < 0.5 ? '#b8b8b8' : '#4a4a4a'; b.lineWidth = 1.5 + r() * 2; b.beginPath(); b.moveTo(r() * 512, r() * 512); b.lineTo(r() * 512, r() * 512); b.stroke(); } });
  // colilla: arriba ceniza, luego papel blanco, abajo filtro naranja
  celda('colilla', '#e7e3d8', 0.85, () => { g.fillStyle = '#c98a45'; g.fillRect(0, 300, 512, 212); for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? 'rgba(240,205,140,.7)' : 'rgba(140,84,34,.45)'; g.fillRect(r() * 512, 306 + r() * 200, 5 + r() * 9, 3 + r() * 5); } g.fillStyle = '#a8864a'; g.fillRect(0, 296, 512, 6); const d = g.createLinearGradient(0, 0, 0, 80); d.addColorStop(0, '#1b1a19'); d.addColorStop(0.45, '#4a453f'); d.addColorStop(0.7, 'rgba(120,96,60,.8)'); d.addColorStop(1, 'rgba(220,210,190,0)'); g.fillStyle = d; g.fillRect(0, 0, 512, 80); mezcla(g, nube, 'multiply', 0.2); });
  celda('azucar', '#fbf8f0', 0.25, () => mezcla(b, fino, 'overlay', 0.6));
  const tm = (c, srgb) => texturaCanvas(c, { srgb, repetir: false, aniso: 8 }), to = tm(orm);
  const m = new THREE.MeshStandardMaterial({ map: tm(color, true), bumpMap: tm(relieve), bumpScale: 1.4, roughnessMap: to, roughness: 1 });
  m.userData.realista = true;
  return m;
}

function materialMoneda() {
  const L = 256, dib = (g, claro, oscuro) => {
    g.fillStyle = oscuro; g.fillRect(0, 0, L, L); g.strokeStyle = g.fillStyle = claro; g.lineWidth = 9; g.beginPath(); g.arc(L / 2, L / 2, 112, 0, 7); g.stroke();
    for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; g.beginPath(); g.arc(L / 2 + Math.cos(a) * 98, L / 2 + Math.sin(a) * 98, 3, 0, 7); g.fill(); }
    // paloma de perfil y valor
    g.beginPath(); g.ellipse(122, 142, 42, 25, -0.25, 0, 7); g.fill(); g.beginPath(); g.arc(166, 106, 16, 0, 7); g.fill(); g.beginPath(); g.moveTo(180, 100); g.lineTo(196, 108); g.lineTo(178, 114); g.fill(); g.beginPath(); g.moveTo(94, 140); g.lineTo(52, 170); g.lineTo(66, 184); g.lineTo(110, 164); g.fill(); g.beginPath(); g.moveTo(140, 130); g.lineTo(158, 92); g.lineTo(176, 118); g.lineTo(156, 150); g.fill(); g.fillRect(118, 160, 5, 26); g.fillRect(132, 160, 5, 26);
    g.font = '800 44px Georgia, serif'; g.fillText('1', 60, 112);
  };
  const m = new THREE.MeshStandardMaterial({ map: texturaCanvas(lienzo(L, L, (g) => { dib(g, '#e2b65c', '#b8893a'); g.globalAlpha = 0.3; g.globalCompositeOperation = 'multiply'; g.drawImage(ruidoCanvas(128, [[8, 0.6], [32, 0.4]], 4), 0, 0, L, L); }), { srgb: true, repetir: false }), bumpMap: texturaCanvas(lienzo(L, L, (g) => dib(g, '#fff', '#444')), { repetir: false }), bumpScale: 2, metalness: 0.7, roughness: 0.32 });
  m.userData.realista = true;
  return m;
}

const base = (geo) => { geo.computeBoundingBox(); return geo.translate(0, PISO - geo.boundingBox.min.y, 0); };
const suelta = (g) => (g.index ? g.toNonIndexed() : g);

/** Pellizco de pan: miga porosa con un trozo de corteza. */
function miga(semilla, det) {
  const s = semilla * 17.3;
  const g = suelta(deforma(new THREE.IcosahedronGeometry(0.027, det), (v) => {
    const d = v.clone().normalize(), n = ruido3(d.x * 1.5 + s, d.y * 1.5 + s, d.z * 1.5 + 9) * 0.75 + ruido3(d.x * 4 + s, d.y * 4 + 5, d.z * 4 + s) * 0.4 + ruido3(d.x * 9 + s, d.y * 9 + 5, d.z * 9 + s) * 0.2 - 0.03;
    v.multiplyScalar(0.5 + n * 0.78); v.y *= 0.72;
  }));
  const p = g.attributes.position, dentro = [], fuera = [];
  for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; (x * 0.8 + y * 0.6 + 0.012 * (ruido3(x * 160 + s, y * 160, z * 160) - 0.5) > 0.0125 ? fuera : dentro).push(i, i + 1, i + 2); }
  const parte = (l) => { const h = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) { const a = g.attributes[n].array, v = []; l.forEach((i) => v.push(a[i * 3], a[i * 3 + 1], a[i * 3 + 2])); h.setAttribute(n, new THREE.Float32BufferAttribute(v, 3)); } return h; };
  const r = [zona(parte(dentro), 'miga', 0.05)]; if (fuera.length) r.push(zona(parte(fuera), 'corteza', 0.04));
  return base(unir(r));
}

function churro(simple) {
  const R = 0.0135, P = simple ? 12 : 36, N = simple ? 8 : 48, L = 0.15, pos = [], uv = [], ix = [];
  for (let j = 0; j <= N; j++) {
    const t = j / N, z = (t - 0.5) * L, cx = 0.014 * Math.cos((t - 0.5) * 2.6) - 0.008, punta = Math.min(1, Math.sqrt(Math.max(0, 1 - ((Math.abs(t - 0.5) * 2 - 0.9) / 0.1) ** 2)) + (Math.abs(t - 0.5) * 2 < 0.9 ? 1 : 0)), giro = t * 0.7;
    for (let i = 0; i <= P; i++) { const a = i / P * Math.PI * 2, r = R * (0.12 + 0.88 * punta) * (0.84 + 0.2 * Math.pow(0.5 + 0.5 * Math.cos(a * 6), 0.7) + 0.09 * (ruido3(Math.cos(a) * 2 + 9, Math.sin(a) * 2 + 9, t * 14) - 0.5)); pos.push(cx + Math.cos(a + giro) * r, Math.sin(a + giro) * r * 0.95, z); uv.push(i / P, t); }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < P; i++) { const a = j * (P + 1) + i, b = a + P + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const l = [enZona(g, 'churro', 2, 4)];
  if (!simple) { const r = seeded(6); for (let i = 0; i < 130; i++) { const t = r(), a = r() * Math.PI * 1.3 - 0.45, e = 0.0007 + r() * 0.0007; l.push(zona(new THREE.BoxGeometry(e, e, e).toNonIndexed().rotateX(r() * 3).rotateY(r() * 3).translate(0.014 * Math.cos((t - 0.5) * 2.6) - 0.008 + Math.cos(a) * R * 0.96, Math.sin(a) * R * 0.94, (t - 0.5) * L * 0.92), 'azucar', 0.02)); } }
  return base(unir(l));
}

function patata(simple) {
  const g = deforma(new THREE.BoxGeometry(0.0165, 0.0165, 0.1, simple ? 1 : 4, simple ? 1 : 4, simple ? 4 : 26), (v) => {
    const t = v.z / 0.05, k = 0.00825, m = Math.hypot(v.x, v.y) || 1, red = Math.max(Math.abs(v.x), Math.abs(v.y)) / m;
    v.x *= 1 - (1 - red) * 0.32; v.y *= 1 - (1 - red) * 0.32;                                     // cantos redondeados
    const f = (1 - 0.18 * t ** 6) * (0.93 + 0.2 * (ruido3(v.x / k + 5, v.y / k + 5, t * 5 + 7) - 0.5)); v.x *= f; v.y *= f;
    v.y += 0.007 * (1 - t * t); v.x += 0.003 * Math.sin(t * 2.2);
  });
  const p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.abs(n.getX(i)) > 0.7 ? p.getY(i) : p.getX(i)) * 30 + 0.5, p.getZ(i) / 0.1 + 0.5);
  return base(unir([enZona(g, 'patata')]));
}

function pipas(simple) {
  const l = [], r = seeded(4);
  for (let i = 0; i < 3; i++) {
    const g = deforma(new THREE.SphereGeometry(1, simple ? 6 : 16, simple ? 4 : 10).rotateX(Math.PI / 2), (v) => { const t = (v.z + 1) / 2; v.x *= 0.0048 * (1.15 - 0.55 * t); v.y *= 0.0027 * (1.1 - 0.35 * t); v.z *= 0.0095; });
    l.push(enZona(g, 'pipa', 1.5, 1).rotateX((r() - 0.5) * 0.3).rotateY(r() * 6.28).translate((r() - 0.5) * 0.026, 0.001, (i - 1) * 0.012));
  }
  return base(unir(l));
}

function colilla() {
  const g = torno([[0, -0.0215], [0.0066, -0.0215], [0.007, -0.021], [0.007, 0.012], [0.0066, 0.0165], [0.0045, 0.0195], [0, 0.0205]], 18), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, uv.getX(i), (p.getY(i) + 0.0215) / 0.042);
  deforma(g, (v) => { if (v.y > 0.004) { v.x += 0.0022 * Math.sin((v.y - 0.004) * 160); v.z *= 0.86; } });
  return base(unir([enZona(g, 'colilla')]).rotateX(Math.PI / 2));
}

function rama(simple) {
  const n = simple ? 4 : 9, s = simple ? 5 : 20, l = [];
  const tramo = (a, b, r0, r1, c) => { const g = tubo([a, a.map((v, i) => v * 0.6 + b[i] * 0.4 + c[i]), a.map((v, i) => v * 0.3 + b[i] * 0.7 - c[i] * 0.5), b], 1, s, n), p = g.attributes.position, eje = new THREE.CatmullRomCurve3([a, a.map((v, i) => v * 0.6 + b[i] * 0.4 + c[i]), a.map((v, i) => v * 0.3 + b[i] * 0.7 - c[i] * 0.5), b].map((v) => new THREE.Vector3(...v)));
    for (let j = 0; j <= s; j++) { const q = eje.getPointAt(j / s), t = j / s; for (let i = 0; i <= n; i++) { const k = j * (n + 1) + i, a2 = i / n * 6.283, r = (r0 + (r1 - r0) * t) * (0.85 + 0.35 * ruido3(Math.cos(a2) * 1.5 + 9, Math.sin(a2) * 1.5 + 9, t * 12)) * (j === 0 || j === s ? 0.35 : 1); p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); } }
    g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.12 + 0.72, uv.getX(i) * 0.8); l.push(g); };
  tramo([0, 0, -0.112], [0.006, 0.004, 0.112], 0.0085, 0.0045, [0.007, 0.003, 0]);
  tramo([0.003, 0.002, 0.0], [0.046, 0.016, 0.062], 0.0048, 0.0022, [0.003, 0.002, 0]);
  if (!simple) tramo([0.004, 0.002, 0.05], [-0.026, 0.01, 0.088], 0.0034, 0.0016, [0, 0.002, 0]);
  return base(unir(l));
}

export async function prepararComida(Q, M, { corteza, prensa }) {
  const cruasan = await fotografico('cruasan'), com = materialComida(Q), moneda = materialMoneda();
  cruasan.color.set(0xfff2e2);
  const g = M.cruasan.clone().scale(0.92, 0.92, 0.92).rotateY(Math.PI / 2), g1 = M.cruasan1.clone().scale(0.92, 0.92, 0.92).rotateY(Math.PI / 2);
  const diario = [[0, 0, 0], [0.002, 0.0045, 0.02]].map(([x, y, a], i) => impreso(i ? PRENSA.diario : [0, 0.4, 0.5, 0.25], 0.09 - i * 0.002, i ? 0.012 : 0.007, 0.13).rotateY(a).translate(x, y + i * 0.005, 0));
  const mon = cilindro(0.025, 0.025, 0.005, 0, 0, 0, 40);
  const d = (nombre, cerca, lejos, mat, cambio = 6) => [nombre, { radio: 0.12, niveles: [{ hasta: cambio, partes: [{ geo: cerca, mat }] }, ...(lejos ? [{ hasta: VER, partes: [{ geo: lejos, mat, sombra: false }] }] : [])] }];
  const fino = Q.modelos > 1 ? 9 : 6;
  return [
    d('crumb0', miga(1, fino), miga(1, 1), com, 3.5), d('crumb1', miga(2, fino), miga(2, 1), com, 3.5),
    d('seeds', pipas(), pipas(true), com), d('fry', patata(), patata(true), com), d('churro', churro(), churro(true), com),
    d('croissant', base(g), base(g1), cruasan, 8), d('newspaper', base(unir(diario)), null, prensa, VER), d('coin', base(mon), null, moneda, VER),
    d('paper', base(zona(suelta(arruga(0.04, 3, 7)), 'arrugado', 0.07)), base(zona(suelta(arruga(0.04, 3, 1)), 'arrugado', 0.07)), com),
    d('butt', colilla(), null, com, 25), d('twig', rama(), rama(true), corteza), ['palito', { radio: 0.2, niveles: [{ hasta: 40, partes: [{ geo: palito(), mat: corteza }] }] }],
  ];
}

const palito = () => { const g = cilindro(0.0065, 0.004, 1, 0, 0, 0, 6), uv = g.attributes.uv; deforma(g, (v) => { v.x += 0.006 * Math.sin(v.y * 5); }); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.12 + 0.72, uv.getY(i)); return g; };

// Ancho y largo de la sombra de contacto de cada objeto
const HUELLA = { crumb: [0.085, 0.085], seeds: [0.05, 0.06], fry: [0.04, 0.13], churro: [0.06, 0.19], croissant: [0.13, 0.24], newspaper: [0.13, 0.17], coin: [0.07, 0.07], paper: [0.11, 0.11], butt: [0.03, 0.06], twig: [0.06, 0.24] };
const VARIANTES = { crumb: ['crumb0', 'crumb1'] };
export const FabricaComida = (gestor, { corteza }) => ({
  /** Objeto suelto del mundo: un Object3D con su instancia. Items llama a userData.soltar al quitarlo. */
  objeto(tipo) {
    const o = new THREE.Object3D(), v = VARIANTES[tipo], n = v ? v[Math.floor(Math.random() * v.length)] : gestor.tipos.has(tipo) ? tipo : 'crumb0', c = gestor.poner(n, o);
    if (v) o.scale.setScalar(0.8 + Math.random() * 0.45);
    // sombra de contacto, solo cuando está quieto en el suelo (no en el pico ni en el aire)
    const s = new THREE.Object3D(), [w, l] = HUELLA[tipo] || HUELLA.crumb; s.position.y = PISO + 0.0025; s.scale.set(w, 1, l); o.add(s);
    let antes = NaN;
    const cs = gestor.poner('contacto', s); cs.cuando = () => { const q = o.position.y === antes && o.parent === gestor.game.items?.group; antes = o.position.y; return q; };
    o.userData.soltar = () => { gestor.quitar(n, c); gestor.quitar('contacto', cs); };
    return o;
  },

  /** Ramita del nido, del largo pedido (eje Y). */
  palito(largo) { const o = new THREE.Object3D(); o.scale.set(1, largo, 1); gestor.poner('palito', o); return o; },

  /** Cuenco del nido: briznas entrelazadas. Mismo marco que el toro clásico (eje Z). */
  cuencoNido() {
    const r = seeded(19), l = [];
    for (let i = 0; i < 210; i++) {
      const a = r() * 6.283, R = 0.13 + r() * 0.1, h = -0.02 + (R - 0.13) * 0.9 + (r() - 0.5) * 0.05, arco = 0.5 + r() * 0.8, pts = [];
      for (let k = 0; k <= 3; k++) { const b = a + arco * (k / 3 - 0.5), e = R + (r() - 0.5) * 0.03; pts.push([Math.cos(b) * e, Math.sin(b) * e, h + (r() - 0.5) * 0.02]); }
      l.push(tubo(pts, 0.0016 + r() * 0.0022, 5, 4));
    }
    l.push(new THREE.SphereGeometry(0.17, 20, 8, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38).rotateX(Math.PI / 2).scale(-1, 1, 0.45).translate(0, 0, 0.075).toNonIndexed());
    const g = unir(l), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.1 + 0.72, uv.getX(i) * 0.6);
    return new THREE.Mesh(g, corteza);
  },
});
