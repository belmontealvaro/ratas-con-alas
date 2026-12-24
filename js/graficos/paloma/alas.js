// Alas y cola pluma a pluma. Cada pluma tiene su hueso (abierta) y una forma alternativa
// pegada al costado (plegada). El «brazo» es la lámina de coberteras pequeñas.
import * as THREE from 'three';
import { VAINA, seccion, puntoEn } from './perfil.js';
import { uvEn, plumasAla, TIMONERAS, BRAZO, HUESO, HUESOS_BRAZO } from './datos.js';

const V = (a) => new THREE.Vector3(...a);
const mezcla = (a, b, t) => a + (b - a) * t;

/** Media anchura de la pluma en t (0 raíz, 1 punta): punta redonda o afilada. */
function silueta(t, punta) {
  const base = Math.min(1, 0.16 + 2.6 * t), fin = Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (t - (1 - punta * 0.32)) / (punta * 0.32)), 2)), 0.5);
  return base * fin * (1 - (1 - punta) * 0.5 * t * t);
}
// arriba, junto al lomo, las capas se afinan para no levantarse sobre la espalda
const pegado = (ang) => { const t = Math.min(1, Math.max(0, (ang - 0.3) / 0.6)); return 0.3 + 0.7 * t * t * (3 - 2 * t); };
/** Punto de la pluma plegada sobre la vaina del ala. */
function plegadaEn(pl, t, x, largo) {
  const s = mezcla(pl.s0, pl.s1, t), sec = seccion(VAINA, s), radio = Math.max(0.018, (sec[4] + Math.hypot(sec[0] - sec[2], sec[1] - sec[3]) / 2) / 2);
  const ang = mezcla(pl.a0, pl.a1, t * t * (3 - 2 * t) * 0.6 + t * 0.4) + x / radio;
  // el borde de abajo se hunde un poco: así cada pluma monta sobre la siguiente
  return puntoEn(sec, ang, pl.sep * pegado(ang) + 0.0024 * t - Math.max(0, x) * 0.05 - (x * x) * 1.2);
}
/** Posición y giro del hueso de una pluma con el ala plegada. */
export function marcoPlegado(p) {
  const a = V(plegadaEn(p.pl, 0, 0)), b = V(plegadaEn(p.pl, 0.6, 0)), c = V(plegadaEn(p.pl, 0.3, 0.004)), d = V(plegadaEn(p.pl, 0.3, -0.004));
  const z = a.clone().sub(b).normalize(), x = c.sub(d); x.addScaledVector(z, -x.dot(z)).normalize();
  // en la costura, x local apunta hacia abajo del costado (punta del ala abierta) e y hacia fuera
  const y = z.clone().cross(x);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(a);
}

function pluma(m, D, p, hueso, espejo, dh) {
  const [nu, nv] = D.pluma, F = p.pl && marcoPlegado(p), gruesa = nu > 2;
  m.rejilla(nu, nv, (i, j) => {
    const t = Math.pow(j / nv, nv < 4 ? 0.8 : 0.9), k = (i / nu) * 2 - 1, w = silueta(t, p.punta) * p.ancho * 0.5;
    // vexilo asimétrico: el lado que corta el aire es más estrecho
    const asim = p.tipo === 'primaria' ? (k > 0 ? mezcla(1, 0.62, p.orden) : 1.1) : 1, x = k * w * asim;
    const curva = -0.075 * t * t * p.largo - Math.abs(k) * w * 0.10 + (gruesa && i === nu / 2 ? 0.0005 * (1 - t) : 0);
    const o = { p: [x, curva, -t * p.largo], uv: uvEn(p.celda, 0.5 + 0.5 * k * (w / (p.ancho * 0.5)) * 0.98, t), h: [[hueso, 1]] };
    if (F) o.f = plegadaEn(p.pl, t, x, p.largo);
    return o;
  }, { plegado: F, espejo, dh });
}

/** Lámina del brazo: cara de arriba (coberteras pequeñas) y de abajo (axilares claras). */
function brazo(m, D, espejo, dh) {
  const { codo, muneca, mano } = BRAZO, [nu, nv] = D.brazo, I = new THREE.Matrix4();
  // borde de ataque: hombro → muñeca → punta de la mano
  const borde = new THREE.CatmullRomCurve3([[-0.012, 0, 0.022], [0.05, 0, 0.028], [0.108, 0, 0.041], [0.150, 0, 0.040], [0.185, 0, 0.030], [0.222, 0, 0.006]].map(V));
  for (const cara of [1, -1]) {
    const largo = cara > 0 ? 0.050 : 0.072;
    m.rejilla(nu, nv, (i, j) => {
      const u = i / nu, t = j / nv, b = borde.getPoint(u), x = b.x, mu = Math.min(1, Math.max(0, (x - muneca[0]) / (mano[0] - muneca[0])));
      const L = largo * (1 - 0.55 * mu) * (u < 0.05 ? 0.9 : 1), beta = mezcla(0, 1.1, mu * mu);
      const gordo = mezcla(0.0115, 0.0045, u), y = cara * gordo * (Math.sqrt(t) * (1 - t) * 1.6 + 0.0) + (cara > 0 ? 0.0088 * t : -0.0006 * t) - 0.02 * t * t * L;
      const hx = Math.min(1, Math.max(0, (x - codo[0] + 0.02) / 0.04)), hm = Math.min(1, Math.max(0, (x - muneca[0] + 0.016) / 0.032));
      // plegado: la arista va del lomo (hombro) al pecho (muñeca); la mano queda escondida debajo
      const q = Math.min(1, u / 0.62), oculto = Math.max(0, (u - 0.62) / 0.38);
      const sF = mezcla(7.15, 7.75, Math.sin(q * Math.PI * 0.62)) - oculto * 1.6, a = mezcla(0.42, 1.9, q) - oculto * 0.12;
      const capa = cara > 0 && !oculto ? mezcla(-0.007, 0.0142, Math.sin(Math.min(1, t * 2.2) * Math.PI / 2)) : -0.007;
      const borde2 = Math.min(1, Math.min(q * 5, 1 - oculto * 3 + 0.0, (1 - q) * 6 + 0.25));
      const f = puntoEn(seccion(VAINA, sF - t * (cara > 0 && !oculto ? mezcla(1.6, 1.75, q) : 0.9)), a, capa * (capa < 0 ? 1 : Math.max(0.1, borde2) * pegado(a)));
      return { p: [x - Math.sin(-beta) * L * t, y, b.z - Math.cos(beta) * L * t], uv: uvEn(cara > 0 ? 'brazo' : 'bajo', u, t), h: [[HUESO.alas, 1 - hx], [HUESO.alas + 1, hx * (1 - hm)], [HUESO.alas + 2, hm]], f };
    }, { plegado: I_BRAZO, espejo, dh, invertir: cara < 0 });
  }
}
// Con el ala plegada los tres huesos del brazo comparten este marco (ala girada 90° hacia abajo)
export const I_BRAZO = new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(0.066, 0.24, 0.03);

export function hazAlas(m, D, lista) {
  const total = HUESOS_BRAZO + lista.length;
  for (const lado of [0, 1]) {
    const dh = lado * total;
    brazo(m, D, !!lado, dh);
    lista.forEach((p, i) => { if (D.coberteras || p.tipo === 'primaria' || p.tipo === 'secundaria' || p.tipo === 'mayor') pluma(m, D, p, HUESO.alas + HUESOS_BRAZO + i, !!lado, dh); });
    for (const t of TIMONERAS) pluma(m, D, { ...t, punta: 0.55, tipo: 'timonera' }, HUESO.cola[lado] + t.k, !!lado, 0);
  }
}
export const listaPlumas = () => plumasAla(true);
