// Rótulos con volumen: cajón de chapa con el texto en un atlas común (comercios),
// y letras corpóreas hechas de varias capas recortadas (edificios).
import * as THREE from 'three';
import { TEX, canvasTexture } from '../../core/utils.js';

const FILA = 96, ANCHO = 1024, VUELO = 0.12, CAPAS = 5, GRUESO = 0.012;

function escribir(g, texto, W, H, y, color, fuente) {
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = fuente;
  g.fillText(texto, W / 2, y + H * 0.54, W * 0.92);
}

function material(map, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0, roughness: 0.42, ...extra });
  m.userData.realista = true;
  return m;
}

/** Cajones de los comercios: un solo material y una sola malla. */
export function cajones(obra, root, windowMats) {
  const L = obra.rotulos;
  if (!L.length) return;
  const unicos = [...new Map(L.map((r) => [r.texto + r.fondo, r])).values()], fila = new Map(unicos.map((r, i) => [r.texto + r.fondo, i]));
  const N = unicos.length, map = canvasTexture(ANCHO, FILA * N, (g) => unicos.forEach((r, i) => {
    const y = i * FILA;
    g.fillStyle = r.fondo; g.fillRect(0, y, ANCHO, FILA);
    g.strokeStyle = 'rgba(240,225,190,.65)'; g.lineWidth = 3; g.strokeRect(10, y + 10, ANCHO - 20, FILA - 20);
    escribir(g, r.texto, ANCHO, FILA, y, '#f3ead8', `bold ${FILA * 0.56}px Georgia, serif`);
  }), { scale: 1 });
  const pos = [], uv = [], nor = [], p = new THREE.Vector3(), z = new THREE.Vector3();
  obra.zona('rotulos');
  for (const r of L) {
    const i = fila.get(r.texto + r.fondo), v1 = 1 - i / N, v0 = 1 - (i + 1) / N, a = r.w / 2, b = r.h / 2;
    obra.detalle.caja(r.M, r.w + 0.05, r.h + 0.05, VUELO, 0, 0, VUELO / 2, new THREE.Color(r.fondo).multiplyScalar(0.6), 'eoabf');
    for (const s of [-0.3, 0.3]) {      // focos de brazo
      obra.detalle.tubo(r.M, [[s * r.w, b, 0.03], [s * r.w, b + 0.12, 0.1], [s * r.w, b + 0.12, 0.2]], 0.008, '#26282a', 4);
      obra.detalle.caja(r.M, 0.13, 0.035, 0.06, s * r.w, b + 0.1, 0.21, '#26282a', 'eoabfd');
    }
    z.set(0, 0, 1).transformDirection(r.M);
    for (const [x, y, u, v] of [[-a, -b, 0, v0], [a, -b, 1, v0], [a, b, 1, v1], [-a, -b, 0, v0], [a, b, 1, v1], [-a, b, 0, v1]]) {
      pos.push(...p.set(x, y, VUELO + 0.003).applyMatrix4(r.M).toArray()); uv.push(u, v); nor.push(z.x, z.y, z.z);
    }
  }
  const geo = new THREE.BufferGeometry(), F = (l, n) => new THREE.Float32BufferAttribute(l, n);
  geo.setAttribute('position', F(pos, 3)); geo.setAttribute('normal', F(nor, 3)); geo.setAttribute('uv', F(uv, 2));
  const m = material(map, { emissive: 0xffd9a0 });
  windowMats.push(m);
  const malla = new THREE.Mesh(geo, m);
  malla.userData.dynamic = true; malla.receiveShadow = true;
  root.add(malla);
  obra.rotulos = [];
}

/** Rótulo de edificio. Sin fondo: letras corpóreas; con fondo: panel de chapa con canto. */
export function rotuloEdificio(obra, M, texto, w, h, { fondo = null, color = '#ffffff' } = {}) {
  const W = 1024, H = Math.round((1024 * h) / w), fuente = `800 ${Math.round(H * 0.72)}px Nunito, Arial, sans-serif`;
  const map = canvasTexture(W, H, (g) => {
    if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, W, H); }
    escribir(g, texto, W, H, 0, color, fuente);
  }, { scale: Math.min(2, TEX.scale) });
  const frente = material(map, fondo ? {} : { transparent: false, alphaTest: 0.5 }), g = new THREE.PlaneGeometry(w, h), mallas = [];
  const capa = (z, m) => { const k = new THREE.Mesh(g, m); k.applyMatrix4(M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, z))); mallas.push(k); };
  if (fondo) { obra.detalle.caja(M, w + 0.06, h + 0.06, 0.09, 0, 0, 0.045, '#5a5f64', 'eoabf'); capa(0.094, frente); }
  else {
    const canto = new THREE.MeshStandardMaterial({ map, color: 0x8f9498, alphaTest: 0.5, roughness: 0.5 });
    canto.userData.realista = true;
    for (let i = 0; i < CAPAS; i++) capa(0.02 + i * GRUESO * (h / 0.8), canto);
    capa(0.02 + CAPAS * GRUESO * (h / 0.8), frente);
  }
  return { mallas, frente };
}
