// Animación de la paloma: traduce anim (velocidad, vuelo, aleteo…) a cuello, patas, alas y cola.
import * as THREE from 'three';
import { damp, lerp, clamp } from '../../core/utils.js';
import { HUESO, PATA, COLA } from './datos.js';
import { OJO } from './cuerpo.js';
import { sueloVisible } from './suelo.js';

const INCL = 0.44;                 // inclinación del cuerpo de pie: al volar se tumba esto
const CENTRO = [0.17, 0.0];        // y,z del centro de giro del cuerpo
const EJE_CUELLO = [0.222, 0.074], EJE_NUCA = [0.297, 0.093], EJE_CABEZA = [0.334, 0.108];
const suave = (t) => t * t * (3 - 2 * t);
const M = new THREE.Matrix4(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), inv = new THREE.Matrix4(), v = new THREE.Vector3(), E = new THREE.Euler();

export function animar(o, dt) {
  const a = o.anim, s = o._s;
  s.t += dt;
  // velocidad real (para saber si frena para posarse)
  if (dt > 0) {
    const vy = clamp((o.position.y - s.py) / dt, -12, 12), vh = Math.min(20, Math.hypot(o.position.x - s.px, o.position.z - s.pz) / dt);
    s.vy = damp(s.vy, vy, 8, dt); s.vh = damp(s.vh, vh, 8, dt);
  }
  s.px = o.position.x; s.py = o.position.y; s.pz = o.position.z;
  const vuela = a.flying;
  s.aire = damp(s.aire, vuela ? 1 : 0, vuela ? 12 : 9, dt);
  s.frena = damp(s.frena, vuela ? clamp((-s.vy - 0.2) * 0.8, 0, 1) * clamp((5.5 - s.vh) / 3, 0, 1) : 0, 6, dt);
  s.suelo = vuela ? damp(s.suelo, 0, 8, dt) : damp(s.suelo, sueloVisible(s.px, s.py, s.pz), 14, dt);
  const andando = !vuela && a.speed > 0.05;

  // ---- one-shots ----
  s.peck = Math.max(0, s.peck - dt * 3.3); const pk = s.peck > 0 ? Math.pow(Math.sin(s.peck * Math.PI), 1.4) : 0;
  s.poop = Math.max(0, s.poop - dt * 3); const pop = Math.sin(s.poop * Math.PI);
  s.puff = damp(s.puff, a.puff, 6, dt); s.sit = damp(s.sit, a.sit, 5, dt);
  s.parp -= dt; if (s.parp < -0.16) s.parp = 1.2 + Math.random() * 4;
  s.lookT -= dt;
  if (s.lookT <= 0) { s.lookT = 0.5 + Math.random() * 2; const q = andando || vuela ? 0.15 : 1; s.lookObj = (Math.random() - 0.5) * 1.7 * q; s.ladeaObj = (Math.random() - 0.5) * 0.5 * q; }
  s.look = damp(s.look, s.lookObj, 16, dt); s.ladea = damp(s.ladea, s.ladeaObj, 14, dt);   // giros secos, de ave

  // ---- paso: dos cabezadas por ciclo (empuje rápido, luego la cabeza espera quieta) ----
  const zancada = 0.25 + 0.13 * a.speed;                          // metros por ciclo completo
  s.walkPhase += (a.speed * dt) / zancada;
  s.anda = damp(s.anda, andando ? 1 : 0, 12, dt);
  const c = (s.walkPhase * 2) % 1, amp = Math.min(0.030, zancada * 0.13);
  const cab = (c < 0.38 ? suave(c / 0.38) * 2 - 1 : 1 - ((c - 0.38) / 0.62) * 2) * amp * s.anda;

  // ---- cuerpo ----
  const arru = s.puff * Math.sin(s.t * 9), resp = Math.sin(s.t * 2.3) * 0.0009;
  let pitch = lerp(pk * 0.60 - s.puff * 0.10 + Math.sin(s.walkPhase * Math.PI * 4) * 0.018 * s.anda + (1 - s.anda) * 0 - s.sit * 0.02, INCL + a.pitch * 0.8 - s.frena * 1.0 - (a.flap || 0) * 0.10, s.aire);
  const bank = a.bank * s.aire, bote = s.flapAmt * Math.sin(s.flapPhase + 0.5) * 0.010 * s.aire;
  const vaiven = Math.sin(s.walkPhase * Math.PI * 2) * 0.035 * s.anda;
  const alto = -s.sit * 0.071 * (1 - s.aire) - a.inWater * 0.055 - pk * 0.034 + s.suelo + Math.abs(Math.sin(s.walkPhase * Math.PI * 2)) * 0.004 * s.anda + bote + resp + Math.abs(arru) * 0.004;
  const rig = o.rig; rig.rotation.set(pitch, vaiven * 0.5, bank + vaiven);
  v.set(0, CENTRO[0], CENTRO[1]).applyEuler(rig.rotation);
  rig.position.set(-v.x, CENTRO[0] - v.y + alto, CENTRO[1] - v.z);
  rig.updateMatrix();

  // ---- cuello y cabeza (la cabeza se mantiene nivelada) ----
  const A = s.aire, esp = Math.sin(s.t * 1.7) * 0.02;
  const c1 = pk * 1.05 + A * (0.50 + s.frena * 0.35) + s.puff * 0.10 - s.sit * 0.12 + esp * (1 - A), c2 = pk * 0.55 + A * 0.36 + s.puff * 0.18 - s.sit * 0.05;
  const nivel = -(c1 + c2 + pitch) * (1 - pk) + pk * 0.05 + s.puff * 0.35 * (1 - A) - (vuela ? -0.06 : 0);
  const hin = 1 + s.puff * (0.46 + arru * 0.05), enc = s.sit * 0.022 + a.inWater * 0.0;
  hueso(o.neck, EJE_CUELLO, null, c1, s.look * 0.12, 0, 0, -enc * 0.4, cab * 0.42, hin, hin);
  hueso(o.nuca, EJE_NUCA, EJE_CUELLO, c2, s.look * 0.38, 0, 0, -enc * 0.4, cab * 0.34, 1 / hin * (1 + s.puff * 0.32), 1 / hin * (1 + s.puff * 0.32));
  const k = 1 / (1 + s.puff * 0.32);
  hueso(o.head, EJE_CABEZA, EJE_NUCA, nivel, s.look * 0.5, s.ladea * (1 - A) - bank * 0.7 * A, 0, -enc * 0.3, cab * 0.24, k, k);
  const K = o.esq;
  aHueso(K, HUESO.cuello, M.copy(o.neck.matrix), EJE_CUELLO);
  aHueso(K, HUESO.nuca, M.multiplyMatrices(o.neck.matrix, o.nuca.matrix), EJE_NUCA);
  M2.multiplyMatrices(M, o.head.matrix); aHueso(K, HUESO.cabeza, M2, EJE_CABEZA);
  const cierra = s.parp < 0 ? Math.sin((-s.parp / 0.16) * Math.PI) : 0;
  for (const l of [0, 1]) {                                       // párpados: giran sobre el eje largo de la cabeza
    const sg = l ? -1 : 1;
    M1.makeRotationZ(sg * (2.3 - cierra * 3.1)); M1.setPosition(sg * OJO.x, OJO.y, OJO.z);
    M.makeTranslation(0, -EJE_CABEZA[0], -EJE_CABEZA[1]).premultiply(M2).multiply(M1).multiply(inv.makeTranslation(-sg * OJO.x, -OJO.y, -OJO.z));
    K.pon(HUESO.parpado[l], M);
  }

  // ---- alas ----
  s.spread = damp(s.spread, vuela ? 1 : 0, vuela ? 16 : 11, dt);
  if (!vuela && s.spread < 0.004) s.spread = 0;
  s.flapAmt = damp(s.flapAmt, vuela ? Math.max(a.flap, s.frena * 0.75) : 0, 8, dt);
  s.flapPhase += dt * (9 + s.flapAmt * 24);
  const f = s.flapAmt, on = Math.sin(s.flapPhase), vel = Math.cos(s.flapPhase), subida = Math.max(0, vel), baja = Math.max(0, -vel);
  const planea = 1 - Math.min(1, f * 1.6), abre = suave(s.spread);
  const w = o._w;
  w.abre = abre; w.base = INCL - 0.10 - s.frena * 0.35;
  w.sube = f * (0.20 + on * 0.98) + planea * (0.13 + Math.sin(s.t * 1.9) * 0.02);
  w.giro = f * (baja * 0.30 - subida * 0.42) - s.frena * 0.15;
  w.flex = f * subida * 0.85 + planea * (0.10 + clamp(a.pitch, 0, 0.6) * 0.75);
  w.retraso = f * (baja * 0.30 - subida * 0.50) - planea * 0.10;
  w.comba = f * (baja * 0.26 - subida * 0.20) + planea * 0.09;
  w.torsion = f * (baja * -0.25 + subida * 0.55);
  w.giroMano = f * (baja * 0.12 - subida * 0.25);
  K.alas(w);
  o.malla.morphTargetInfluences[0] = 1 - abre;

  // ---- cola ----
  const abanico = 0.07 + s.puff * 0.45 + A * (0.20 + s.frena * 0.62 + f * 0.16 + Math.abs(a.bank) * 0.2);
  K.cola(COLA.caida + s.puff * 0.30 * (1 - A) - pop * 0.65 - s.frena * 0.35 - s.sit * 0.10 + Math.sin(s.walkPhase * 4 * Math.PI) * 0.03 * s.anda + pk * -0.15, abanico, -a.bank * 0.25 * A);

  patas(o, dt);
  K.listo();
}

function hueso(obj, eje, padre, rx, ry, rz, dx, dy, dz, ex, ey) {
  obj.position.set(dx, eje[0] - (padre ? padre[0] : 0) + dy, eje[1] - (padre ? padre[1] : 0) + dz);
  obj.rotation.set(rx, ry, rz); obj.scale.set(ex, ey, ex); obj.updateMatrix();
}
const aHueso = (K, i, m, eje) => K.pon(i, M1.makeTranslation(0, -eje[0], -eje[1]).premultiply(m));

/** Patas: el pie queda clavado al suelo y la rodilla y el talón se resuelven solos. */
function patas(o) {
  const s = o._s, a = o.anim, A = s.aire, z0 = 0.25 + 0.13 * a.speed, K = o.esq;
  inv.copy(o.rig.matrix).invert();
  for (const l of [0, 1]) {
    const sg = l ? -1 : 1, f = (s.walkPhase + l * 0.5) % 1, apoyo = 0.58;
    let z = PATA.pie[1], y = PATA.pie[0] + s.suelo, dedos = 0, gira = 0;
    if (s.anda > 0.01) {
      const paso = Math.min(0.062, z0 * apoyo * 0.42);
      if (f < apoyo) { const t = f / apoyo; z += lerp(0, paso * (1 - 2 * t), s.anda); if (t > 0.75) { gira = (t - 0.75) * 2.2 * s.anda; y += (t - 0.75) * 0.03 * s.anda; } }
      else { const t = (f - apoyo) / (1 - apoyo); z += paso * (2 * suave(t) - 1) * s.anda; y += Math.sin(t * Math.PI) * 0.030 * s.anda; dedos = Math.sin(t * Math.PI) * 1.1 * s.anda; gira = (0.55 * (1 - t) - 0.25 * Math.sin(t * Math.PI)) * s.anda; }
    }
    // objetivo en el espacio del cuerpo; en vuelo van recogidas atrás, y delante al posarse
    v.set(sg * PATA.x, y, z).applyMatrix4(inv);
    const vy = lerp(0.082, 0.055, s.frena), vz = lerp(-0.092, 0.085, s.frena);
    const ty = lerp(v.y, vy, A), tz = lerp(v.z, vz, A), tx = lerp(v.x, sg * PATA.x, A);
    const [ry, rz] = PATA.rodilla, Lt = PATA.tibia, Ls = PATA.tarso;
    let dy = ty - ry, dz = tz - rz, d = Math.hypot(dy, dz), dm = clamp(d, Math.abs(Lt - Ls) + 0.004, Lt + Ls - 0.0008);
    const dir = Math.atan2(dz, -dy), g = Math.acos(clamp((Lt * Lt + dm * dm - Ls * Ls) / (2 * Lt * dm), -1, 1));
    // el talón va siempre hacia atrás (al posarse, también): ángulos medidos desde -Y hacia +Z
    const at = dir - g, ey = ry - Math.cos(at) * Lt, ez = rz + Math.sin(at) * Lt, as = Math.atan2(tz - ez, -(ty - ey));
    const lat = Math.atan2(tx - sg * PATA.x, Lt + Ls);
    const i = HUESO.pata[l];
    K.pon(i, M.makeRotationX(-at).premultiply(M1.makeRotationZ(lat)).setPosition(sg * PATA.x, ry, rz));
    const ex = sg * PATA.x + Math.sin(lat) * Lt;
    K.pon(i + 1, M.makeRotationX(-as).premultiply(M1.makeRotationZ(lat)).setPosition(ex, ey, ez));
    // el pie contrarresta la inclinación del cuerpo mientras pisa
    const fy = ey - Math.cos(as) * Ls, fz = ez + Math.sin(as) * Ls, fx = lerp(tx, ex + Math.sin(lat) * Ls, A);
    const plano = lerp(-o.rig.rotation.x + gira, lerp(2.75, -0.55, s.frena), A), cur = lerp(dedos, lerp(1.0, -0.1, s.frena), A);
    E.set(plano, sg * 0.16, 0, 'YXZ');
    M2.makeRotationFromEuler(E).setPosition(fx, fy, fz); K.pon(i + 2, M2);
    K.pon(i + 3, M.makeRotationX(cur * 0.7).premultiply(M2));
  }
}
