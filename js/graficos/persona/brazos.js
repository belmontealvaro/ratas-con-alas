// Pose de brazos y manos. Cada acción fija dónde va la muñeca (o los ángulos) y todo se mezcla con suavidad.
import * as THREE from 'three';
import { damp, lerp } from '../../core/utils.js';
import { dosHuesos } from './ik.js';

const RAPIDEZ = 11;             // cuánto tarda en pasar de un gesto a otro
const obj = new THREE.Vector3(), polo = new THREE.Vector3(), pos = new THREE.Vector3(), d = new THREE.Vector3();
const q = new THREE.Quaternion(), qi = new THREE.Quaternion(), qt = new THREE.Quaternion(), e = new THREE.Euler();
const Tronco = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, Cabeza = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
const FINAL = [0, 1].map(() => ({ sup: new THREE.Quaternion(), codo: 0, giro: 0, mano: [0, 0, 0], puno: 0.25, clav: 0 }));

// Posición y giro de un hueso del eje central en coordenadas de `body`
function seguir(h, hasta, out) {
  out.p.set(0, 0, 0); out.q.identity();
  for (const n of ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) {
    out.p.add(d.copy(h[n].position).applyQuaternion(out.q)); out.q.multiply(h[n].quaternion);
    if (n === hasta) return;
  }
}

export function posarBrazos(p, dt) {
  const { huesos: h, _s: s } = p;
  seguir(h, 'Spine2', Tronco); seguir(h, 'Head', Cabeza);
  for (let i = 0; i < 2; i++) {
    const f = FINAL[i];
    f.clav = 0; f.giro = 0; f.puno = 0.22; f.mano = [0, 0, 0];
    decidir(p, i, i ? 1 : -1, f);
  }
  for (let i = 0; i < 2; i++) {
    const l = i ? 'L' : 'R', lado = i ? 1 : -1, f = FINAL[i], k = s.lista ? 1 - Math.exp(-RAPIDEZ * dt) : 1;
    const cl = h[`${l}_Clavicle`], sup = h[`${l}_UpperArm`], ante = h[`${l}_Forearm`], mano = h[`${l}_Hand`];
    cl.quaternion.slerp(q.setFromEuler(e.set(0, 0, lado * f.clav + lado * Math.sin(s.t * 1.7) * 0.008)), k);
    sup.quaternion.slerp(f.sup, k);
    ante.quaternion.slerp(q.setFromEuler(e.set(-f.codo, 0, 0)).multiply(qt.setFromEuler(e.set(0, -lado * f.giro * 0.5, 0))), k);
    mano.quaternion.slerp(q.setFromEuler(e.set(f.mano[0], -lado * f.giro * 0.5 + lado * f.mano[1], lado * f.mano[2])), k);
    s.puno[i] = damp(s.puno[i], f.puno, 12, dt);
    dedos(h, l, lado, s.puno[i], s.t);
  }
  s.lista = true;
}

// Dedos: 0 = estirados, 1 = puño
function dedos(h, l, lado, c, t) {
  for (let n = 1; n < 5; n++) {
    const r = c * (1 + (n - 2) * 0.09 * (1 - c)) + Math.sin(t * 0.6 + n) * 0.012;
    h[`${l}_Finger${n}`].rotation.set(0, 0, -lado * r * 1.5);
    h[`${l}_Finger${n}1`].rotation.set(0, 0, -lado * r * 2);
  }
  h[`${l}_Finger0`].rotation.set(c * 0.25, -lado * c * 0.75, -lado * c * 0.4);
  h[`${l}_Finger01`].rotation.set(0, -lado * c * 0.9, -lado * c * 0.4);
}

// ---------- Herramientas ----------
const angulos = (f, x, z, codo) => { f.sup.setFromEuler(e.set(x, 0, z)); f.codo = codo; };

/** Lleva la muñeca a `obj` (coordenadas de body); el codo apunta hacia (px,py,pz). */
function alcanza(p, i, f, px, py, pz) {
  const l = i ? 'L' : 'R', cl = p.huesos[`${l}_Clavicle`], m = p.medidas;
  q.setFromEuler(e.set(0, 0, (i ? 1 : -1) * f.clav));
  pos.copy(p.huesos[`${l}_UpperArm`].position).applyQuaternion(q).add(cl.position).applyQuaternion(Tronco.q).add(Tronco.p);
  qi.multiplyQuaternions(Tronco.q, q).invert();
  d.subVectors(obj, pos).applyQuaternion(qi);
  polo.set(px, py, pz).applyQuaternion(qi);
  f.codo = -dosHuesos(d, polo, m.humero, m.antebrazo, -1, f.sup);
}
const enCabeza = (x, y, z) => obj.set(x, y, z).applyQuaternion(Cabeza.q).add(Cabeza.p);
const enTronco = (x, y, z) => obj.set(x, y, z).applyQuaternion(Tronco.q).add(Tronco.p);

// ---------- Gestos (mismo orden de prioridad que HumanModel) ----------
function decidir(p, i, lado, f) {
  const { anim: a, _s: s, atrezo: at, medidas: m, opts } = p, sit = s.sit > 0.5, esc = p.scale.y * p.body.scale.y, u = a.speed / esc;
  const fuerza = Math.min(1, u / 1.1), corre = Math.min(1, Math.max(0, (u - 1.9) / 1.3));

  // Balanceo: el brazo acompaña a la pierna contraria
  const adelante = -Math.cos(s.phase + 0.25) * (i ? -1 : 1) * fuerza;
  angulos(f, lerp(0.03, 0.22, corre) - adelante * lerp(0.36, 0.8, corre), lado * lerp(0.1, 0.16, corre), lerp(0.2 + 0.16 * fuerza, 1.75, corre) + adelante * 0.16);
  f.giro = 0.35; f.puno = lerp(0.24, 0.6, corre); f.mano = [0, 0, -0.06];

  if (sit) {
    if (opts.rol === 'diner') { obj.set(lado * 0.17, 0.815 / p.body.scale.y, 0.32 + i * 0.03); alcanza(p, i, f, lado * 0.7, -0.8, -0.35); f.giro = 1.35; f.mano = [0.05, 0, -0.1]; f.puno = 0.2; }
    else if (at.bolsa && !i) { obj.set(-0.1, 0.76, 0.13); alcanza(p, i, f, -0.8, -0.6, -0.5); f.giro = 1.0; f.puno = 0.4; }
    else { obj.set(lado * 0.115, 0.715, 0.13); alcanza(p, i, f, lado * 0.8, -0.4, -0.6); f.giro = 1.4; f.mano = [0.12, 0, 0]; f.puno = 0.22; }
    if (at.libro) { enTronco(lado * 0.105, -0.22, 0.3); alcanza(p, i, f, lado * 0.55, -1, -0.2); f.giro = -0.75; f.mano = [-0.1, 0, 0]; f.puno = 0.5; }
  } else if (at.carpeta && !i) { angulos(f, 0.12 - adelante * 0.12, -0.1, 0.95); f.giro = 0; f.puno = 0.62; f.mano = [0.1, 0, 0]; }
  else if (at.bolsa && !i) { angulos(f, 0.02 - adelante * 0.1, -0.12, 0.25); f.puno = 0.85; }

  if (p.globo?.visible && i) { obj.copy(p.globo.position).divideScalar(p.body.scale.y); obj.y -= 0.02; obj.z += 0.12; alcanza(p, i, f, 0.6, -1, -0.5); f.giro = 0.2; f.puno = 0.95; }

  if (a.throw > 0 && i) {                       // tirar migas: del regazo hacia delante, con la palma arriba
    const t = 1 - a.throw, k = Math.sin(Math.min(1, t * 1.5) * Math.PI / 2), abre = Math.sin(Math.min(1, t * 1.25) * Math.PI);
    enTronco(0.16 + 0.07 * k, -0.42 + 0.34 * abre, 0.2 + 0.24 * k); alcanza(p, i, f, 0.8, -1, -0.3);
    f.giro = -1.0; f.puno = lerp(0.7, 0.05, k); f.mano = [-0.35 * abre, 0, 0];
  }
  if (a.eat > 0 && i) {
    const k = Math.pow(Math.sin(a.eat * Math.PI), 0.7);
    enCabeza(0.07, -0.02, 0.23); const bx = obj.x, by = obj.y, bz = obj.z;
    if (opts.rol === 'diner') obj.set(0.16, 0.86, 0.37); else enTronco(0.2, -0.3, 0.25);
    obj.set(lerp(obj.x, bx, k), lerp(obj.y, by, k), lerp(obj.z, bz, k)); alcanza(p, i, f, 0.75, -0.9, -0.1);
    f.giro = lerp(0.9, -0.35, k); f.puno = 0.55; f.mano = [0, 0, -0.5 * k];
  }
  if (at.acordeon && a.angry <= 0) {
    enTronco(lado * (0.235 + at.fuelle), -0.2 + lado * 0.02, 0.2); alcanza(p, i, f, lado, -0.55, -0.35);
    f.giro = 0.1; f.puno = 0.3 + 0.12 * Math.sin(s.t * 9 + i * 2) * a.play; f.mano = [0.1, 0, -0.35];
  }
  if (p.umbrella.visible && a.angry <= 0 && i) {
    obj.set(p.umbrella.position.x + 0.03, 1.24, p.umbrella.position.z - 0.055).divideScalar(p.body.scale.y); alcanza(p, i, f, 0.5, -1, -0.4);
    f.giro = 0; f.puno = 0.92; f.mano = [0, 0, 0];
  }
  if (a.photo > 0 && a.angry <= 0) {
    enCabeza(lado * 0.118, -0.025, 0.165); alcanza(p, i, f, lado * 0.55, -1, 0.1); f.giro = 0.1; f.puno = 0.5; f.mano = [-0.1, 0, -0.05];
  }
  if (a.angry > 0) {
    if (i) { const t = Math.sin(s.t * 17); f.clav = 0.22; obj.set(0.34, m.alto + 0.04 + t * 0.05, 0.16 + t * 0.075); alcanza(p, i, f, 1, -0.5, 0.25); f.puno = 1; f.giro = 0.2; f.mano = [0, 0, 0]; }
    else if (!at.carpeta) { obj.set(-0.24, m.cadera + 0.09 - s.sit * 0.3, 0.05); alcanza(p, i, f, -1, 0.1, -0.35); f.giro = 0.9; f.puno = 0.5; f.mano = [0, 0, 0.5]; }
  }
  if (a.shoo > 0) {
    const t = Math.sin(s.t * 15 + i * 2.2); f.clav = 0.2;
    enCabeza(lado * (0.27 + t * 0.09), 0.2 + t * 0.06, 0.12 - t * 0.08); alcanza(p, i, f, lado, -0.35, 0.3); f.puno = 0.08; f.giro = 0.6; f.mano = [0, 0, t * 0.35];
  }
  if (a.wipe > 0 && !i) {
    const t = Math.sin(s.t * 12); f.clav = 0.2;
    enCabeza(-0.1 + t * 0.03, 0.2, 0.05 + t * 0.045); alcanza(p, i, f, -1, 0.1, 0.35); f.puno = 0.12; f.giro = 0.5; f.mano = [0, 0, -0.75];
  }
}
