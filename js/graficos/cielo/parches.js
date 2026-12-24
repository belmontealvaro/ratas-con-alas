// Cambia los trozos comunes de sombreador de three ANTES de compilar nada: así
// niebla, sombras en cascada, luz bajo techo y suelo mojado llegan a todos los
// materiales sin tocar ninguno (y respetando sus onBeforeCompile).
//   luz direccional 0 = sol/luna con sombra cercana · 1 = solo su sombra lejana
//   2 = su hueco de «mapa de sombra» lleva el mapa de alturas (ver alturas.js)
import * as THREE from 'three';
import { LUZ } from './ajustes.js';

// Uniforme global compartido por referencia entre todos los materiales:
//  0 sol xyz, densidad de niebla · 1 niebla lejos del sol, mojado
//  2 niebla hacia el sol, tiempo  · 3 luz rebotada bajo techo, lluvia
//  4 brillo de lo que no recibe luz (mira, corazones, gotas), fuerza y deriva xz de la sombra de las nubes
export const DATOS = new Float32Array(20);
export const EXTENSION = 260;   // metros que cubre el mapa de alturas

const PARS = /* glsl */`
uniform vec4 cieloU[5];
`;
const NIEBLA = /* glsl */`
#ifdef USE_FOG
 if (cieloU[0].w > 0.0) {
  float nbD = length(vCieloPos);
  vec3 nbDir = (vCieloPos * mat3(viewMatrix)) / max(nbD, 1e-4);
  float nbF = 1.0 - exp(-nbD * cieloU[0].w * mix(1.0, 0.55, clamp(nbDir.y * 2.0, 0.0, 1.0)));
  nbF = max(nbF, smoothstep(fogNear, fogFar, nbD));
  float nbS = pow(0.5 + 0.5 * dot(normalize(nbDir.xz + 1e-5), normalize(cieloU[0].xz + 1e-5)), 3.0);
  vec4 nbC = vec4(mix(cieloU[1].rgb, cieloU[2].rgb, nbS), 1.0);
  #ifdef TONE_MAPPING
   nbC.rgb = toneMapping(nbC.rgb);
  #endif
  nbC = linearToOutputTexel(nbC);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, nbC.rgb, nbF);
 } else gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth));
#endif
`;

const LUCES_PARS = /* glsl */`
float cieloAzar(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cieloRuido(vec2 p) {
 vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
 return mix(mix(cieloAzar(i), cieloAzar(i + vec2(1, 0)), f.x), mix(cieloAzar(i + vec2(0, 1)), cieloAzar(i + vec2(1, 1)), f.x), f.y);
}
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 2
 #define CIELO_ALTURAS
 vec4 cieloAlturas(vec2 xz) { return texture2D(directionalShadowMap[2], vec2(xz.x, -xz.y) / ${EXTENSION.toFixed(1)} + 0.5); }
 // Parte de cielo que se ve desde un punto: 1 al raso, 0 bajo techo (suave)
 float cieloVisible(vec3 p, vec3 n) {
  vec3 h = cieloAlturas(p.xz + n.xz * 0.9).rgb;
  float d = h.r - (p.y + 0.5 + 0.4 * max(n.y, 0.0)), v = h.g * h.g + 0.02;
  return d <= 0.0 ? 1.0 : v / (v + d * d);
 }
 // Sombra blanda de los cúmulos que pasan, llevada hasta cada punto en la dirección del sol
 float sombraNubes() {
  if (cieloU[4].y <= 0.0) return 1.0;
  vec3 p = cameraPosition - vViewPosition * mat3(viewMatrix);
  vec2 q = (p.xz - cieloU[0].xz * p.y / max(cieloU[0].y, 0.2) + cieloU[4].zw) / ${LUZ.nubeMetros.toFixed(1)};
  return 1.0 - cieloU[4].y * smoothstep(0.52, 0.72, cieloRuido(q) * 0.75 + cieloRuido(q * 2.7) * 0.25);
 }
 float sombraSol() {
  vec3 c = vDirectionalShadowCoord[0].xyz;
  float e = max(abs(c.x - 0.5), abs(c.y - 0.5)) * 2.0;
  float cerca = 1.0, lejos = 1.0, k = smoothstep(0.86, 0.97, e);
  if (k < 1.0) cerca = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, 1.0, directionalLightShadows[0].shadowBias, 1.0, vDirectionalShadowCoord[0]);
  if (k > 0.0) lejos = getShadow(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, 1.0, directionalLightShadows[1].shadowBias, 1.0, vDirectionalShadowCoord[1]);
  return mix(cerca, lejos, k);
 }
#endif
// Ondas de las gotas en los charcos: anillos que nacen en celdas al azar
vec2 cieloOndas(vec2 p, float t) {
 vec2 s = vec2(0.0);
 for (int k = 0; k < 2; k++) {
  vec2 q = p * (k == 0 ? 5.0 : 7.3) + float(k) * 17.0, c = floor(q);
  float a = cieloAzar(c), f = fract(t * 1.3 + a);
  vec2 v = q - c - 0.3 - 0.4 * vec2(cieloAzar(c + 3.1 + floor(t * 1.3 + a)), cieloAzar(c + 8.7 + floor(t * 1.3 + a)));
  float r = length(v), x = (r - f * 0.5) * 28.0;
  s += v / max(r, 1e-3) * sin(x) * exp(-x * x * 0.12) * (1.0 - f) * smoothstep(0.5, 0.35, r);
 }
 return s;
}
`;

const MOJAR = /* glsl */`
#ifdef CIELO_ALTURAS
if (cieloU[1].w > 0.01) {
 vec3 mjP = cameraPosition - vViewPosition * mat3(viewMatrix);
 vec3 mjN = nonPerturbedNormal * mat3(viewMatrix);
 float mjArriba = smoothstep(0.35, 0.9, mjN.y);
 float mjRaso = smoothstep(0.9, 0.25, cieloAlturas(mjP.xz + mjN.xz * 0.35).b - mjP.y);
 float mj = cieloU[1].w * mjRaso * mix(0.35, 1.0, mjArriba) * (1.0 - metalnessFactor * 0.7);
 float mjPoro = smoothstep(0.25, 0.75, roughnessFactor);
 float mjCharco = 0.0;
 if (mjN.y > 0.96) {
  float r = cieloRuido(mjP.xz * 0.45) * 0.65 + cieloRuido(mjP.xz * 1.9) * 0.35;
  mjCharco = smoothstep(0.56, 0.66, r + cieloU[1].w * 0.08) * mj;
 }
 diffuseColor.rgb *= mix(1.0, 0.56, mj * mjPoro);
 roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.34), mj);
 roughnessFactor = mix(roughnessFactor, 0.05, mjCharco);
 vec3 mjPlano = nonPerturbedNormal;
 float mjD = length(vViewPosition);
 if (mjD < 14.0) mjPlano = normalize(mjPlano + (viewMatrix * vec4(cieloOndas(mjP.xz, cieloU[2].w), 0.0, 0.0).xzyw).xyz * 0.16 * cieloU[3].w * (1.0 - mjD / 14.0));
 normal = normalize(mix(normal, mjPlano, max(mjCharco, mj * 0.3)));
}
#endif
`;

const DIRECCIONAL = /* glsl */`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
 DirectionalLight directionalLight = directionalLights[ 0 ];
 getDirectionalLightInfo( directionalLight, directLight );
 #ifdef CIELO_ALTURAS
 if (receiveShadow) directLight.color *= sombraSol() * sombraNubes();
 #endif
 RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
`;

const INDIRECTA = /* glsl */`
{
 float ciV = 1.0;
 vec3 ciN = geometryNormal * mat3(viewMatrix);
 #ifdef CIELO_ALTURAS
 ciV = cieloVisible(cameraPosition - vViewPosition * mat3(viewMatrix), ciN);
 #endif
 #if defined( RE_IndirectDiffuse )
  vec3 ciR = cieloU[3].rgb * (0.85 - 0.25 * ciN.y);
  #if defined( STANDARD ) && defined( USE_ENVMAP )
   irradiance = vec3(0.0);
   iblIrradiance = mix(ciR, iblIrradiance, ciV);
  #else
   irradiance = mix(ciR, irradiance, ciV);
  #endif
 #endif
 #if defined( RE_IndirectSpecular ) && defined( USE_ENVMAP )
  radiance *= mix(${LUZ.reflejoTecho.toFixed(2)}, 1.0, ciV);
 #endif
}
`;

export function parchearSombreadores() {
  const C = THREE.ShaderChunk;
  // solo la luz 0 ilumina; las otras dos llevan datos
  const t = C.lights_fragment_begin, ini = t.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), fin = t.indexOf('#pragma unroll_loop_end', ini);
  if (ini < 0 || fin < 0) throw new Error('Cielo: el bloque de luz direccional ha cambiado');
  const cierre = t.indexOf('#endif', fin) + 6;
  C.fog_pars_vertex += '\n#ifdef USE_FOG\n varying vec3 vCieloPos;\n#endif\n';
  C.fog_vertex += '\n#ifdef USE_FOG\n vCieloPos = mvPosition.xyz;\n#endif\n';
  C.fog_pars_fragment += `\n#ifdef USE_FOG\n varying vec3 vCieloPos;\n#endif\n${PARS}`;
  C.fog_fragment = NIEBLA;
  C.shadowmap_pars_fragment += LUCES_PARS;
  C.lights_physical_fragment = MOJAR + C.lights_physical_fragment;
  C.lights_fragment_maps += INDIRECTA;
  // las farolas apagadas o lejanas no gastan cálculo
  const antes = t.slice(0, ini).replaceAll('RE_Direct( directLight', 'if ( directLight.visible ) RE_Direct( directLight');
  C.lights_fragment_begin = antes + DIRECCIONAL + t.slice(cierre);

  // lo que no recibe luz no debe deslumbrar cuando de noche se abre la exposición
  for (const n of ['basic', 'points', 'sprite']) THREE.ShaderLib[n].fragmentShader = THREE.ShaderLib[n].fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= cieloU[4].x;\n#include <opaque_fragment>');

  const u = { value: DATOS };
  THREE.UniformsLib.fog.cieloU = u;    // para ShaderMaterial propios que usen la niebla
  for (const s of Object.values(THREE.ShaderLib)) if (s.uniforms.fogColor) s.uniforms.cieloU = u;
}
