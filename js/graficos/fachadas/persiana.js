// Lamas de persiana enrollable, contraventana y cierre metálico: el relieve de cada
// lama se calcula en el sombreado a partir de la medida real de la hoja.
// Por instancia: aHoja (paso de lama en m, margen liso del bastidor en m, brillo).
import * as THREE from 'three';

export function crearPersiana() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 });
  m.userData.realista = true;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aHoja; varying vec3 vHoja; varying vec2 vHP, vHT; varying float vFr;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vHT = vec2(length(instanceMatrix[0]), length(instanceMatrix[1]));
        vHP = position.xy * vHT; vHoja = aHoja; vFr = step(0.5, normal.z);
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHoja; varying vec2 vHP, vHT; varying float vFr;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float hy = (vHT.y * 0.5 + vHP.y) - 0.045, hf = fract(hy / vHoja.x), hi = floor(hy / vHoja.x);
        float borde = max(step(vHT.x * 0.5 - vHoja.y, abs(vHP.x)), step(vHT.y * 0.5 - vHoja.y * 1.5, abs(vHP.y))) * step(0.001, vHoja.y);
        float lama = vFr * (1.0 - borde) * step(0.0, hy);
        float lejos = smoothstep(0.34, 0.10, fwidth(hy / vHoja.x));
        float surco = smoothstep(0.10, 0.0, hf) + smoothstep(0.93, 1.0, hf);
        diffuseColor.rgb *= mix(1.0, mix(0.86, (0.93 + 0.10 * hf) * (1.0 - 0.62 * min(surco, 1.0)), lejos), lama);
        diffuseColor.rgb *= 0.95 + 0.05 * fract(sin(hi * 12.7 + vHT.y * 311.0) * 43.7);
        diffuseColor.rgb *= 1.0 - 0.18 * smoothstep(0.25, 0.0, vHT.y * 0.5 - vHP.y) * step(vHoja.y, 0.001);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vHoja.z;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + (viewMatrix * vec4(0.0, (hf - 0.45) * 1.1 * lama * lejos, 0.0, 0.0)).xyz);`);
  };
  m.customProgramCacheKey = () => 'persiana-lamas';
  return m;
}
