// Carga de modelos y texturas de assets/vehiculos (Poly Haven, CC0) y materiales
// dibujados por código que comparten varias piezas (tela, prensa, placa solar).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ruidoCanvas, texturaCanvas } from './paleta.js';
import { seeded } from '../../core/utils.js';

const RUTA = new URL('../../../assets/vehiculos/', import.meta.url).href;
const cargador = new THREE.TextureLoader();

export async function cargarModelos() {
  const g = await new GLTFLoader().loadAsync(RUTA + 'muebles.glb'), r = {};
  g.scene.traverse((o) => { if (o.isMesh) r[o.name] = o.geometry; });
  return r;
}

/** Material con color, relieve y ORM. repetir: para maderas y cortezas en mosaico. */
export async function fotografico(nombre, { repetir = false, ...opts } = {}) {
  const [map, normalMap, orm] = await Promise.all(['color', 'normal', 'orm'].map((t) => cargador.loadAsync(`${RUTA}${nombre}_${t}.webp`)));
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, normalMap, orm]) { t.flipY = repetir; t.anisotropy = 8; if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  const m = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: orm, metalnessMap: orm, aoMap: orm, aoMapIntensity: 0.8, roughness: 1, metalness: 1, ...opts });
  for (const t of [m.aoMap]) t.channel = 0;
  m.userData.realista = true;
  return m;
}

export function lienzo(w, h, dibuja) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  dibuja(c.getContext('2d'), w, h);
  return c;
}

/** Lona o tela: trama visible de cerca y luz del sol que la atraviesa. */
export function materialTela({ color = 0xffffff, paso = 0.45 } = {}) {
  const trama = lienzo(128, 128, (g, w) => {
    g.fillStyle = '#777'; g.fillRect(0, 0, w, w);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const v = (x + y) % 2; g.fillStyle = v ? '#c4c4c4' : '#8e8e8e'; g.fillRect(x * 4 + (v ? 0 : 0.6), y * 4 + (v ? 0.6 : 0), v ? 4 : 2.8, v ? 2.8 : 4); }
  });
  const mancha = lienzo(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.globalAlpha = 0.22; g.globalCompositeOperation = 'multiply'; g.drawImage(ruidoCanvas(256, [[4, 0.5], [16, 0.3], [64, 0.2]], 21), 0, 0); });
  const map = texturaCanvas(mancha, { srgb: true }), bump = texturaCanvas(trama);
  bump.repeat.set(14, 14);
  const m = new THREE.MeshStandardMaterial({ color, map, bumpMap: bump, bumpScale: paso, roughness: 0.92, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      reflectedLight.directDiffuse += BRDF_Lambert(diffuseColor.rgb * diffuseColor.rgb) * directionalLights[0].color * max(0.0, dot(-normal, directionalLights[0].direction)) * 0.5;
      #endif`);
  };
  m.customProgramCacheKey = () => 'tela';
  m.userData.realista = true;
  return m;
}

// Atlas de prensa: [x, y, w, h] en fracciones del lienzo (y desde arriba)
export const PRENSA = { diario: [0, 0, 0.5, 0.68], rotulo: [0, 0.7, 1, 0.12], canto: [0, 0.84, 0.5, 0.03], revista: (i) => [0.5 + (i % 4) * 0.125, Math.floor(i / 4) * 0.17, 0.125, 0.17] };

export function materialPrensa() {
  const L = 1024, r = seeded(33);
  const c = lienzo(L, L, (g) => {
    const px = ([x, y, w, h]) => [x * L, y * L, w * L, h * L];
    const texto = (x, y, w, n, a = 3, s = 6) => { for (let i = 0; i < n; i++) { let k = x; while (k < x + w - 6) { const p = 4 + r() * 14, f = Math.min(p, x + w - k); g.fillRect(k, y + i * s, f, a); k += f + 3; } } };
    g.fillStyle = '#ddd8ca'; g.fillRect(0, 0, L, L);
    { const [x, y, w, h] = px(PRENSA.diario);
      g.fillStyle = '#e0dccf'; g.fillRect(x, y, w, h);
      g.fillStyle = '#1b1b1b'; g.textAlign = 'center'; g.font = '700 64px Georgia, serif'; g.fillText('El Palomar', x + w / 2, y + 70);
      g.fillRect(x + 18, y + 86, w - 36, 3); g.font = '18px Georgia, serif'; g.fillText('Diario de cornisas, plazas y migas', x + w / 2, y + 108); g.fillRect(x + 18, y + 118, w - 36, 1.5);
      g.font = '700 38px Georgia, serif'; g.fillText('Cae la cosecha de churros', x + w / 2, y + 164);
      g.fillStyle = '#6d6a64'; g.fillRect(x + 24, y + 188, 280, 190); g.fillStyle = '#9b978f'; g.fillRect(x + 24, y + 188, 280, 90); g.fillStyle = '#3e3c39'; for (let i = 0; i < 7; i++) g.fillRect(x + 30 + i * 39, y + 250 - r() * 40, 30, 100);
      g.fillStyle = '#4a4843'; texto(x + 24, y + 394, 280, 46); texto(x + 322, y + 188, 166, 80); }
    const T = ['Nido', 'Vuelo', 'Miga', 'Pluma', 'Tejas', 'Zureo', 'Plaza', 'Alero', 'Ala', 'Balcón', 'Ronda', 'Corral', 'Cielo', 'Pico', 'Arrullo', 'Siesta'];
    T.forEach((t, i) => {
      const [x, y, w, h] = px(PRENSA.revista(i)), hue = r() * 360;
      const d = g.createLinearGradient(0, y, 0, y + h); d.addColorStop(0, `hsl(${hue},45%,${40 + r() * 35}%)`); d.addColorStop(1, `hsl(${hue + 40},40%,${18 + r() * 40}%)`);
      g.fillStyle = d; g.fillRect(x, y, w, h);
      g.fillStyle = `hsla(${hue + 180},35%,65%,.8)`; g.beginPath(); g.ellipse(x + w * (0.35 + r() * 0.3), y + h * 0.65, w * 0.25, h * 0.27, r(), 0, 7); g.fill();
      g.fillStyle = r() < 0.5 ? '#fff' : '#ffe36a'; g.textAlign = 'center'; g.font = '800 34px Arial, sans-serif'; g.fillText(t, x + w / 2, y + 36, w - 10);
      g.fillStyle = 'rgba(255,255,255,.85)'; texto(x + 8, y + h * 0.5, w * 0.4, 5, 4, 9);
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    });
    { const [x, y, w, h] = px(PRENSA.rotulo); g.fillStyle = '#17352a'; g.fillRect(x, y, w, h); g.strokeStyle = '#c9a94f'; g.lineWidth = 5; g.strokeRect(x + 10, y + 10, w - 20, h - 20); g.fillStyle = '#dcc06a'; g.font = '700 78px Georgia, serif'; g.textAlign = 'center'; g.fillText('PRENSA · REVISTAS', x + w / 2, y + h * 0.7); }
    { const [x, y, w, h] = px(PRENSA.canto); for (let i = 0; i < h; i += 2) { g.fillStyle = i % 4 ? '#c9c4b6' : '#a8a294'; g.fillRect(x, y + i, w, 1.4); } }
  });
  const m = new THREE.MeshStandardMaterial({ map: texturaCanvas(c, { srgb: true, repetir: false }), roughness: 0.75 });
  m.userData.realista = true;
  return m;
}

/** Lleva las uv 0-1 de una geometría a una zona del atlas de prensa. */
export function enPrensa(geo, [x, y, w, h]) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, x + Math.min(1, Math.max(0, uv.getX(i))) * w, 1 - (y + (1 - Math.min(1, Math.max(0, uv.getY(i)))) * h));
  return geo;
}

export function materialSolar() {
  const c = lienzo(384, 640, (g, w, h) => {
    const r = seeded(5); g.fillStyle = '#c3cad0'; g.fillRect(0, 0, w, h);
    const s = 64;
    for (let y = 0; y < 10; y++) for (let x = 0; x < 6; x++) {
      const l = 11 + r() * 5, d = g.createLinearGradient(x * s, y * s, x * s + s, y * s + s); d.addColorStop(0, `hsl(${218 + r() * 8},52%,${l + 4}%)`); d.addColorStop(1, `hsl(${222 + r() * 8},55%,${l}%)`);
      g.fillStyle = d; g.beginPath(); const a = x * s + 1.5, b = y * s + 1.5, k = s - 3, e = 9; g.moveTo(a + e, b); g.lineTo(a + k - e, b); g.lineTo(a + k, b + e); g.lineTo(a + k, b + k - e); g.lineTo(a + k - e, b + k); g.lineTo(a + e, b + k); g.lineTo(a, b + k - e); g.lineTo(a, b + e); g.fill();
      g.fillStyle = 'rgba(190,200,210,.8)'; for (const t of [0.25, 0.5, 0.75]) g.fillRect(x * s + s * t - 0.8, b, 1.6, k);
      g.fillStyle = 'rgba(150,165,190,.13)'; for (let i = 0; i < 16; i++) g.fillRect(a, b + i * 4, k, 0.8);
    }
  });
  const m = new THREE.MeshStandardMaterial({ map: texturaCanvas(c, { srgb: true, repetir: false }), roughness: 0.09, metalness: 0.35 });
  m.userData.realista = true;
  return m;
}
