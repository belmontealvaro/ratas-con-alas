// Carga los avatares (GLB con dos niveles de detalle que comparten vértices) y crea sus materiales.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AVATARES } from './datos.js';

const BASE = new URL('../../../assets/persona/', import.meta.url).href;

export async function cargarAvatares(Q) {
  const suf = Q.texturas >= 2048 ? '' : '_m';
  const gltf = new GLTFLoader(), tex = new THREE.TextureLoader(), avatares = {};
  await Promise.all(Object.entries(AVATARES).map(async ([id, datos]) => {
    const [g, color, normal] = await Promise.all([
      gltf.loadAsync(`${BASE}${id}.glb`), tex.loadAsync(`${BASE}${id}_color${suf}.webp`), tex.loadAsync(`${BASE}${id}_normal${suf}.webp`)]);
    color.colorSpace = THREE.SRGBColorSpace;
    for (const t of [color, normal]) { t.flipY = false; t.anisotropy = Q.modelos > 1 ? 8 : 4; }
    const lods = [];
    let raiz, esqueleto;
    g.scene.traverse((o) => {
      if (o.isSkinnedMesh) { lods[o.name === 'lod0' ? 0 : 1] = o.geometry; esqueleto = o.skeleton; }
      if (o.isBone && !o.parent.isBone) raiz = o;
    });
    avatares[id] = { id, ...datos, lods, raiz, nombres: esqueleto.bones.map((b) => b.name), inversas: esqueleto.boneInverses, alto: coronilla(lods[0].attributes.position), color, normal, materiales: new Map() };
  }));
  return avatares;
}

// Altura del pelo justo encima del centro de la cabeza (sin contar moños ni coletas)
function coronilla(p) {
  let y = 0;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 0.045 && Math.abs(p.getZ(i) - 0.02) < 0.05) y = Math.max(y, p.getY(i));
  return y;
}

// El mapa normal guarda XY; en B va la máscara de la prenda teñible. El atlas: cuerpo a la izquierda, cabeza arriba a la derecha.
const CABECERA = /* glsl */`
uniform vec3 uTinte; uniform float uLum;
float pHaz(vec2 a, vec2 b, vec2 p) { vec2 s = step(a, p) * step(p, b); return s.x * s.y; }
`;
const COLOR = /* glsl */`#include <map_fragment>
float pCuerpo = step(vMapUv.x, 0.5);
vec3 pN = texture2D(normalMap, vNormalMapUv).xyz;
#ifdef TENIDA
  float pLuz = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) / uLum;
  diffuseColor.rgb = mix(diffuseColor.rgb, uTinte * pLuz, pN.z * pCuerpo);
#endif
`;
const RUGOSO = /* glsl */`
float pOjo = pHaz(vec2(0.6, 0.43), vec2(0.665, 0.5), vMapUv);
float roughnessFactor = mix(mix(0.56, 0.86, pCuerpo), 0.12, pOjo);
`;
const NORMAL = /* glsl */`
vec3 mapN = vec3(pN.xy * 2.0 - 1.0, 0.0);
mapN.xy *= normalScale;
float pAncho = mix(1.0, 0.5, pCuerpo);
mapN.z = sqrt(max(0.05, 1.0 - mapN.x * mapN.x * pAncho * pAncho - mapN.y * mapN.y));
normal = normalize(tbn * mapN);
`;

export function material(av, tinte) {
  if (!av.materiales.has(tinte)) {
    const m = new THREE.MeshStandardMaterial({ map: av.color, normalMap: av.normal, alphaTest: 0.42, metalness: 0 });
    m.normalScale.y = -1;                          // UV de glTF (v hacia abajo) sin tangentes
    const u = { uTinte: { value: new THREE.Color(tinte ?? 0xffffff) }, uLum: { value: av.lum || 1 } };
    if (tinte !== null) m.defines.TENIDA = '';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${CABECERA}`)
        .replace('#include <map_fragment>', COLOR).replace('#include <roughnessmap_fragment>', RUGOSO)
        .replace('#include <normal_fragment_maps>', NORMAL);
    };
    m.customProgramCacheKey = () => 'persona';
    av.materiales.set(tinte, m);
  }
  return av.materiales.get(tinte);
}
