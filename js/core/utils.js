import * as THREE from 'three';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p) => Math.random() < p;

// Ángulos
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function dampAngle(a, b, lambda, dt) {
  return a + wrapAngle(b - a) * (1 - Math.exp(-lambda * dt));
}

export const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Generador pseudoaleatorio con semilla (para que el escenario sea siempre igual)
export function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Atajos de materiales y mallas
const matCache = new Map();
// opts.superficie dice de qué está hecho ('estuco', 'madera'…): solo lo usan los gráficos realistas
export function mat(color, { superficie, ...opts } = {}) {
  const key = color + (superficie || '') + JSON.stringify(opts);
  if (!matCache.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opts });
    if (superficie) m.userData.superficie = superficie;
    matCache.set(key, m);
  }
  return matCache.get(key);
}

export function mesh(geo, material, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

export function box(w, h, d, color, pos = {}, opts) {
  return mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'number' ? mat(color, opts) : color, pos);
}

// Calidad de texturas: se dibujan a TEX.scale veces su tamaño lógico
// (el código de dibujo no cambia) y con el filtrado anisótropo máximo de la GPU.
export const TEX = { scale: 2, anisotropy: 8, maxSize: 2048 };

export function canvasTexture(w, h, draw, { repeat = [1, 1], scale = TEX.scale } = {}) {
  const c = document.createElement('canvas');
  const s = Math.max(1, Math.min(scale, TEX.maxSize / Math.max(w, h)));
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  const g = c.getContext('2d');
  g.scale(s, s);
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = TEX.anisotropy;
  return t;
}
