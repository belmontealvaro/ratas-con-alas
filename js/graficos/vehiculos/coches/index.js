// Los coches: registra las tres siluetas en el gestor de instancias y crea tanto
// los que circulan (con ruedas que giran y luces) como los aparcados.
import * as THREE from 'three';
import { ensucia, unir } from '../paleta.js';
import { matriz } from '../instancias.js';
import { SILUETAS, PINTURAS, EJE, RUEDA, ARCO } from './datos.js';
import { contorno, campo, mallaCarroceria } from './forma.js';
import { pintarPiel } from './piel.js';
import { rueda, tanteo, piezasPintadas, piezasOscuras } from './detalles.js';

const NOMBRES = Object.keys(SILUETAS);
const VIA = 0.685, ALTO_APARCADO = 1.41 / 1.45;
const DETALLE = { 1: { paso: 0.075, piel: 1536, cerca: 14 }, 2: { paso: 0.055, piel: 2048, cerca: 20 } };
// En el color de cada copia viajan también dos interruptores: +3 en R = freno, +3 en G = luces
const INTERRUPTOR = 3;

export function prepararCoches(Q, paleta) {
  const D = DETALLE[Q.modelos] || DETALLE[1], tipos = [];
  NOMBRES.forEach((n, i) => {
    const S = SILUETAS[n], poli = contorno(S), f = campo(S, poli), sup = tanteo(f), mat = materialPiel(pintarPiel(S, poli, D.piel), Q);
    const cuerpo = mallaCarroceria(f, D.paso), lejos = mallaCarroceria(f, 0.15);
    const ruedasLejos = [];
    for (const s of [-1, 1]) for (const z of [-EJE, EJE]) { const r = rueda(5, true); if (s < 0) r.rotateY(Math.PI); ruedasLejos.push(r.translate(s * VIA, RUEDA, z)); }
    tipos.push([`coche-${n}`, { color: true, radio: 2.3, niveles: [
      { hasta: D.cerca, partes: [{ geo: unir([cuerpo, piezasPintadas(S, sup)]), mat }] },
      { hasta: 190, partes: [{ geo: lejos, mat }] }] }]);
    tipos.push([`bajos-${n}`, { radio: 2.3, niveles: [
      { hasta: D.cerca, partes: [{ geo: piezasOscuras(S, sup, i), mat: paleta, sombra: false }] },
      { hasta: 90, partes: [{ geo: unir([piezasOscuras(S, sup, i, true), ...ruedasLejos]), mat: paleta, sombra: false }] }] }]);
    tipos.push([`rueda-${n}`, { radio: 0.5, niveles: [{ hasta: D.cerca, partes: [{ geo: rueda(S.llanta), mat: paleta }] }] }]);
  });
  return tipos;
}

function materialPiel([map, orm, luz], Q) {
  const base = { map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, bumpMap: luz, bumpScale: 0.9, shadowSide: THREE.DoubleSide };
  const m = Q.modelos > 1 ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: 1, clearcoatRoughness: 0.04 }) : new THREE.MeshStandardMaterial(base);
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCoche;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoche = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCoche; float gPintura; float gFreno; float gLuces;')
      .replace('#include <map_fragment>', `if (abs(vCoche.x) > 0.42 && length(vec2(abs(vCoche.z) - ${EJE.toFixed(3)}, vCoche.y - ${RUEDA.toFixed(3)})) < ${ARCO.toFixed(3)}) discard;\n#include <map_fragment>`)
      .replace('#include <color_fragment>', `vec3 tono = vColor; gFreno = step(2.5, tono.r); gLuces = step(2.5, tono.g); tono.rg -= ${INTERRUPTOR.toFixed(1)} * vec2(gFreno, gLuces);
        gPintura = texture2D(roughnessMap, vRoughnessMapUv).r; diffuseColor.rgb *= mix(vec3(1.0), tono, gPintura);`)
      .replace('#include <emissivemap_fragment>', `vec2 luz = texture2D(bumpMap, vBumpMapUv).gb;
        totalEmissiveRadiance += luz.x * gLuces * vec3(1.0, 0.96, 0.86) * 1.6 + luz.y * vec3(1.0, 0.06, 0.03) * (gLuces * 0.35 + gFreno * 2.2);`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT\n material.clearcoat *= max(gPintura, 1.0 - smoothstep(0.1, 0.3, roughnessFactor)) * (1.0 - 0.6 * smoothstep(0.45, 0.7, roughnessFactor));\n #endif`);
  };
  m.customProgramCacheKey = () => 'piel-coche';
  return ensuciaPiel(m);
}
const ensuciaPiel = (m) => ensucia(m, 0.16, 0.55);

const tinta = (hex) => { const c = new THREE.Color(hex); return c; };

export const FabricaCoches = (gestor) => ({
  /** Grupo de un coche en marcha para Cars.js: rellena coche.body, .brake y .rodar. */
  enMarcha(coche, n) {
    const tipo = NOMBRES[n % NOMBRES.length], g = new THREE.Group(), cuerpo = new THREE.Object3D(), color = tinta(PINTURAS[(n * 3 + 1) % PINTURAS.length]);
    g.add(cuerpo); color.g += INTERRUPTOR;
    const sombra = new THREE.Object3D(); sombra.position.y = 0.03; sombra.scale.set(2.65, 1, 4.9); g.add(sombra); gestor.poner('contacto', sombra);
    gestor.poner(`coche-${tipo}`, cuerpo, color); gestor.poner(`bajos-${tipo}`, cuerpo);
    const ruedas = [];
    for (const s of [-1, 1]) for (const z of [-EJE, EJE]) {
      const eje = new THREE.Object3D(), r = new THREE.Object3D();
      eje.position.set(s * VIA, RUEDA, z); eje.userData.lado = s < 0 ? Math.PI : 0; eje.rotation.y = eje.userData.lado;
      eje.add(r); g.add(eje); gestor.poner(`rueda-${tipo}`, r);
      ruedas.push({ eje, r, s, delante: z > 0 });
    }
    const rojo = color.r;
    coche.body = cuerpo;
    coche.brake = { set emissiveIntensity(v) { color.r = rojo + (v > 1 ? INTERRUPTOR : 0); }, get emissiveIntensity() { return color.r > 2.5 ? 2.2 : 0.4; } };
    let giroAntes = null, volante = 0;
    coche.rodar = (metros) => {
      const ry = g.rotation.y, d = giroAntes === null ? 0 : Math.atan2(Math.sin(ry - giroAntes), Math.cos(ry - giroAntes)); giroAntes = ry;
      const curva = metros > 0.004 ? Math.max(-0.5, Math.min(0.5, Math.atan(d / metros * EJE * 2))) : volante;
      volante += (curva - volante) * 0.15;
      for (const w of ruedas) { w.r.rotation.x += w.s * metros / RUEDA; if (w.delante) w.eje.rotation.y = w.eje.userData.lado + volante; }
    };
    return g;
  },

  aparcado(x, z, alongX, rng) {
    const tipo = NOMBRES[Math.floor(rng() * NOMBRES.length)], color = tinta(PINTURAS[Math.floor(rng() * PINTURAS.length)]);
    const ry = (alongX ? Math.PI / 2 : 0) + (rng() - 0.5) * 0.03, m = matriz(x, 0, z, ry, 1, ALTO_APARCADO, 1);
    gestor.poner(`coche-${tipo}`, m, color); gestor.poner(`bajos-${tipo}`, m); gestor.poner('contacto', matriz(x, 0.034, z, ry, 2.65, 1, 4.9));
    for (const s of [-1, 1]) for (const e of [-EJE, EJE]) gestor.poner(`rueda-${tipo}`, new THREE.Matrix4().multiplyMatrices(m, matriz(s * VIA, RUEDA, e, s < 0 ? Math.PI : 0).multiply(new THREE.Matrix4().makeRotationX(rng() * 6))));
  },
});
