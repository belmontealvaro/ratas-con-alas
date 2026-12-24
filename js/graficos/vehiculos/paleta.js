// Un solo material para todas las piezas de color liso (hierro, plástico, goma…):
// cada pieza apunta con sus UV a una muestra. Así se dibujan juntas. La suciedad
// y el desgaste salen de un ruido proyectado en el sombreador. Lleva también las matrículas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from '../../core/utils.js';

// nombre: [color, rugosidad, metal]
const MUESTRAS = {
  goma: ['#17181a', 0.92, 0], flanco: ['#1d1e20', 0.8, 0], bajos: ['#0c0d0e', 0.95, 0],
  plastico: ['#212326', 0.62, 0], negro: ['#0d0e10', 0.25, 0], llanta: ['#a9adb2', 0.32, 0.85], llantaOscura: ['#3a3d42', 0.38, 0.8],
  disco: ['#7f8285', 0.4, 0.9], cromo: ['#d8dbde', 0.14, 1], espejo: ['#aebbc4', 0.05, 1],
  hierro: ['#23272a', 0.5, 0.55], hierroViejo: ['#3a3f40', 0.65, 0.6], galvanizado: ['#9aa0a3', 0.48, 0.75], aluminio: ['#b9bdc0', 0.38, 0.85],
  verde: ['#1f4a33', 0.42, 0.15], verdeOscuro: ['#16352a', 0.45, 0.15], crema: ['#d9ceb0', 0.55, 0], chapa: ['#c4c8c8', 0.5, 0.25], chapaBlanca: ['#d6d8d6', 0.48, 0.1],
  rejilla: ['#2c3033', 0.6, 0.5], hueco: ['#08090a', 1, 0], blanco: ['#e4e3dc', 0.42, 0], ceramica: ['#e9e6dc', 0.2, 0],
  rojo: ['#a8271f', 0.38, 0.1], azul: ['#23539a', 0.4, 0.05], amarillo: ['#d9a820', 0.42, 0.05], caucho: ['#24272b', 0.85, 0],
  bolsa: ['#101214', 0.35, 0], cobre: ['#a8683c', 0.35, 0.9], papel: ['#d8d4c8', 0.9, 0], carton: ['#a27b50', 0.9, 0], lata: ['#b03a2e', 0.3, 0.8],
};
const NOMBRES = Object.keys(MUESTRAS), L = 512, CELDA = 16, FILAS_PLACAS = 324;
export const PLACAS = ['0042 PLM', '1357 ALA', '2468 NDO'];      // inventadas

/** Ruido suave repetible (0-1) en un lienzo: para suciedad y relieves. */
export function ruidoCanvas(lado, capas = [[8, 0.5], [32, 0.3], [128, 0.2]], semilla = 3) {
  const c = document.createElement('canvas'); c.width = c.height = lado;
  const g = c.getContext('2d'), im = g.createImageData(lado, lado), r = seeded(semilla), acum = new Float32Array(lado * lado);
  for (const [n, peso] of capas) {
    const v = Float32Array.from({ length: n * n }, () => r()), s = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
      const fx = x * n / lado, fy = y * n / lado, x0 = fx | 0, y0 = fy | 0, a = s(fx - x0), b = s(fy - y0), x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
      acum[y * lado + x] += peso * ((v[y0 * n + x0] * (1 - a) + v[y0 * n + x1] * a) * (1 - b) + (v[y1 * n + x0] * (1 - a) + v[y1 * n + x1] * a) * b);
    }
  }
  for (let i = 0; i < acum.length; i++) { const v = Math.max(0, Math.min(1, acum[i])) * 255; im.data.set([v, v, v, 255], i * 4); }
  g.putImageData(im, 0, 0);
  return c;
}

export function texturaCanvas(c, { srgb = false, repetir = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

let suciedad = null;
const texSuciedad = () => (suciedad ||= texturaCanvas(ruidoCanvas(256, [[6, 0.4], [24, 0.3], [96, 0.3]], 9)));

/** Añade a un material manchas y desgaste según la posición del objeto. */
export function ensucia(m, fuerza = 0.35, escala = 0.9) {
  const antes = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    antes?.call(m, s, r);
    s.uniforms.tSucio = { value: texSuciedad() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSuP; varying vec3 vSuN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSuP = position; vSuN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSuP; varying vec3 vSuN; uniform sampler2D tSucio; float gSucio;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 w = abs(vSuN); w /= (w.x + w.y + w.z + 1e-4); vec3 q = vSuP * ${escala.toFixed(2)};
          gSucio = texture2D(tSucio, q.zy).r * w.x + texture2D(tSucio, q.xz).r * w.y + texture2D(tSucio, q.xy).r * w.z;
          diffuseColor.rgb *= mix(1.0, 0.55 + 0.9 * gSucio, ${fuerza.toFixed(2)}); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (gSucio - 0.45) * ${(fuerza * 0.8).toFixed(2)}, 0.04, 1.0);`);
  };
  m.customProgramCacheKey = () => 'sucio' + fuerza + escala + (antes ? antes.toString().length : '');
  m.userData.realista = true;
  return m;
}

export function crearPaleta() {
  const lienzo = () => { const c = document.createElement('canvas'); c.width = c.height = L; return c; };
  const a = lienzo(), b = lienzo(), ga = a.getContext('2d'), gb = b.getContext('2d');
  NOMBRES.forEach((n, i) => {
    const [c, r, m] = MUESTRAS[n], x = (i % 32) * CELDA, y = Math.floor(i / 32) * CELDA;
    ga.fillStyle = c; ga.fillRect(x, y, CELDA, CELDA);
    gb.fillStyle = `rgb(255,${r * 255 | 0},${m * 255 | 0})`; gb.fillRect(x, y, CELDA, CELDA);
  });
  gb.fillStyle = 'rgb(255,90,0)'; gb.fillRect(0, L - FILAS_PLACAS, L, FILAS_PLACAS);
  PLACAS.forEach((t, i) => {
    const y = L - FILAS_PLACAS + i * 108;
    ga.fillStyle = '#e9e9e4'; ga.fillRect(0, y, L, 108);
    ga.strokeStyle = '#1a1a1a'; ga.lineWidth = 5; ga.strokeRect(5, y + 5, L - 10, 98);
    ga.fillStyle = '#26479b'; ga.fillRect(8, y + 8, 44, 92);
    ga.fillStyle = '#16171a'; ga.font = '700 88px "Arial Narrow", Arial, sans-serif'; ga.textAlign = 'center'; ga.textBaseline = 'middle';
    ga.fillText(t, L / 2 + 22, y + 58, L - 100);
  });
  const map = texturaCanvas(a, { srgb: true, repetir: false }), orm = texturaCanvas(b, { repetir: false });
  return ensucia(new THREE.MeshStandardMaterial({ map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1 }), 0.4);
}

/** Da a toda la geometría la muestra `nombre` de la paleta. */
export function pinta(geo, nombre) {
  const i = NOMBRES.indexOf(nombre);
  if (i < 0) throw new Error('Muestra desconocida: ' + nombre);
  const u = ((i % 32) + 0.5) * CELDA / L, v = 1 - (Math.floor(i / 32) + 0.5) * CELDA / L, n = geo.attributes.position.count, uv = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) { uv[k * 2] = u; uv[k * 2 + 1] = v; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Rectángulo con la matrícula i, mirando a +z. */
export function placa(i, w = 0.5, h = 0.108) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, y0 = L - FILAS_PLACAS + i * 108;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k), 1 - (y0 + (1 - uv.getY(k)) * 107 + 0.5) / L);
  return g;
}

/** Une geometrías (posición, normal y uv) en una sola sin índice. */
export function unir(lista) {
  const l = lista.map((g) => {
    const s = g.index ? g.toNonIndexed() : g;
    for (const n of Object.keys(s.attributes)) if (!['position', 'normal', 'uv'].includes(n)) s.deleteAttribute(n);
    s.clearGroups();
    return s;
  });
  return mergeGeometries(l, false);
}
