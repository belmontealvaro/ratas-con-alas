// Cristal de ventana con habitación falsa (interior mapping): refleja el cielo y
// los edificios de enfrente, y detrás se ven paredes, muebles y cortinas con
// profundidad real. De noche, las encendidas brillan según emissiveIntensity.
// Por instancia: aVano (semilla, tipo, 0..1 cortina, encendida) y
// aSala (medio ancho, suelo, techo respecto al centro del cristal, fondo).
// tipo: 0 vivienda · 1 tienda · 2 hospital u oficina
import * as THREE from 'three';

const VERT_DEF = `
attribute vec4 aVano, aSala;
varying vec3 vPL, vDL; varying vec4 vVano, vSala;
`;
const VERT = `
#ifdef USE_INSTANCING
{ mat3 mI = mat3(modelMatrix) * mat3(instanceMatrix);
  vec3 e = vec3(length(mI[0]), length(mI[1]), length(mI[2]));
  vPL = position * e; vVano = aVano; vSala = aSala;
  vec3 w = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz - cameraPosition;
  vDL = vec3(dot(w, mI[0]) / e.x, dot(w, mI[1]) / e.y, dot(w, mI[2]) / e.z); }
#endif
`;
const FRAG_DEF = `
varying vec3 vPL, vDL; varying vec4 vVano, vSala;
float cH(float n) { return fract(sin(n * 91.345 + 4.7) * 4751.123); }
float cCaja(vec2 p, vec2 a, vec2 b) { vec2 s = step(a, p) * step(p, b); return s.x * s.y; }
const vec3 cCal = vec3(1.0, 0.70, 0.38);
// devuelve color (rgb) y da en luz cuánta lámpara recibe
vec3 cSala(vec3 p, vec3 d, vec4 v, vec4 S, out float dia, out float noche) {
  float s = v.x * 57.0;
  vec3 lim = vec3(d.x > 0. ? S.x : -S.x, d.y > 0. ? S.z : S.y, -S.w);
  vec3 t = (lim - p) / (d + sign(d) * 1e-4 + 1e-6);
  float tm = min(t.x, min(t.y, t.z));
  vec3 h = p + d * tm, c;
  float alto = h.y - S.y;
  vec3 pared = mix(vec3(0.72, 0.68, 0.60), mix(vec3(0.60, 0.66, 0.70), vec3(0.74, 0.62, 0.48), cH(s + 1.)), cH(s) * 0.8);
  bool tienda = v.y > 0.5 && v.y < 1.5;
  if (tm == t.y) {
    if (d.y > 0.) c = vec3(0.80);
    else { c = mix(vec3(0.36, 0.23, 0.14), vec3(0.50, 0.46, 0.41), step(0.5, cH(s + 2.)));
      vec2 q = fract(h.xz * vec2(2.4, 1.1)); c *= 0.85 + 0.15 * step(0.03, q.x) * step(0.02, q.y); }
  } else {
    float a = tm == t.z ? h.x : h.z + S.w * 0.5;
    c = pared * (tm == t.z ? 1.0 : 0.82);
    c *= 1.0 - 0.5 * (1.0 - step(0.09, alto));                       // rodapié
    float px = (cH(s + 3.) - 0.5) * S.x;
    if (tienda) {                                                      // estantes con género
      vec2 q = vec2(a * mix(2.6, 8.0, cH(s + 13.)), alto * mix(1.5, 2.8, cH(s + 14.))), i = floor(q), f = fract(q);
      float k = cH(i.x * 7.3 + i.y * 31.1 + s);
      vec3 g = mix(vec3(0.62, 0.22, 0.14), mix(vec3(0.78, 0.66, 0.34), vec3(0.24, 0.42, 0.46), cH(k * 9.)), k);
      float dentro = step(0.12, f.x) * step(f.x, 0.88) * step(0.12, f.y) * step(f.y, 0.55 + 0.35 * k);
      c = mix(vec3(0.30, 0.21, 0.14) * (0.6 + 0.4 * step(f.y, 0.1)), g, dentro * step(alto, 2.3));
      c = mix(pared, c, step(alto, 2.35));
    } else if (tm == t.z) {
      vec3 mad = mix(vec3(0.32, 0.19, 0.11), vec3(0.74, 0.72, 0.68), step(0.5, cH(s + 4.)));
      float pu = cCaja(vec2(a - px, alto), vec2(-0.42, 0.), vec2(0.42, 2.05));
      c = mix(c, mad * (0.8 + 0.2 * cCaja(vec2(a - px, alto), vec2(-0.3, 0.25), vec2(0.3, 1.85))), pu);
      vec2 m = vec2(a - px - 1.05, alto - 1.55);
      c = mix(c, vec3(0.12), cCaja(m, vec2(-0.36, -0.27), vec2(0.36, 0.27)));
      c = mix(c, 0.25 + 0.5 * vec3(cH(s + 6.), cH(s + 7.), cH(s + 8.)), cCaja(m, vec2(-0.32, -0.23), vec2(0.32, 0.23)) * (0.6 + 0.4 * step(m.y, m.x * 0.4)));
    } else {
      vec2 q = vec2(a * 3.0, alto * 3.2); float k = cH(floor(a * 17.) + floor(q.y) * 13. + s);
      float est = cCaja(vec2(a, alto), vec2(-0.7, 0.1), vec2(0.7, 2.0)) * step(0.45, cH(s + 9.)) * step(v.y, 0.5);
      c = mix(c, mix(vec3(0.25, 0.16, 0.10), vec3(k, k * 0.7 + 0.1, 0.35) * 0.6, step(0.16, fract(q.y)) * step(fract(q.y), 0.6 + 0.3 * k)), est);
    }
  }
  // plano intermedio: mesa, cama o mostrador, y una lámpara de pie
  float zM = -S.w * (0.38 + 0.2 * cH(s + 10.)), tM = (zM - p.z) / min(d.z, -1e-3);
  float glob = 0.0;
  if (tM < tm) {
    vec3 q = p + d * tM; float al = q.y - S.y, mx = q.x - (cH(s + 11.) - 0.5) * S.x;
    float mu = v.y > 1.5 ? cCaja(vec2(mx, al), vec2(-1., 0.), vec2(1., 0.75)) : cCaja(vec2(mx, al), vec2(-0.75, 0.), vec2(0.75, tienda ? 1.0 : 0.62));
    float lx = mx - 1.0;
    float pie = v.y > 0.5 ? 0. : cCaja(vec2(lx, al), vec2(-0.015, 0.), vec2(0.015, 1.4));
    float pan = v.y > 0.5 ? 0. : step(abs(lx), 0.17 + (1.7 - al) * 0.12) * step(1.38, al) * step(al, 1.7);
    vec3 cm = mix(vec3(0.30, 0.20, 0.13), vec3(0.34, 0.38, 0.45), step(0.5, cH(s + 12.)));
    cm *= 0.75 + 0.5 * smoothstep(0.55, 0.62, al);
    if (mu + pie + pan > 0.5) { h = q; c = pan > 0.5 ? vec3(0.85, 0.78, 0.62) : pie > 0.5 ? vec3(0.1) : cm; glob = pan; }
  }
  float prof = -h.z / S.w;
  dia = mix(0.62, 0.10, smoothstep(0.0, 0.85, prof)) * (0.75 + 0.25 * smoothstep(1.6, 0.2, h.y - S.y));
  vec3 lam = vec3(0.0, S.z - 0.35, -S.w * 0.5), r = h - lam;
  noche = 0.95 / (0.55 + dot(r, r) * 0.42) + glob * 1.6;
  // plafón del techo
  if (d.y > 0. && tm == t.y) { float g = length((h.xz - lam.xz) * vec2(tienda ? 0.25 : 1., 1.)); noche += 2.2 * smoothstep(0.24, 0.2, g); c = mix(c, vec3(0.9), smoothstep(0.26, 0.22, g)); }
  return c;
}
`;
const FRAG_COLOR = `
vec3 cD = normalize(vDL); cD.z = min(cD.z, -0.04);
float cDia, cNoche, cS = vVano.x * 57.0;
vec3 cC = cSala(vPL, cD, vVano, vSala, cDia, cNoche);
vec3 cLuz = mix(cCal, vec3(1.0, 0.86, 0.66), step(0.72, cH(cS + 20.)));
if (vVano.y > 0.5) cLuz = mix(vec3(1.0, 0.84, 0.62), vec3(0.80, 0.92, 1.0), step(1.5, vVano.y) * cH(cS + 21.));
vec3 cEmi = cC * cLuz * cNoche;
vec3 cAlb = cC * cDia * (vVano.y > 0.5 && vVano.y < 1.5 ? 0.8 : 0.45);
{ // cortinas pegadas al cristal
  vec3 q = vPL + cD * (0.09 / -cD.z);
  float w = vSala.x, aw = abs(q.x + 0.02 * sin(q.y * 3. + cS)) ;
  float modo = vVano.z, cub = 0.0;
  float on = sin(q.x * 46.0 + 2.5 * sin(q.x * 11.0 + cS) + 0.6 * sin(q.y * 2.0));
  if (modo > 0.68) cub = 0.80 + 0.15 * cH(cS + 32.);                                         // visillo entero
  else if (modo > 0.24) cub = 0.97 * smoothstep(0.0, 0.03, aw - (0.20 + modo * 0.5) - 0.05 * sin(q.y * 1.7 + cS));
  float pl = 0.84 + 0.16 * on * (0.5 + 0.5 * cH(cS + 33.)) - 0.10 * smoothstep(0.4, 1.0, sin(q.x * 7.0 + cS));
  if (vVano.y > 1.5) {                                                  // estor de lamas
    float yb = mix(-1.0, 1.0, cH(cS + 30.)); cub = modo > 0.35 ? step(yb, q.y) * 0.96 : 0.0;
    pl = 0.75 + 0.25 * step(0.25, fract(q.y * 28.0));
  }
  vec3 tela = mix(vec3(0.86, 0.83, 0.76), mix(vec3(0.70, 0.50, 0.34), vec3(0.42, 0.50, 0.58), cH(cS + 31.)), step(modo, 0.68) * cH(cS + 34.));
  cub *= vVano.y > 0.5 && vVano.y < 1.5 ? 0.0 : 1.0;
  cAlb = mix(cAlb, tela * pl * (0.36 + 0.2 * cH(cS + 35.)), cub);
  float hal = 0.30 + 0.75 * exp(-dot(q.xy - vec2(0., 0.35), q.xy - vec2(0., 0.35)) * 0.7);
  cEmi = mix(cEmi, tela * tela * cLuz * (0.72 + 0.28 * pl) * hal * 0.95, cub);
}
// sombra del dintel y suciedad en el borde del cristal
cAlb *= 0.55 + 0.45 * smoothstep(0.0, 0.25, vSala.z - 0.35 - vPL.y);
diffuseColor.rgb = cAlb;
`;
const FRAG_NOR = `
{ vec2 cw = (vec2(cH(cS + 40. + step(0.0, vPL.x)), cH(cS + 42. + step(0.0, vPL.x))) - 0.5) * 0.018;
  cw += 0.004 * sin(vPL.yx * vec2(5.3, 6.1) + cS);
  normal = normalize(normal + vec3(cw, 0.0)); }
`;
const FRAG_LUZ = `
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
{ vec3 rW = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
  float az = atan(rW.x, rW.z) * 7.0, a0 = floor(az), f = fract(az);
  float sk = mix(cH(a0 + 3.0), cH(a0 + 4.0), smoothstep(0.96, 1.0, f)) * 0.22 + 0.10;
  float cielo = smoothstep(sk - 0.012, sk + 0.012, rW.y);
  radiance = mix(radiance * mix(vec3(0.34, 0.29, 0.24), vec3(0.22, 0.22, 0.23), f), radiance, cielo); }
#endif
`;

export function crearCristal() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.05, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0, shadowSide: THREE.DoubleSide });
  m.userData.realista = true;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT_DEF)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_DEF)
      .replace('#include <color_fragment>', '#include <color_fragment>' + FRAG_COLOR)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + FRAG_NOR)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= cEmi * mix(0.012, 1.0, vVano.w);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3(0.13);')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>' + FRAG_LUZ);
  };
  m.customProgramCacheKey = () => 'cristal-sala';
  return m;
}
