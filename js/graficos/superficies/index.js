// Superficies realistas: suelos, paredes, piedra, madera, metal y agua con
// fotos CC0 proyectadas en metros de mundo.  G.superficies = { aplicar, material, vestir }
import * as THREE from 'three';
import { TEX } from '../../core/utils.js';
import { MAPA } from '../../world/layout.js';
import { CATALOGO } from './catalogo.js';
import { MEDIAS } from './medias.js';
import { VERT_CAB, VERT_FIN, FRAG_CAB, FRAG_CUERPO, AGUA_CAB, AGUA_CUERPO, GOTA } from './glsl.js';

const RUTA = new URL('../../../assets/superficies/', import.meta.url).href;
const EJES = { x: 0, y: 1, z: 2 };
const SOLO_DE = {        // fotos que solo necesita un mapa: en el otro se cargan si alguien las pide
  residencia: ['acera', 'losas', 'galeria', 'barro', 'cesped', 'albero', 'teja', 'marmol'],
  plaza: ['adoquin', 'silleria', 'tablas', 'acera', 'teja', 'albero'],
};
const COMUNES = ['asfalto', 'cemento', 'grava', 'estuco', 'revoco', 'piedra', 'arcilla', 'madera', 'metal', 'gresite'];
const tiempo = { value: 0 };

export async function preparar(Q) {
  const lado = Q.texturas || 1024, texturas = new Map(), esperas = [];
  const lin = (hex) => new THREE.Color(hex);

  // Textura que se rellena sola cuando llega la imagen (reducida si el nivel lo pide)
  function textura(archivo, srgb = false, tope = lado) {
    if (texturas.has(archivo)) return texturas.get(archivo);
    const t = new THREE.Texture();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = Math.min(8, TEX.anisotropy);
    t.flipY = false;                                    // ImageBitmap no admite girarla al subirla
    texturas.set(archivo, t);
    esperas.push(cargar(archivo, tope).then((img) => { t.image = img; t.needsUpdate = true; }));
    return t;
  }

  const foto = (n) => ({ c: textura(n + '_c.webp', true), n: textura(n + '_n.jpg') });

  /** Convierte un material estándar en la superficie pedida, en su sitio. */
  function vestir(m, nombre, extra = {}) {
    const s = { ...CATALOGO[nombre], ...extra };
    if (!CATALOGO[nombre]) { console.warn(`[Superficies] no existe «${nombre}»`); return m; }
    m.userData.superficie = nombre; m.userData.vestido = true;
    if (s.agua) return vestirAgua(m, s);
    const f = foto(s.foto), media = MEDIAS[s.foto], g = new THREE.Vector3(1, 1, 1);
    if (!s.dibujo) m.map = null;
    m.bumpMap = null;
    if (s.propio) m.color.set(0xffffff);
    const base = lin(s.propio ? (s.tinte ?? 0xffffff) : (s.base ?? 0xffffff));
    g.set(base.r, base.g, base.b);
    if (!s.propio) g.divide(new THREE.Vector3(...media));
    m.roughness = m.metalness > 0.3 ? Math.min(1, m.roughness * 1.5) : 1;
    const D = m.defines = { ...m.defines };
    if (s.proy === 'suelo') D.SUP_SUELO = ''; else if (s.proy === 'faldon') { D.SUP_FALDON = ''; m.flatShading = false; }
    if (s.azar) D.SUP_AZAR = '';
    if (s.desgaste) D.SUP_DESGASTE = '';
    if (s.patina) D.SUP_PATINA = '';
    if (s.local) D.SUP_LOCAL = '';
    if (s.sumergido) D.SUP_SUMERGIDO = '';
    const bajo = lin(s.bajo ?? 0x808080);
    const U = {
      uFoto: { value: f.c }, uRelieve: { value: f.n }, uRuido: { value: textura('ruido.png') },
      uEscala: { value: 1 / s.tam }, uFuerza: { value: s.relieve ?? 1 }, uRug: { value: s.rugosidad ?? 1 },
      uVar: { value: s.var ?? 0.2 }, uVeta: { value: EJES[s.veta] ?? 1 }, uSuciedad: { value: s.suciedad ?? 0 }, uDesgaste: { value: s.desgaste ?? 0 },
      uOrigen: { value: new THREE.Vector2(...(s.origen || [0, 0])) }, uGanancia: { value: g }, uMedia: { value: new THREE.Vector3(...media) },
      uJuntas: { value: new THREE.Vector3(...(s.juntas || [1, 1, 0])) }, uBajo: { value: new THREE.Vector3(bajo.r, bajo.g, bajo.b) },
    };
    if (s.sumergido) { U.uOndas = { value: textura('ondas.jpg') }; U.uTiempo = tiempo; }
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_CAB).replace('#include <project_vertex>', VERT_FIN);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', FRAG_CAB).replace('#include <normal_fragment_maps>', FRAG_CUERPO);
    };
    m.customProgramCacheKey = () => 'superficie';       // las variantes las distinguen los defines
    m.needsUpdate = true;
    return m;
  }

  function vestirAgua(m, s) {
    m.color.set(s.color ?? 0x1d5a63); m.map = null;
    m.transparent = true; m.opacity = s.opacidad ?? 0.42; m.roughness = 0.06; m.metalness = 0; m.depthWrite = false;
    const U = { uOndas: { value: textura('ondas.jpg') }, uTiempo: tiempo, uAnillo: { value: new THREE.Vector3(...(s.anillo || [0, 0, 0])) } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_CAB).replace('#include <project_vertex>', VERT_FIN);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', AGUA_CAB).replace('#include <normal_fragment_maps>', AGUA_CUERPO);
    };
    m.customProgramCacheKey = () => 'agua';
    m.needsUpdate = true;
    return m;
  }

  /** Material nuevo (y compartido) de una superficie. opciones: color, metalness, side… y cualquier dato del catálogo. */
  const hechos = new Map();
  const DE_THREE = ['color', 'metalness', 'side', 'emissive', 'flatShading', 'transparent', 'opacity', 'map'];
  function material(nombre, opciones = {}) {
    const clave = opciones.map ? null : nombre + JSON.stringify(opciones);
    if (clave && hechos.has(clave)) return hechos.get(clave);
    const p = {}, extra = {};
    for (const [k, v] of Object.entries(opciones)) (DE_THREE.includes(k) ? p : extra)[k] = v;
    if (nombre === 'madera' && !extra.veta) extra.veta = 'y';
    const m = vestir(new THREE.MeshStandardMaterial(p), nombre, extra);
    if (clave) hechos.set(clave, m);
    return m;
  }

  /** Gotas de agua (PointsMaterial) redondas y translúcidas. */
  function gotas(m, tam = 1) {
    m.size *= tam; m.color.set(0xe8f3f6); m.opacity = 0.6;
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_particle_fragment>', GOTA); };
    m.customProgramCacheKey = () => 'gota';
    return m;
  }

  /** Recorre el escenario recién construido y viste todo lo que lleve userData.superficie. */
  function aplicar(world) {
    const variantes = new Map(), caja = new THREE.Box3(), tam = new THREE.Vector3();
    world.root.updateMatrixWorld(true);
    world.root.traverse((o) => {
      const m = o.material;
      if (!o.isMesh || Array.isArray(m) || !m.isMeshStandardMaterial || m.userData.realista) return;
      const n = m.userData.superficie;
      if (!n || !CATALOGO[n]) return;
      if (CATALOGO[n].veta === 'auto') { if (!m.userData.veta) o.material = conVeta(o, m, n, variantes, caja, tam); return; }
      if (!m.userData.vestido) vestir(m, n, m.userData.opciones);
    });
    world.updaters.push((dt) => { tiempo.value = (tiempo.value + dt) % 1000; });
  }

  // La madera necesita saber hacia dónde va la pieza: una variante por eje
  function conVeta(o, m, n, variantes, caja, tam) {
    if (m.userData.vestido) return m;
    caja.setFromObject(o).getSize(tam);
    const veta = tam.x >= tam.y && tam.x >= tam.z ? 'x' : tam.y >= tam.z ? 'y' : 'z', clave = m.uuid + veta;
    if (!variantes.has(clave)) {
      const v = m.clone(); v.userData = { ...m.userData, veta };
      variantes.set(clave, vestir(v, n, { ...m.userData.opciones, veta }));
    }
    return variantes.get(clave);
  }

  for (const n of [...COMUNES, ...(SOLO_DE[MAPA.id] || [])]) foto(n);
  textura('ruido.png'); textura('ondas.jpg');
  await Promise.all(esperas);
  return { aplicar, material, vestir, gotas, catalogo: CATALOGO };
}

async function cargar(archivo, tope) {
  const r = await fetch(RUTA + archivo);
  if (!r.ok) throw new Error(`${archivo}: ${r.status}`);
  const b = await r.blob(), op = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
  const img = await createImageBitmap(b, op);
  // «tope» es el lado de las fotos grandes (2048): en Alto se reducen a la mitad
  if (img.width <= tope) return img;
  const chica = await createImageBitmap(img, { ...op, resizeWidth: tope, resizeHeight: tope, resizeQuality: 'high' });
  img.close(); return chica;
}
