// Esqueleto ligero: escribe directamente las matrices de los huesos (sin un Object3D por
// pluma). Todo en el espacio del cuerpo. Las dos alas son simétricas: se calcula la
// derecha y la izquierda se obtiene por espejo.
import * as THREE from 'three';
import { BRAZO, HUESO, HUESOS_BRAZO, TIMONERAS, COLA } from './datos.js';
import { listaPlumas, marcoPlegado, I_BRAZO } from './alas.js';
import { lerp } from '../../core/utils.js';

export const PLUMAS = listaPlumas();
export const POR_ALA = HUESOS_BRAZO + PLUMAS.length;
export const TOTAL = HUESO.alas + POR_ALA * 2;
const LADO = Math.ceil(Math.sqrt(TOTAL)) * 4;       // textura cuadrada de 4 texeles por hueso

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), UNO = new THREE.Vector3(1, 1, 1);
const plegados = PLUMAS.map((p) => { const o = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; marcoPlegado(p).decompose(o.p, o.q, new THREE.Vector3()); return o; });
const brazoPl = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; I_BRAZO.decompose(brazoPl.p, brazoPl.q, new THREE.Vector3());

const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qo = new THREE.Quaternion(), po = new THREE.Vector3(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4();
const tramo = [0, 1, 2].map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion() }));

export class Esqueleto extends THREE.Skeleton {
  constructor() {
    super([]);
    this.boneMatrices = new Float32Array(LADO * LADO * 4);
    for (let i = 0; i < TOTAL; i++) M.identity().toArray(this.boneMatrices, i * 16);
    this.boneTexture = new THREE.DataTexture(this.boneMatrices, LADO, LADO, THREE.RGBAFormat, THREE.FloatType);
    this.boneTexture.needsUpdate = true;
  }
  update() {}                                        // las escribe pon(); no hay huesos que recorrer
  computeBoneTexture() { return this; }
  listo() { this.boneTexture.needsUpdate = true; }
  pon(i, m) { m.toArray(this.boneMatrices, i * 16); }

  /** w: { abre 0..1, sube (ángulo), giro, flex 0..1, retraso, comba, base (inclinación del plano) } */
  alas(w) {
    const B = this.boneMatrices, H = BRAZO.hombro, k = w.abre;
    if (k < 0.002) { if (this._plegada) return; this._plegada = true; } else this._plegada = false;
    // articulaciones en el plano: al recoger, el codo baja, la muñeca se acerca y la mano barre atrás
    const f = w.flex, gC = 0.35 * f, gM = -0.75 * f, gN = 1.05 * f;
    const { codo, muneca, mano } = BRAZO;
    const [cx, cz] = gira(codo, [0, 0], gC), [mx0, mz0] = [muneca[0] - codo[0], muneca[1] - codo[1]];
    const [dx, dz] = gira([mx0, mz0], [0, 0], gC + gM), mx = cx + dx, mz = cz + dz;
    // tramos fuera del plano: hombro, antebrazo (se arquea) y mano (va con retraso)
    const [g0, g1, g2] = tramo;
    g0.p.set(...H); g0.q.setFromAxisAngle(X, -w.base).multiply(q1.setFromAxisAngle(Z, w.sube)).multiply(q2.setFromAxisAngle(X, w.giro));
    encadena(g1, g0, cx, cz, w.retraso * 0.4, 0); encadena(g2, g1, mx, mz, w.retraso, w.giroMano || 0);
    // brazo: tres huesos de lámina
    this._brazo(0, g0, 0, 0, 0, 0, gC, k); this._brazo(1, g1, cx, cz, codo[0], codo[1], gC + gM, k); this._brazo(2, g2, mx, mz, muneca[0], muneca[1], gN * 0.8, k);
    for (let i = 0; i < PLUMAS.length; i++) {
      const p = PLUMAS[i], pr = p.tramo === 2, g = tramo[p.tramo];
      let x, z, beta = p.beta;
      if (pr) { const r = gira([p.x - muneca[0], p.z - muneca[1]], [mx, mz], gN); x = r[0]; z = r[1]; beta = p.beta * (1 - 0.35 * f) + 0.0 - gN * 0.55; if (beta < -0.1) beta = -0.1; }
      else if (p.tramo === 1) { const r = gira([p.x - codo[0], p.z - codo[1]], [cx, cz], gC + gM); x = r[0]; z = r[1]; beta *= 1 - f * 0.6; }
      else { const r = gira([p.x, p.z], [0, 0], gC); x = r[0]; z = r[1]; }
      // la pluma se comba con la carga y se tuerce un poco sobre su raquis
      const comba = w.comba * (pr ? 0.35 + p.orden * 0.65 : 0.25);
      qo.copy(g.q).multiply(q1.setFromAxisAngle(Y, -beta)).multiply(q2.setFromAxisAngle(X, comba)).multiply(q1.setFromAxisAngle(Z, (pr ? 0.07 : 0.035) + w.torsion * (pr ? p.orden : 0.1)));
      po.set(x, p.alto, z).applyQuaternion(g.q).add(g.p);
      const pl = plegados[i];
      po.lerpVectors(pl.p, po, k); qo.copy(q4.copy(pl.q).slerp(qo, k));
      M.compose(po, qo, UNO); this._dos(B, HUESO.alas + HUESOS_BRAZO + i);
    }
  }
  _brazo(i, g, x, z, ox, oz, ang, k) {
    // posición actual de la articulación (x,z) menos la de reposo (ox,oz) girada
    qo.copy(g.q).multiply(q1.setFromAxisAngle(Y, ang));
    po.set(x, 0, z).applyQuaternion(g.q).add(g.p).sub(q3.set(ox, 0, oz).applyQuaternion(qo));
    po.lerpVectors(brazoPl.p, po, k); qo.copy(q4.copy(brazoPl.q).slerp(qo, k));
    M.compose(po, qo, UNO); this._dos(this.boneMatrices, HUESO.alas + i);
  }
  _dos(B, i) {
    M.toArray(B, i * 16);
    const e = M.elements, o = (i + POR_ALA) * 16;
    for (let n = 0; n < 16; n++) B[o + n] = e[n];
    B[o + 1] = -e[1]; B[o + 2] = -e[2]; B[o + 4] = -e[4]; B[o + 8] = -e[8]; B[o + 12] = -e[12];
  }
  /** Cola: caída, abanico (media apertura en radianes) y giro lateral. */
  cola(caida, abanico, giro) {
    M2.makeRotationX(-caida).premultiply(M.makeRotationY(giro)).setPosition(0, COLA.y, COLA.z);
    for (const { k } of TIMONERAS) {
      const t = (k + 0.5) / 5.5, s = 0.0022 + k * 0.0016;
      for (const lado of [1, -1]) {
        // las de fuera van por debajo y algo giradas: tejadillo suave
        qo.setFromAxisAngle(Y, -lado * abanico * t).multiply(q1.setFromAxisAngle(Z, -lado * (0.10 + 0.25 * t) * (1 - Math.min(1, abanico))));
        M.compose(po.set(lado * s, 0.0025 - k * 0.0011, 0), qo, UNO).premultiply(M2);
        this.pon(HUESO.cola[lado > 0 ? 0 : 1] + k, M);
      }
    }
  }
}
const q3 = new THREE.Vector3(), q4 = new THREE.Quaternion();
const gira = ([x, z], [ox, oz], a) => { const c = Math.cos(a), s = Math.sin(a); return [ox + x * c + z * s, oz - x * s + z * c]; };
function encadena(d, g, x, z, ang, giro) {
  // gira el tramo sobre el eje Z local que pasa por (x,0,z)
  d.q.copy(g.q).multiply(q1.setFromAxisAngle(Z, ang)).multiply(q2.setFromAxisAngle(X, giro));
  d.p.set(x, 0, z).applyQuaternion(g.q).add(g.p).sub(q3.set(x, 0, z).applyQuaternion(d.q));
}
