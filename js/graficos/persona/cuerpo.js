// Pose de caderas, piernas, columna y cabeza: andar y correr sin que patine el pie, sentarse, respirar y mirar.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../../core/utils.js';
import { ANIMACION as A } from './datos.js';
import { dosHuesos } from './ik.js';

const ATRAS = 0.12;               // el apoyo queda más detrás que delante de la cadera, como al andar de verdad
const TAU = Math.PI * 2, G = Math.PI / 180;
const d = new THREE.Vector3(), polo = new THREE.Vector3(), cad = new THREE.Vector3(), tob = new THREE.Vector3();
const qi = new THREE.Quaternion(), qp = new THREE.Quaternion(), qr = new THREE.Quaternion(), e = new THREE.Euler();
const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Trayectoria del tobillo en un ciclo k∈[0,1): devuelve z, y y cabeceo del pie (positivo = talón arriba). */
function pisada(k, apoyo, zancada, fuerza, corre, m, out) {
  const media = zancada / 2, ataque = -17 * G * fuerza * (1 - corre * 0.6), despegue = lerp(48, 62, corre) * G * fuerza;
  if (k < apoyo) {
    const t = k / apoyo;
    out.cabeceo = ataque * (1 - suave(0, 0.18, t)) + despegue * Math.pow(suave(0.5, 1.12, t), 1.25) * 1.02;
    out.z = media - zancada * t; out.y = m.tobillo;
    out.suelo = true;
  } else {
    // vuelo: curva de Hermite que empalma con la velocidad del suelo en los dos extremos
    const t = (k - apoyo) / (1 - apoyo), v = -zancada * (1 - apoyo) / apoyo;
    const t2 = t * t, t3 = t2 * t;
    out.z = (2 * t3 - 3 * t2 + 1) * -media + (t3 - 2 * t2 + t) * v + (-2 * t3 + 3 * t2) * media + (t3 - t2) * v;
    out.cabeceo = lerp(despegue * 0.93, ataque, suave(0.05, 0.85, t));
    out.y = m.tobillo + Math.sin(Math.PI * Math.pow(t, 0.8)) * lerp(0.035, 0.2, corre) * fuerza;
    out.suelo = false;
  }
  out.z -= ATRAS * zancada;
  // el pie rueda sobre la puntera o sobre el talón
  const c = Math.cos(out.cabeceo), s = Math.sin(out.cabeceo), pz = out.cabeceo > 0 ? m.punta : -m.talon, h = m.tobillo;
  out.z += pz + (-pz * c + h * s);
  out.y += -h + (h * c + pz * s);
  return out;
}
const PIE = [{}, {}];

export function posarCuerpo(p, dt) {
  const { huesos: h, anim: a, _s: s, medidas: m } = p;
  const esc = p.scale.y * p.body.scale.y, u = a.speed / esc;       // velocidad en unidades del esqueleto
  const corre = suave(1.9, 3.2, u), fuerza = clamp(u / 1.1, 0, 1), sit = s.sit;
  const apoyo = lerp(A.apoyoAndar, A.apoyoCorrer, corre), cadencia = lerp(0.56 + 0.36 * u, 1.1 + 0.2 * u, corre);
  s.ciclo = (s.ciclo + cadencia * dt * (u > 0.02 ? 1 : 0)) % 1;
  s.phase = s.ciclo * TAU;
  const zancada = u * apoyo / cadencia, c1 = Math.cos(s.phase), s1 = Math.sin(s.phase), quieto = (1 - fuerza) * (1 - sit);
  const vaiven = Math.sin(s.t * 0.45 + s.parpadeo) * quieto;     // de pie, el peso pasa de una pierna a otra

  // Pies
  for (let i = 0; i < 2; i++) pisada((s.ciclo + i * 0.5) % 1, apoyo, zancada, fuerza, corre, m, PIE[i]);

  // Pelvis: arco del paso, limitada por lo que alcanzan las piernas apoyadas
  let y = m.cadera - 0.012 - 0.012 * fuerza - 0.02 * corre - 0.016 * fuerza * (1 - corre) * Math.cos(2 * s.phase + 0.7) + 0.04 * corre * Math.cos(2 * s.phase - 1.6);
  const L = (m.muslo + m.espinilla) * 0.992;
  for (const f of PIE) if (f.suelo) y = Math.min(y, f.y + Math.sqrt(Math.max(0.05, L * L - f.z * f.z)));
  s.y = s.y === undefined ? y : damp(s.y, y, 45, dt);
  const yaw = 0.1 * c1 * fuerza, ladeo = 0.045 * s1 * fuerza * (1 - corre * 0.5) + vaiven * 0.03;
  h.Pelvis.position.set((-0.022 * s1 * fuerza + vaiven * 0.022) * (1 - sit), lerp(s.y, A.asiento / p.body.scale.y, sit), lerp(0, -0.1, sit));
  const sentado = p.opts.rol === 'diner' ? 0.02 : -0.16;           // al banco se recuesta; a la mesa se arrima
  e.set(lerp(0.02 + 0.09 * corre, sentado, sit), yaw * (1 - sit), ladeo * (1 - sit));
  h.Pelvis.quaternion.copy(qp.setFromEuler(e));

  piernas(p, sit, fuerza);

  // Columna: contragira para que hombros y mirada sigan al frente
  const resp = Math.sin(s.t * 1.7) * 0.012, inclina = lerp(0.015 + 0.05 * corre, p.opts.rol === 'diner' ? 0.06 : 0.05, sit);
  h.Spine.rotation.set(inclina, -yaw * 0.7, -ladeo * 0.6);
  h.Spine1.rotation.set(inclina * 0.8, -yaw * 0.75, -ladeo * 0.4);
  h.Spine2.rotation.set(inclina * 0.5 - resp, -yaw * 0.55, 0);
  cabeza(p, dt, yaw, sit, corre, inclina);
}

function piernas({ huesos: h, medidas: m, opts, _s: s }, sit, fuerza) {
  qi.copy(h.Pelvis.quaternion).invert();
  for (let i = 0; i < 2; i++) {
    const l = i ? 'L' : 'R', lado = i ? 1 : -1, f = PIE[i], muslo = h[`${l}_Thigh`], rod = h[`${l}_Calf`], pie = h[`${l}_Foot`];
    const abre = opts.granny ? 0.075 : 0.13;
    tob.set(lado * lerp(m.pieX, 0.075, fuerza * 0.9), f.y, f.z);
    if (sit > 0.001) { d.set(lado * abre, m.tobillo, 0.33 + (s.parpadeo > 3 ? lado * 0.045 : 0)); tob.lerp(d, sit); if (sit < 0.98) tob.y += 0.02 * Math.sin(sit * Math.PI); }
    cad.copy(muslo.position).applyQuaternion(h.Pelvis.quaternion).add(h.Pelvis.position);
    d.subVectors(tob, cad).applyQuaternion(qi);
    polo.set(lado * lerp(0.1, opts.granny ? 0.05 : 0.22, sit), lerp(0, 0.6, sit), 1);
    const flex = dosHuesos(d, polo, m.muslo, m.espinilla, 1, muslo.quaternion);
    rod.rotation.set(flex, 0, 0);
    // el pie mantiene su cabeceo respecto al suelo, con las puntas un poco hacia fuera
    const cab = f.cabeceo * (1 - sit);
    qr.multiplyQuaternions(h.Pelvis.quaternion, muslo.quaternion).multiply(rod.quaternion).invert();
    pie.quaternion.copy(qr).multiply(qp.setFromEuler(e.set(cab, lado * 0.09, 0, 'YXZ')));
    e.order = 'XYZ';
    h[`${l}_Toe0`].rotation.x = f.suelo || cab > 0 ? -Math.max(0, cab) * 0.9 : 0;
  }
}

function cabeza({ huesos: h, _s: s, anim: a, opts, atrezo }, dt, yaw, sit, corre, inclina) {
  const mi = s.mira;
  if (s.t > mi.hasta) {
    mi.hasta = s.t + 1.6 + Math.random() * 4;
    const suelta = Math.random() < 0.65;
    mi.ox = suelta ? (Math.random() - 0.5) * 1.1 : 0; mi.oy = suelta ? Math.random() * 0.22 - 0.06 : 0.02;
  }
  let gx = mi.ox * (1 - corre * 0.7), gy = mi.oy + corre * 0.12;
  if (atrezo.libro) { gx = mi.ox * 0.12; gy = 0.42; }
  if (a.photo > 0) { gx = 0; gy = 0.02; }
  if (a.eat > 0) { gx *= 0.2; gy = 0.18; }
  if (a.angry > 0) { gx = 0; gy = -0.42; }
  mi.x = damp(mi.x, gx, 5, dt); mi.y = damp(mi.y, gy, 5, dt);
  const recta = -inclina * 1.8 - (sit * (opts.rol === 'diner' ? 0 : -0.16));
  const ritmo = a.play > 0 ? Math.sin(s.t * 3) * 0.09 * a.play : 0;
  h.Neck.rotation.set((mi.y + recta) * 0.4, mi.x * 0.35 + yaw * 0.4, ritmo * 0.4);
  h.Head.rotation.set((mi.y + recta) * 0.6, mi.x * 0.6 + yaw * 0.6, ritmo * 0.6 + mi.x * 0.06);
  // Parpadeo y boca
  s.cierra = (s.cierra ?? 1) - dt;
  if (s.cierra < -0.13) s.cierra = 1.5 + Math.random() * 4;
  const k = s.cierra < 0 ? Math.sin(Math.min(1, -s.cierra / 0.13) * Math.PI) : 0;
  for (const l of 'LR') { const b = h[`${l}EyeBlinkTop`]; b.position.y = b.userData.pos0.y - 0.0125 * k; }
  const grita = a.angry > 0 ? 0.12 + 0.1 * Math.sin(s.t * 13) : a.eat > 0 ? 0.05 + 0.05 * Math.sin(s.t * 9) : 0;
  h.MJaw.rotation.x = damp(h.MJaw.rotation.x, grita, 18, dt);
}
