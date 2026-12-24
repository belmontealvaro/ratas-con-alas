// Material único de toda la vegetación: tarjetas de hoja (atlas con alfa) y madera/barro/tierra
// (capas) en una misma malla, para gastar una sola llamada de dibujo por planta.
// Añade: viento en vértices, luz a través de la hoja, normales suaves de copa y alfa corregido por mipmap.
import * as THREE from 'three';

const BASE = 'assets/vegetacion/', NUM_CAPAS = 5;
const CLARO = 1.45;   // aclarado de las hojas: las fotos horneadas ya llevan su sombra propia
const DESPEJE = [0.22, 0.42];   // m alrededor de la línea cámara-paloma: hojas invisibles / enteras
export const uni = { uT: { value: 0 }, uJugador: { value: new THREE.Vector4() }, uViento: { value: 1 } };

const cargar = (url) => new THREE.TextureLoader().loadAsync(BASE + url);

function preparaHojas(t, srgb, aniso) {
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** Tira vertical de imágenes cuadradas → textura de capas. */
function enCapas(img, lado, srgb, aniso) {
  const c = document.createElement('canvas'); c.width = lado; c.height = lado * NUM_CAPAS;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
  const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer), lado, lado, NUM_CAPAS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter;
  return preparaHojas(t, srgb, aniso), t.needsUpdate = true, t;
}

const VERT_CAB = `
attribute vec4 aDat;                       // capa (-1 = hoja), flexión, fase, translucidez
varying vec2 vUvH; varying float vCapa; varying float vTr;
uniform float uT, uViento;
#ifdef USE_INSTANCING
attribute vec4 aInst;                      // estiramiento de copa, tono, fase, cuánto varía el tono
#endif
#ifdef CESPED
uniform vec3 uCes;                         // centro xz y lado de la rejilla que sigue a la cámara
uniform vec4 uDentro; uniform vec4 uFuera[N_FUERA];
vec2 dCes;
#endif
vec3 mecer(vec3 p){
#ifdef USE_INSTANCING
  p.y = p.y > 2.9 ? 2.9 + (p.y - 2.9) * aInst.x : p.y;
  vec2 o = instanceMatrix[3].xz; float f = aDat.z + aInst.z;
 #ifdef CESPED
  dCes = floor((uCes.xy - o) / uCes.z + .5) * uCes.z; o += dCes;
  float borde = 1e3;
  vec2 a = o - uDentro.xy, b = uDentro.zw - o; borde = min(min(a.x, a.y), min(b.x, b.y));
  for (int i = 0; i < N_FUERA; i++) { vec2 q = max(uFuera[i].xy - o, o - uFuera[i].zw); borde = min(borde, max(q.x, q.y)); }
  float lejos = distance(o, uCes.xy) / (uCes.z * .5);
  float calva = sin(o.x * .83 + sin(o.y * .61) * 1.7) * sin(o.y * .74 + sin(o.x * .47) * 1.9);
  float k = smoothstep(0., .25 + aInst.y * .5, borde) * (1. - smoothstep(.72, .98, lejos + aInst.y * .1)) * (.86 + .22 * calva);
  p *= k < .12 ? 0. : k;
 #endif
#else
  vec2 o = vec2(0.); float f = aDat.z;
#endif
  float r = .55 + .45 * sin(uT * .37 + o.x * .06 + o.y * .045);
  float s = sin(uT * 1.15 + o.x * .3 + o.y * .23 + f * .6) + .5 * sin(uT * 2.3 + f * 2.1);
  float h = sin(uT * 5.1 + f * 6.3 + p.y * 3.);
  p.xz += uViento * aDat.y * r * (vec2(.8, .6) * (s * .5 + .35) + vec2(h, -h) * .22);
  p.y -= uViento * aDat.y * r * abs(h) * .12;
  return p;
}`;

const FRAG_CAB = `
varying vec2 vUvH; varying float vCapa; varying float vTr;
uniform sampler2D tHoja;
const vec2 TAM = vec2(TAM_X, TAM_Y);
float alfaHoja(float a){                   // compensa que los mipmaps «adelgacen» las hojas
  vec2 dx = dFdx(vUvH) * TAM, dy = dFdy(vUvH) * TAM;
  return a * (1. + max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)))) * .28);
}`;

// Las hojas que se cruzan entre la cámara y la paloma (o rozan la cámara) se aclaran:
// posarse dentro de una copa no deja al jugador a ciegas. uJugador.w = 0 lo apaga.
const FRAG_DESPEJA = `
uniform vec4 uJugador;
float despeja(vec3 p) {
  vec3 j = (viewMatrix * vec4(uJugador.xyz, 1.)).xyz;
  float t = dot(p, j) / max(dot(j, j), 1e-3);
  float tapa = (1. - smoothstep(DESPEJE_A, DESPEJE_B, length(p - j * t))) * step(0., t) * (1. - smoothstep(.9, 1.02, t));
  return 1. - uJugador.w * max(tapa, 1. - smoothstep(.3, .55, length(p)));
}`;

function parchear(m, texs, extra) {
  m.defines = { ...m.defines, TAM_X: texs.hojas.image.width.toFixed(1), TAM_Y: texs.hojas.image.height.toFixed(1), CLARO: CLARO.toFixed(2), DESPEJE_A: DESPEJE[0].toFixed(2), DESPEJE_B: DESPEJE[1].toFixed(2), ...extra?.defines };
  const profundidad = !!m.isMeshDepthMaterial;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, extra?.uniforms, { tHoja: { value: texs.hojas } }, profundidad ? {} : { tHojaN: { value: texs.hojasN }, tCapa: { value: texs.capas }, tCapaN: { value: texs.capasN } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_CAB)
      .replace('#include <begin_vertex>', 'vec3 transformed = mecer(position); vUvH = uv; vCapa = aDat.x; vTr = aDat.w;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING\n vColor.rgb *= mix(vec3(1.), vec3(.82 + aInst.y * .36) * vec3(.92 + fract(aInst.y * 7.3) * .2, 1., 1.), aInst.w);\n#endif');
    if (extra?.defines?.CESPED !== undefined) s.vertexShader = s.vertexShader
      .replace('#include <project_vertex>', 'vec4 mvPosition = instanceMatrix * vec4(transformed, 1.); mvPosition.xz += dCes; mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;')
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = instanceMatrix * vec4(transformed, 1.); worldPosition.xz += dCes; worldPosition = modelMatrix * worldPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_CAB);
    if (profundidad) {
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'if (vCapa < -.5 && alfaHoja(texture2D(tHoja, vUvH).a) < .45) discard;');
      return;
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', `
        bool hoja = vCapa < -.5; vec3 capaN = vec3(.5);
        vec2 gx = dFdx(vUvH), gy = dFdy(vUvH);
       #ifdef CESPED
        { vec4 t = texture2D(tHoja, vUvH); if (alfaHoja(t.a) < .45) discard; diffuseColor.rgb *= t.rgb * CLARO; }
       #else
        if (hoja) { vec4 t = textureGrad(tHoja, vUvH, gx, gy); float a = alfaHoja(t.a); a = saturate((a - .5) / max(fwidth(a), 1e-3) + .5) * despeja(-vViewPosition); if (a < .02) discard; diffuseColor.a = a; diffuseColor.rgb *= t.rgb * CLARO; capaN = textureGrad(tHojaN, vUvH, gx, gy).xyz; }
        else { vec3 c = vec3(vUvH, floor(vCapa + .5)); diffuseColor.rgb *= textureGrad(tCapa, c, gx, gy).rgb; capaN = textureGrad(tCapaN, c, gx, gy).xyz; }
       #endif`)
      .replace('#include <common>', '#include <common>\n' + FRAG_DESPEJA + '\nuniform sampler2D tHojaN; uniform mediump sampler2DArray tCapa, tCapaN;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = hoja ? roughness : clamp(capaN.b, .35, 1.);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <normal_fragment_maps>', `#ifndef CESPED
        { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
          float d = gx.x * gy.y - gx.y * gy.x; float sg = d < 0. ? -1. : 1.;
          vec3 T = (q0 * gy.y - q1 * gx.y) * sg, B = (q1 * gx.x - q0 * gy.x) * sg;
          T /= max(length(T), 1e-9); B /= max(length(B), 1e-9);
          vec2 n = capaN.xy * 2. - 1.;
          normal = normalize(normal + (T * n.x + B * n.y) * (hoja ? .85 : 1.1)); }
       #endif`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif (hoja) { material.specularColor *= .4; material.specularF90 = .25; }')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nif (hoja) reflectedLight.indirectDiffuse *= 1.5;')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        void RE_Direct_Hoja(const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 Nc, const in PhysicalMaterial material, inout ReflectedLight r) {
          RE_Direct_Physical(L, P, N, V, Nc, material, r);
          if (vTr > .01) {
            float detras = saturate(-dot(N, L.direction) * .7 + .3);
            float contra = pow(saturate(dot(-V, L.direction)), 5.);
            r.directDiffuse += L.color * BRDF_Lambert(material.diffuseColor * vec3(1.35, 1.5, .55)) * vTr * (detras * .75 + contra * 1.2);
          } }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Hoja`);
  };
  m.customProgramCacheKey = () => 'vegetacion' + JSON.stringify(m.defines);
  m.userData.realista = true;
  return m;
}

export async function crearMateriales(Q) {
  const grande = Q.texturas >= 2048, aniso = grande ? 8 : 4, lado = grande ? 1024 : 512;
  const [h, hn, c, cn] = await Promise.all([cargar(grande ? 'hojas_2k.webp' : 'hojas_1k.webp'), cargar('hojas_n.jpg'), cargar('capas.webp'), cargar('capas_n.jpg')]);
  const texs = { hojas: preparaHojas(h, true, aniso), hojasN: preparaHojas(hn, false, 2), capas: enCapas(c.image, lado, true, aniso), capasN: enCapas(cn.image, lado, false, 2) };
  const crear = (extra) => parchear(new THREE.MeshStandardMaterial({ roughness: 0.62, vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: !extra }), texs, extra);
  const sombra = parchear(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), texs);
  return { planta: crear(), sombra, cesped: (uniforms, nFuera) => crear({ uniforms, defines: { CESPED: 1, N_FUERA: nFuera } }) };
}
