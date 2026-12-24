// Gato realista con la misma interfaz que el de Cats.js: { grupo, rig, body, head, legs, tail }.
// Cats.js sigue moviendo esas piezas; el esqueleto lee sus giros y resuelve codos, pies y cuello.
import * as THREE from 'three';
import { hazGato, HUESOS } from './modelo.js';
import { PATAS, COLA_GATO, EJES, PELAJES } from './perfil.js';
import { texturaGato, ruidoPelo } from './textura.js';
import { sueloVisible } from '../suelo.js';

const DETALLE = {
  2: { piel: { anillos: 84, gajos: 22, tubo: 16, tramosPata: 16, tramosCola: 24, capas: 0 }, pelo: { anillos: 44, gajos: 12, tubo: 9, tramosPata: 8, tramosCola: 12, capas: 14 } },
  1: { piel: { anillos: 54, gajos: 14, tubo: 10, tramosPata: 10, tramosCola: 14, capas: 0 }, pelo: { anillos: 34, gajos: 9, tubo: 7, tramosPata: 6, tramosCola: 10, capas: 8 } },
};
const TOTAL = HUESOS.patas + 12, geos = new Map();
let ruido;

function material(map, conPelo) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: conPelo ? THREE.FrontSide : THREE.DoubleSide });
  ruido ||= ruidoPelo();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRuido = { value: ruido };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 extra; varying vec4 vEx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEx = extra;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRuido; varying vec4 vEx;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${conPelo ? `vec4 pel = texture2D( uRuido, ( vEx.xy + vec2( 0.0, vEx.z * vEx.z * 0.006 ) ) * vec2( 11.0, 9.0 ) );
        if ( pel.r < 0.12 + vEx.z * 0.80 ) discard;
        diffuseColor.rgb *= ( 0.62 + 0.52 * vEx.z ) * ( 0.86 + 0.28 * pel.g );` : 'diffuseColor.rgb *= vEx.x + vEx.y > 0.0001 ? 0.72 : 1.0;'}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vEx.w;')
      .replace('#include <opaque_fragment>', `{ float b = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 2.5 ); outgoingLight += diffuseColor.rgb * b * 0.25 * ( irradiance + 0.02 ) * step( 0.7, vEx.w ); }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'gato' + conPelo;
  return m;
}

export function crearGato(color, nivel = 2) {
  if (!geos.has(nivel)) geos.set(nivel, [hazGato(DETALLE[nivel].piel), hazGato(DETALLE[nivel].pelo)]);
  const grupo = new THREE.Group(), piso = new THREE.Group(), rig = new THREE.Group(), obj = () => new THREE.Object3D();
  grupo.add(piso); piso.add(rig);
  // articulaciones visibles para Cats.js
  const body = obj(); rig.add(body);
  const cuello = obj(); cuello.position.set(0, ...EJES.cuello); rig.add(cuello);
  const head = obj(); head.position.set(0, EJES.cabeza[0] - EJES.cuello[0], EJES.cabeza[1] - EJES.cuello[1]); cuello.add(head);
  const tail = []; let padre = rig;
  for (let i = 0; i < 5; i++) { const s = obj(); s.position.set(0, i ? 0 : COLA_GATO.y, i ? -COLA_GATO.paso : COLA_GATO.z); padre.add(s); tail.push(s); padre = s; }
  const legs = [0, 1, 2, 3].map(obj);

  const esq = new EsqueletoGato({ grupo, piso, rig, cuello, head, tail, legs });
  const P = PELAJES[color] || PELAJES[0x8a8a8a], tex = texturaGato(P), esfera = new THREE.Sphere(new THREE.Vector3(0, 0.25, 0), 0.75);
  geos.get(nivel).forEach((geo, i) => {
    const m = new THREE.SkinnedMesh(geo, material(tex, !!i));
    m.bindMode = THREE.DetachedBindMode; m.bind(esq, new THREE.Matrix4());
    m.boundingSphere = esfera; m.castShadow = !i; m.receiveShadow = true; m.userData.dynamic = true;
    rig.add(m);
  });
  return { grupo, rig, body, head, legs, tail };
}

const M = new THREE.Matrix4(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();
class EsqueletoGato extends THREE.Skeleton {
  constructor(o) {
    super([]);
    this.o = o; this.previo = [0, 0, 0, 0]; this.sube = [0, 0, 0, 0]; this.antes = 0;
    this.boneMatrices = new Float32Array(16 * 16 * 4);
    this.boneTexture = new THREE.DataTexture(this.boneMatrices, 16, 16, THREE.RGBAFormat, THREE.FloatType);
  }
  computeBoneTexture() { return this; }
  _pon(i, m) { m.toArray(this.boneMatrices, i * 16); }
  update() {                                              // three lo llama una vez por fotograma
    const { grupo, piso, rig, cuello, head, tail, legs } = this.o;
    const alto = rig.position.y, agacha = THREE.MathUtils.clamp(-alto / 0.09, -0.5, 1);
    piso.position.y = sueloVisible(grupo.position.x, grupo.position.y, grupo.position.z);
    this._pon(0, M.identity());
    // al acechar baja el cuello y adelanta la cabeza
    cuello.rotation.x = agacha > 0 ? agacha * 0.55 : 0; cuello.updateMatrix(); head.updateMatrix();
    const nivel = M2.makeRotationX(agacha > 0 ? -agacha * 0.75 : 0);
    this._pon(HUESOS.cuello, M.copy(cuello.matrix).multiply(M1.makeTranslation(0, -EJES.cuello[0], -EJES.cuello[1])));
    M.multiplyMatrices(cuello.matrix, head.matrix).multiply(nivel).multiply(M1.makeTranslation(0, -EJES.cabeza[0], -EJES.cabeza[1])); this._pon(HUESOS.cabeza, M);
    const T = new THREE.Matrix4();
    tail.forEach((s, i) => { s.updateMatrix(); T.multiply(s.matrix); this._pon(HUESOS.cola + i, M.copy(T).multiply(M1.makeTranslation(0, -COLA_GATO.y, -COLA_GATO.z + i * COLA_GATO.paso))); });
    const ahora = performance.now(), dt = THREE.MathUtils.clamp((ahora - this.antes) / 1000, 0.004, 0.05); this.antes = ahora;
    const enAire = grupo.position.y > 0.03;
    legs.forEach((l, q) => {
      const P = PATAS[q >> 1], sg = q % 2 ? 1 : -1, x = sg * P.x, giro = l.rotation.x;
      const avanza = (this.previo[q] - giro) / dt; this.previo[q] = giro;             // rad/s; hacia delante = pata en el aire
      this.sube[q] += ((avanza > 0.24 ? Math.min(1, avanza * 0.15) : 0) - this.sube[q]) * (1 - Math.exp(-26 * dt));
      let z = P.z - Math.sin(giro) * 0.155, y = 0.020 - alto + this.sube[q] * 0.035;
      if (enAire) { z = P.z + (q < 2 ? 0.13 : -0.12); y = q < 2 ? 0.13 : 0.06; }
      const dy = y - P.y, dz = z - P.z, d = Math.min(Math.hypot(dy, dz), P.a + P.b - 0.002), dir = Math.atan2(dz, -dy);
      const g = Math.acos(THREE.MathUtils.clamp((P.a * P.a + d * d - P.b * P.b) / (2 * P.a * d), -1, 1));
      const a = dir - P.dobla * g, ey = P.y - Math.cos(a) * P.a, ez = P.z + Math.sin(a) * P.a, b = Math.atan2(z - ez, -(y - ey)), i = HUESOS.patas + q * 3;
      this._pon(i, M.makeRotationX(-a).setPosition(0, P.y, P.z).multiply(M1.makeTranslation(0, -P.y, -P.z)));
      this._pon(i + 1, M.makeRotationX(-b).setPosition(0, ey, ez).multiply(M1.makeTranslation(0, -P.y + P.a, -P.z)));
      const punta = enAire ? 0.9 : this.sube[q] * 0.9;
      this._pon(i + 2, M.makeRotationX(punta).setPosition(0, ey - Math.cos(b) * P.b, ez + Math.sin(b) * P.b).multiply(M1.makeTranslation(0, -0.020, -P.z)));
    });
    this.boneTexture.needsUpdate = true;
  }
}
if (TOTAL * 16 > 16 * 16 * 4) console.warn('[gato] faltan huesos en la textura');
