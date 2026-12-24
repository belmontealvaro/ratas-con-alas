// Piezas sueltas de los coches (ruedas, pasos de rueda, retrovisores, tiradores,
// limpiaparabrisas, matrículas), colocadas sobre la carrocería ya calculada.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { pinta, placa, unir } from '../paleta.js';
import { UV_PINTURA } from './piel.js';
import { ARCO, EJE, RUEDA } from './datos.js';

const DENTRO = 0.44;                         // |x| donde acaba el hueco de la rueda
const cil = (r, l, n = 24, x = 0, r2 = r, abierto = false) => new THREE.CylinderGeometry(r2, r, l, n, 1, abierto).rotateZ(-Math.PI / 2).translate(x, 0, 0);
const caja = (w, h, d, r = 0.01) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

/** Rueda con el eje en X; la cara vista es +x. simple = versión lejana. */
export function rueda(radios, simple = false) {
  const R = RUEDA, n = simple ? 14 : 36, v = (r, x) => new THREE.Vector2(r, x);
  const perfil = simple ? [v(0.2, -0.1), v(R, -0.09), v(R, 0.09), v(0.225, 0.1)]
    : [v(0.21, -0.1), v(0.27, -0.11), v(R - 0.03, -0.108), v(R - 0.006, -0.09), v(R, -0.06), v(R, -0.045), v(R - 0.009, -0.043), v(R - 0.009, -0.035), v(R, -0.033), v(R, -0.006), v(R - 0.009, -0.004), v(R - 0.009, 0.004), v(R, 0.006), v(R, 0.033), v(R - 0.009, 0.035), v(R - 0.009, 0.043), v(R, 0.045), v(R, 0.06), v(R - 0.006, 0.09), v(R - 0.03, 0.108), v(0.285, 0.112), v(0.28, 0.108), v(0.245, 0.108), v(0.224, 0.1)];
  const torno = (p, k) => new THREE.LatheGeometry(p, k).rotateZ(-Math.PI / 2);
  const l = [pinta(torno(perfil, n), 'goma')];
  l.push(pinta(torno(simple ? [v(0.225, 0.1), v(0.2, 0.06), v(0, 0.06)] : [v(0.224, 0.1), v(0.222, 0.106), v(0.21, 0.106), v(0.2, 0.09), v(0.196, 0.0), v(0.19, -0.06)], n), 'llanta'));
  if (simple) return unir(l);
  l.push(pinta(cil(0.2, 0.01, 24, -0.03), 'hueco'), pinta(cil(0.145, 0.012, 24, 0.02), 'disco'), pinta(cil(0.06, 0.06, 16, 0.03), 'hierro'));
  // radios: disco con ventanas y canto biselado
  const forma = new THREE.Shape(); forma.absarc(0, 0, 0.206, 0, Math.PI * 2);
  for (let i = 0; i < radios; i++) {
    const a = (i / radios) * Math.PI * 2, m = Math.PI / radios, g = new THREE.Path(), pol = (r, t) => [Math.cos(a + t) * r, Math.sin(a + t) * r];
    const da = m * 0.7, db = m * (radios > 5 ? 0.42 : 0.38);
    g.moveTo(...pol(0.186, -da)); g.quadraticCurveTo(...pol(0.2, 0), ...pol(0.186, da));
    g.quadraticCurveTo(...pol(0.13, db * 1.1), ...pol(0.075, db)); g.quadraticCurveTo(...pol(0.066, 0), ...pol(0.075, -db)); g.quadraticCurveTo(...pol(0.13, -db * 1.1), ...pol(0.186, -da));
    forma.holes.push(g);
  }
  const disco = new THREE.ExtrudeGeometry(forma, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 1, curveSegments: 5 }).rotateY(Math.PI / 2).translate(0.066, 0, 0);
  // los radios se hunden hacia el centro
  const p = disco.attributes.position;
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getY(i), p.getZ(i)); p.setX(i, p.getX(i) - 0.022 * (1 - (r / 0.206) ** 2)); }
  disco.computeVertexNormals();
  l.push(pinta(disco, 'llanta'), pinta(cil(0.034, 0.012, 20, 0.078, 0.03), 'llantaOscura'));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; l.push(pinta(cil(0.008, 0.012, 6, 0.074).translate(0, Math.cos(a) * 0.05, Math.sin(a) * 0.05), 'cromo')); }
  return unir(l);
}

/** Buscadores de superficie: x del costado en (y, z), y del techo en (x, z), z del morro o la zaga en (x, y). */
export function tanteo(f) {
  const corta = (g, a, b) => { for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (g(m) < 0) a = m; else b = m; } return a; };
  return { x: (y, z) => corta((x) => f(x, y, z), 0.2, 1.1), y: (x, z) => corta((y) => f(x, y, z), 0.5, 1.6), z: (x, y, s) => s * corta((z) => f(x, y, z * s), 1, 2.3) };
}

/** Piezas pintadas del color del coche (van con la carrocería). */
export function piezasPintadas(S, sup) {
  const l = [], zr = S.luna[0] - 0.34, yr = S.cintura[0] + 0.1;
  for (const s of [-1, 1]) {
    const e = new THREE.SphereGeometry(1, 16, 10).scale(0.098, 0.066, 0.07), p = e.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) < -0.025) p.setZ(i, -0.025);
    e.computeVertexNormals();
    l.push(e.translate(s * (sup.x(yr - 0.04, zr) + 0.13), yr, zr));
    S.puertas.slice(1).forEach((z) => { const y = S.cintura[0] - 0.08, zz = z + 0.16; l.push(caja(0.022, 0.024, 0.15, 0.009).translate(s * (sup.x(y, zz) + 0.012), y, zz)); });
  }
  const g = unir(l), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...UV_PINTURA);
  return g;
}

/** Piezas de la paleta. lejos = solo lo que se nota a distancia (incluye ruedas simples). */
export function piezasOscuras(S, sup, matricula, lejos = false) {
  const l = [], pon = (g, m) => l.push(pinta(g, m)), n = lejos ? 12 : 28;
  for (const sz of [-1, 1]) for (const s of [-1, 1]) {
    // hueco de la rueda: cilindro visto por dentro y su fondo
    const h = new THREE.CylinderGeometry(ARCO + 0.004, ARCO + 0.004, 0.38, n, 1, true, -0.2, Math.PI + 0.4).rotateZ(Math.PI / 2).translate(s * (DENTRO + 0.17), RUEDA, sz * EJE);
    const ix = h.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
    pon(h, 'bajos');
    pon(new THREE.CircleGeometry(ARCO + 0.01, n, -0.2, Math.PI + 0.4).rotateY(s * Math.PI / 2).translate(s * DENTRO, RUEDA, sz * EJE), 'hueco');
    if (!lejos) pon(labio(sup, s, sz * EJE), S.plastico > 0.35 ? 'plastico' : 'negro');
  }
  for (const [w, z, d] of [[0.86, 0, 3.7], [1.5, 0, 1.7]]) pon(new THREE.BoxGeometry(w, 0.1, d).translate(0, S.plastico > 0.35 ? 0.28 : 0.24, z), 'bajos');
  for (const s of [1, -1]) {
    const y = s > 0 ? 0.548 : 0.752, saliente = (h) => Math.max(...[0, 0.13, 0.25].map((x) => Math.abs(sup.z(x, h, s)))), a = saliente(y + 0.054), b = saliente(y - 0.054);
    const g = placa(matricula).rotateX(-Math.atan2(b - a, 0.108)); if (s < 0) g.rotateY(Math.PI);      // inclinada como la chapa
    l.push(g.translate(0, y, s * ((a + b) / 2 + 0.014)));
  }
  if (lejos) return unir(l);
  const zr = S.luna[0] - 0.34, yr = S.cintura[0] + 0.1;
  for (const s of [-1, 1]) {
    const x = sup.x(yr - 0.04, zr);
    pon(new THREE.CircleGeometry(1, 18).scale(0.082, 0.054, 1).rotateY(Math.PI).translate(s * (x + 0.13), yr, zr - 0.0265), 'espejo');
    pon(caja(0.11, 0.028, 0.045).translate(s * (x + 0.035), yr - 0.05, zr), 'plastico');
    // limpiaparabrisas
    const x0 = s > 0 ? 0.05 : -0.55, zb = S.luna[0], a = new THREE.Vector3(x0, sup.y(x0, zb - 0.03) + 0.012, zb - 0.03), b = new THREE.Vector3(x0 + 0.5, sup.y(Math.min(0.55, x0 + 0.5), zb - 0.14) + 0.012, zb - 0.14);
    const c = a.clone().lerp(b, 0.5); c.y = sup.y(c.x, c.z) + 0.016;
    pon(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, c.multiplyScalar(2).sub(a.clone().add(b).multiplyScalar(0.5)), b), 8, 0.007, 4), 'negro');
    if (S.barras) pon(new THREE.CapsuleGeometry(0.014, 1.5, 3, 8).rotateX(Math.PI / 2).translate(s * 0.545, sup.y(0.545, -0.6) + 0.028, -0.6), 'aluminio');
  }
  pon(new THREE.CylinderGeometry(0.003, 0.006, 0.2, 6).rotateX(-0.9).translate(0, 1.485, -1.3), 'negro');
  pon(new THREE.CylinderGeometry(0.026, 0.026, 0.12, 14).rotateX(Math.PI / 2).translate(-0.5, 0.262, -1.88), 'cromo');
  const zl = sup.z(0.15, 1.06, -1);
  pon(caja(0.34, 0.012, 0.014, 0.005).rotateZ(0.05).translate(0.12, S.trasera[0] + 0.05, zl - 0.016), 'negro');
  return unir(l);
}

// Reborde del paso de rueda, siguiendo la curva de la chapa
function labio(sup, s, zc) {
  const pts = [];
  for (let i = 0; i <= 26; i++) { const a = -0.16 + (Math.PI + 0.32) * i / 26, y = RUEDA + Math.sin(a) * ARCO, z = zc + Math.cos(a) * ARCO; pts.push(new THREE.Vector3(s * (sup.x(Math.max(0.24, y), z) - 0.002), y, z)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.011, 5);
}
