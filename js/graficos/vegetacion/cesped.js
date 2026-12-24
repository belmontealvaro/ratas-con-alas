// Césped de briznas: una rejilla de matas que «viaja» con la cámara. El vértice recoloca cada mata
// en el mundo y la esconde si cae fuera del parque o encima de la pista, los juegos o un camino.
import * as THREE from 'three';
import { seeded } from '../../core/utils.js';
import { Malla, celda, v3 } from './malla.js';

// lado de la rejilla (m), matas por m², tamaño y tramos de cada anillo
const ANILLOS = [{ lado: 15, densidad: 80, ancho: 0.24, alto: 0.105, filas: 2, celdas: ['g0', 'g1'] }, { lado: 52, densidad: 17, ancho: 0.52, alto: 0.12, filas: 1, celdas: ['g0'] }];
const SUELO = 0.012, TINTE = [1.35, 1.3, 1.05];

export function crearCesped(raiz, crearMaterial, { dentro, fuera, follaje: densidad }) {
  const rect = (r) => new THREE.Vector4(r.x0, r.z0, r.x1, r.z1), rnd = seeded(71), mallas = [];
  for (const A of ANILLOS) {
    const uC = { value: new THREE.Vector3(0, 0, A.lado) }, n = Math.round(A.lado * A.lado * A.densidad * densidad);
    const mat = crearMaterial({ uCes: uC, uDentro: { value: rect(dentro) }, uFuera: { value: fuera.map(rect) } }, fuera.length);
    const m = new Malla(rnd);
    A.celdas.forEach((c, i) => m.tarjeta(v3(i * 0.03, -0.004, 0), v3(0.12, 1, 0.1), v3(Math.sin(i * 1.4 + 0.3), 0, Math.cos(i * 1.4 + 0.3)), { ancho: A.ancho, largo: A.alto, uv: celda(c), flex: 0.018, tr: 0.5, caida: 0.3, filas: A.filas, normal: (_, o) => o.set(0, 1, 0) }));
    for (let i = 0; i < m.n; i++) { const t = Math.min(1, Math.max(0, m.pos[i * 3 + 1] / A.alto)); for (let j = 0; j < 3; j++) m.col[i * 3 + j] = TINTE[j] * (0.62 + 0.55 * t); }
    const im = new THREE.InstancedMesh(m.fin(), mat, n), o = new THREE.Object3D(), inst = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      o.position.set(rnd() * A.lado, SUELO, rnd() * A.lado); o.rotation.y = rnd() * 6.283; const e = 0.7 + rnd() * 0.65; o.scale.set(e, e * (0.75 + rnd() * 0.5), e); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      inst.set([1, rnd(), rnd() * 6, 1], i * 4);
    }
    im.geometry.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
    im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.userData.dynamic = true;
    raiz.add(im); mallas.push({ im, uC, A });
  }
  return (cam) => {
    for (const { im, uC, A } of mallas) {
      uC.value.x = cam.x; uC.value.y = cam.z; const r = A.lado / 2;
      im.visible = cam.y < r && cam.x > dentro.x0 - r && cam.x < dentro.x1 + r && cam.z > dentro.z0 - r && cam.z < dentro.z1 + r;
    }
  };
}
