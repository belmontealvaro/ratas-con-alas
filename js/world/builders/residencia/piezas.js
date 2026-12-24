// Piezas comunes del mapa de la residencia: caras con textura a escala real,
// bloques de edificio, pretiles, suelos, rótulos, macetas y coches aparcados.
import * as THREE from 'three';
import { mat, mesh, box, canvasTexture, seeded } from '../../../core/utils.js';
import { G } from '../../../graficos/registro.js';

const GIRO = { s: 0, n: Math.PI, e: Math.PI / 2, o: -Math.PI / 2 };

/** Pared lisa de un color: estuco (o tipo 'panel', 'ladrillo') en realista; color plano en clásico. */
export const pared = (hex, opts, tipo) => (G.fachadas ? G.fachadas.estuco(hex, tipo) : mat(hex, opts));

/**
 * Material de fachada hecho de módulos repetidos (una ventana cada uno).
 * dibujar(g, x, y, w, h, rnd) pinta un módulo y devuelve [x, y, w, h] del cristal (o null).
 * Solo realista: estilo (fachada con relieve, ver graficos/fachadas/estilos.js) o lejos (opciones de la lejana).
 */
export function fachada(ctx, { color, ancho, alto, cols = 4, filas = 3, semilla = 1, dibujar, rugoso = 0.9, estilo, lejos }) {
  if (G.fachadas) return G.fachadas.fachada(ctx, { estilo, lejos: { color, ancho, alto, cols, filas, semilla, ...lejos } });
  const rnd = seeded(semilla), cristales = [];
  const L = 512;
  const map = canvasTexture(L, L, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.05)';
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
      const v = dibujar(g, c * w / cols, f * h / filas, w / cols, h / filas, rnd);
      if (v) cristales.push(v);
    }
  }, { scale: 1 });
  const luz = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (const [x, y, a, b] of cristales) {
      if (rnd() < 0.5) continue;
      g.fillStyle = rnd() < 0.8 ? '#ffcf7a' : '#bfd8ff';
      g.fillRect(x * w / L, y * h / L, a * w / L, b * h / L);
    }
  }, { scale: 1 });
  const m = new THREE.MeshStandardMaterial({ map, roughness: rugoso, emissive: 0xffffff, emissiveMap: luz, emissiveIntensity: 0 });
  m.userData.modulo = { ancho, alto, cols, filas };
  (ctx.anchors.windowMats ||= []).push(m);
  return m;
}

/** Cara vertical que mira a 'n', 's', 'e' u 'o'. a0-a1: tramo a lo largo; p: posición en el otro eje. */
export function cara(ctx, lado, p, a0, a1, y0, y1, material) {
  const w = a1 - a0, h = y1 - y0;
  if (w <= 0 || h <= 0) return null;
  if (material.userData.estilo) return G.fachadas.cara(lado, p, a0, a1, y0, y1, material.userData);
  const geo = new THREE.PlaneGeometry(w, h);
  const M = material.userData.modulo;
  if (M) {
    const u = Math.max(1, Math.round(w / M.ancho)) / M.cols, v = Math.max(1, Math.round(h / M.alto)) / M.filas;
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  }
  const alongX = lado === 'n' || lado === 's', c = (a0 + a1) / 2;
  return ctx.add(mesh(geo, material, { x: alongX ? c : p, y: (y0 + y1) / 2, z: alongX ? p : c, ry: GIRO[lado] }));
}

/** Bloque de edificio con colisión. muros: un material o { n, s, e, o } (null = sin cara). */
export function bloque(ctx, r, y0, y1, muros, techo, tag = 'roof') {
  const de = (l) => (muros.isMaterial ? muros : muros[l]);
  const caras = [['n', r.z0, r.x0, r.x1], ['s', r.z1, r.x0, r.x1], ['e', r.x1, r.z0, r.z1], ['o', r.x0, r.z0, r.z1]];
  for (const [l, p, a0, a1] of caras) if (de(l)) cara(ctx, l, p, a0, a1, y0, y1, de(l));
  const w = r.x1 - r.x0, d = r.z1 - r.z0, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2;
  if (techo) ctx.add(mesh(new THREE.PlaneGeometry(w, d), techo, { x, y: y1, z, rx: -Math.PI / 2 }));
  if (y0 > 0) ctx.add(mesh(new THREE.PlaneGeometry(w, d), mat(0xe9dcc0, { superficie: 'estuco' }), { x, y: y0, z, rx: Math.PI / 2 }));
  ctx.physics.addBox(r.x0, y0, r.z0, r.x1, y1, r.z1, tag);
}

/** Caja maciza por esquinas, con colisión. */
export function caja(ctx, r, y0, y1, material, tag, opts) {
  ctx.add(box(r.x1 - r.x0, y1 - y0, r.z1 - r.z0, material, { x: (r.x0 + r.x1) / 2, y: (y0 + y1) / 2, z: (r.z0 + r.z1) / 2 }));
  if (tag) ctx.physics.addBox(r.x0, y0, r.z0, r.x1, y1, r.z1, tag, opts);
}

/** Pretil alrededor de una azotea. lados: qué bordes lo llevan. */
export function pretil(ctx, r, y, material, { alto = 0.7, grueso = 0.25, lados = 'nseo' } = {}) {
  const g = grueso;
  if (G.fachadas) G.fachadas.albardilla(r, y + alto, g, lados);      // remate de piedra, solo visual
  if (lados.includes('n')) caja(ctx, { ...r, z1: r.z0 + g }, y, y + alto, material, 'roof-edge');
  if (lados.includes('s')) caja(ctx, { ...r, z0: r.z1 - g }, y, y + alto, material, 'roof-edge');
  if (lados.includes('o')) caja(ctx, { ...r, x1: r.x0 + g }, y, y + alto, material, 'roof-edge');
  if (lados.includes('e')) caja(ctx, { ...r, x0: r.x1 - g }, y, y + alto, material, 'roof-edge');
}

/** Suelo horizontal. capa evita parpadeos entre suelos superpuestos; tam: metros por repetición. */
export function suelo(ctx, r, material, capa = 1, tam = 0) {
  const w = r.x1 - r.x0, d = r.z1 - r.z0;
  const geo = new THREE.PlaneGeometry(w, d);
  if (tam) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tam, uv.getY(i) * d / tam); }
  material.polygonOffset = true;
  material.polygonOffsetFactor = -capa; material.polygonOffsetUnits = -capa * 4;
  return ctx.add(mesh(geo, material, { x: (r.x0 + r.x1) / 2, y: capa * 0.006, z: (r.z0 + r.z1) / 2, rx: -Math.PI / 2, cast: false }));
}

/** Material con textura dibujada. */
export const conTextura = (w, h, dibujar, opts = {}) =>
  new THREE.MeshStandardMaterial({ map: canvasTexture(w, h, dibujar), roughness: 0.85, ...opts });

/** Rótulo plano pegado a una pared. */
export function rotulo(ctx, texto, lado, x, y, z, w, h, { fondo = null, color = '#ffffff' } = {}) {
  if (G.fachadas) return G.fachadas.rotulo(ctx, texto, lado, x, y, z, w, h, { fondo, color });
  const m = conTextura(1024, Math.round(1024 * h / w), (g, W, H) => {
    if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, W, H); }
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 ${Math.round(H * 0.72)}px Nunito, Arial, sans-serif`;
    g.fillText(texto, W / 2, H * 0.54, W * 0.94);
  }, { transparent: !fondo, emissive: 0xffffff, emissiveIntensity: 0 });
  m.emissiveMap = m.map;
  (ctx.anchors.windowMats ||= []).push(m);
  ctx.add(mesh(new THREE.PlaneGeometry(w, h), m, { x, y, z, ry: GIRO[lado], cast: false }));
}

const HOJAS = [0x4f7f3a, 0x3f6b34, 0x5d8e40, 0x8a9a52];

/** Maceta de barro. tipo: 'arbusto', 'bola' (arbolito podado) o 'palma'. */
export function maceta(ctx, x, z, tipo = 'arbusto', s = 1) {
  if (G.vegetacion) {
    for (let i = 0; i < ({ bola: 3, palma: 10 }[tipo] || 7); i++) ctx.rng();   // los mismos números que la clásica
    G.vegetacion.maceta(ctx, { x, z, tipo, s });
    ctx.physics.addCyl(x, z, 0.36 * s, 0, 0.54 * s, 'planter');
    if (tipo !== 'palma') ctx.physics.addCyl(x, z, 0.3 * s, (tipo === 'bola' ? 2 : 1.4) * s, (tipo === 'bola' ? 2.5 : 1.85) * s, 'tree-top', { solid: false });
    return;
  }
  const hoja = mat(HOJAS[Math.floor(ctx.rng() * HOJAS.length)], { flatShading: true });
  const barro = mat(0xb5653f, { superficie: 'arcilla' });
  ctx.add(mesh(new THREE.CylinderGeometry(0.34 * s, 0.24 * s, 0.5 * s, 12), barro, { x, y: 0.25 * s, z }));
  ctx.add(mesh(new THREE.CylinderGeometry(0.38 * s, 0.38 * s, 0.08 * s, 12), barro, { x, y: 0.5 * s, z }));
  ctx.physics.addCyl(x, z, 0.36 * s, 0, 0.54 * s, 'planter');
  const copa = (r, y) => ctx.add(mesh(new THREE.IcosahedronGeometry(r, 1), hoja, { x: x + (ctx.rng() - 0.5) * r * 0.5, y, z: z + (ctx.rng() - 0.5) * r * 0.5 }));
  if (tipo === 'bola') {
    ctx.add(mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.5 * s, 6), mat(0x6a4a32), { x, y: 1.2 * s, z }));
    copa(0.45 * s, 2.1 * s);
    ctx.physics.addCyl(x, z, 0.3 * s, 2 * s, 2.5 * s, 'tree-top', { solid: false });
  } else if (tipo === 'palma') hojasPalma(ctx, x, 0.6 * s, z, 1.1 * s, 9);
  else {
    for (const y of [0.8, 1.15, 1.5]) copa(0.42 * s, y * s);
    ctx.physics.addCyl(x, z, 0.3 * s, 1.4 * s, 1.85 * s, 'tree-top', { solid: false });
  }
}

function hojasPalma(ctx, x, y, z, largo, n) {
  const verde = mat(0x5f8a3e, { side: THREE.DoubleSide, flatShading: true });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + ctx.rng() * 0.3, geo = new THREE.PlaneGeometry(0.34 * largo, largo, 1, 5).translate(0, largo / 2, 0);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {      // arco hacia fuera y punta estrecha
      const t = p.getY(k) / largo;
      p.setXYZ(k, p.getX(k) * (1 - t * 0.85), largo * (t * 0.75 - t * t * 0.7), largo * t * 0.95);
    }
    geo.computeVertexNormals();
    ctx.add(mesh(geo, verde, { x, y, z, ry: a }));
  }
}

/** Palmera de tronco alto. */
export function palmera(ctx, { x, z }, alto = 6.5) {
  if (G.vegetacion) {
    for (let i = 0; i < 15; i++) ctx.rng();   // los mismos números que la clásica
    G.vegetacion.palmera(ctx, { x, z, alto });
  } else {
    ctx.add(mesh(new THREE.CylinderGeometry(0.2, 0.32, alto, 9), mat(0x8a6d4c), { x, y: alto / 2, z }));
    hojasPalma(ctx, x, alto - 0.1, z, 2.6, 15);
  }
  ctx.physics.addCyl(x, z, 0.3, 0, alto, 'tree-trunk');
  ctx.physics.addCyl(x, z, 0.5, alto, alto + 0.3, 'tree-top', { solid: false });
}

const PINTURA = [0xe9ebec, 0xe9ebec, 0xb9bec4, 0x3a3f46, 0x2c4f7c, 0xa3322c, 0x8d9399];

/** Coche aparcado (solo adorno, posable). alongX: orientado a lo largo del eje X. */
export function cocheAparcado(ctx, x, z, alongX = true) {
  const [w, d] = alongX ? [4, 1.7] : [1.7, 4];
  ctx.physics.addBoxAt(x, 0, z, w, 0.85, d, 'car-parked');
  ctx.physics.addBoxAt(x - (alongX ? 0.2 : 0), 0, z - (alongX ? 0 : 0.2), alongX ? 1.9 : 1.5, 1.41, alongX ? 1.5 : 1.9, 'car-parked');
  if (G.vehiculos) { G.vehiculos.iniciar(ctx.game).aparcado(x, z, alongX, seeded(ctx.rng() * 1e9)); return; }   // un solo rng(), como el clásico
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = alongX ? Math.PI / 2 : 0;
  const pintura = mat(PINTURA[Math.floor(ctx.rng() * PINTURA.length)], { metalness: 0.4, roughness: 0.35 });
  g.add(box(1.7, 0.6, 4, pintura, { y: 0.55 }));
  g.add(box(1.5, 0.5, 2.1, mat(0x1d2833, { metalness: 0.6, roughness: 0.15 }), { y: 1.1, z: -0.2 }));
  g.add(box(1.52, 0.06, 1.9, pintura, { y: 1.38, z: -0.2 }));
  for (const [a, b] of [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]]) g.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10), mat(0x151515), { x: a, y: 0.34, z: b, rz: Math.PI / 2 }));
  ctx.add(g);
}

/** Aparato de aire acondicionado de azotea. */
export function aire(ctx, x, y, z, w = 1.4, d = 1) {
  if (G.vehiculos) {
    G.vehiculos.iniciar(ctx.game).aire(x, y, z, w, d);
    ctx.physics.addBox(x - w / 2, y, z - d / 2, x + w / 2, y + 0.9, z + d / 2, 'ac-unit');
    return;
  }
  caja(ctx, { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }, y, y + 0.9, mat(0xd8dadb, { superficie: 'hierro' }), 'ac-unit');
  ctx.add(mesh(new THREE.CylinderGeometry(d * 0.36, d * 0.36, 0.04, 14), mat(0x3b3f44), { x, y: y + 0.92, z }));
}
