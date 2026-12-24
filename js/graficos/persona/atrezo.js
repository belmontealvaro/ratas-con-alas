// Atrezo: cámara, acordeón, carpeta, bolsa de pan, libro y paraguas. Cada objeto es una sola malla con color por vértice.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { damp, lerp, pick } from '../../core/utils.js';

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
const MATE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
const TELA = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
const TELAS_PARAGUAS = [0x15171a, 0x6d1f24, 0x1f3354, 0x8a6f2a, 0x24483a];
const guardadas = new Map();

// Funde [geometría, color] en una sola (y la guarda: el atrezo repetido comparte geometría)
function fundir(clave, partes) {
  if (!guardadas.has(clave)) {
    guardadas.set(clave, mergeGeometries(partes().map(([g, color]) => {
      g = g.index ? g.toNonIndexed() : g;
      const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(a, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
      return g;
    })));
  }
  return guardadas.get(clave);
}
function pieza(clave, partes, mat = MAT) {
  const m = new THREE.Mesh(fundir(clave, partes), mat);
  m.castShadow = m.receiveShadow = true; m.userData.dynamic = true;
  return m;
}
const caja = (x, y, z, r = 0.006) => new RoundedBoxGeometry(x, y, z, 2, r);
const cil = (a, b, l, s = 14) => new THREE.CylinderGeometry(a, b, l, s);

export function ponerAtrezo(p, { tourist, busker, director, granny, rol }) {
  const h = p.huesos, at = p.atrezo;
  if (tourist) {
    p.cam = at.camara = pieza('camara', () => [
      [caja(0.128, 0.078, 0.05, 0.01), 0x17181a], [caja(0.045, 0.022, 0.035, 0.006).translate(0, 0.045, 0), 0x1d1e20],
      [cil(0.031, 0.033, 0.045, 20).rotateX(Math.PI / 2).translate(0.005, -0.002, 0.045), 0x0d0d0e], [cil(0.034, 0.034, 0.012, 20).rotateX(Math.PI / 2).translate(0.005, -0.002, 0.058), 0x3b3c40],
      [cil(0.007, 0.007, 0.008, 10).translate(-0.045, 0.043, 0), 0xa8aaad]]);
    const curva = new THREE.CatmullRomCurve3([[-0.05, -0.2, 0.15], [-0.085, -0.02, 0.135], [-0.088, 0.13, 0.055], [-0.055, 0.185, -0.05], [0.055, 0.185, -0.05], [0.088, 0.13, 0.055], [0.085, -0.02, 0.135], [0.05, -0.2, 0.15]].map((v) => new THREE.Vector3(...v)));
    at.correa = pieza('correa', () => [[new THREE.TubeGeometry(curva, 40, 0.006, 5), 0x1b1b1d]], MATE);
    h.Spine2.add(at.camara, at.correa);
    at.subida = 0;
  }
  if (busker) ponerAcordeon(p, h);
  if (director) {
    at.carpeta = pieza('carpeta', () => [[caja(0.012, 0.31, 0.235, 0.004), 0x7a2b22], [new THREE.BoxGeometry(0.008, 0.295, 0.222).translate(0.008, 0.002, 0.004), 0xe9e4d6], [caja(0.004, 0.31, 0.235, 0.002).translate(0.014, 0, 0), 0x7a2b22]]);
    at.carpeta.position.set(0.035, -0.115, -0.01); at.carpeta.rotation.x = Math.PI / 2 + 0.75;
    h.R_Hand.add(at.carpeta);
  }
  if (granny && rol !== 'diner') {
    at.bolsa = pieza('bolsa', () => [[papel(), 0xb08a5c], [cil(0.028, 0.03, 0.2, 9).rotateZ(0.25).translate(0.015, 0.09, 0), 0xb9793a], [cil(0.026, 0.028, 0.16, 9).rotateZ(-0.3).translate(-0.02, 0.08, 0.01), 0xc48a48]], MATE);
    if (rol === 'feeder') { at.bolsa.position.set(-0.02, 0.745, 0.17); p.body.add(at.bolsa); }
    else { at.bolsa.position.set(0, -0.24, 0); h.R_Hand.add(at.bolsa); }
  }
  if (rol === 'reader') {
    at.libro = pieza('libro', () => [-1, 1].flatMap((s) => [
      [caja(0.142, 0.21, 0.005, 0.002).rotateY(-s * 0.3).translate(s * 0.07, 0, -0.02), 0x29435c],
      [caja(0.132, 0.198, 0.013, 0.004).rotateY(-s * 0.3).translate(s * 0.066, 0, -0.011), 0xe6dfcd],
      ...[...Array(13)].map((_, i) => [new THREE.PlaneGeometry(i === 12 ? 0.05 : 0.1, 0.0022).rotateY(-s * 0.3).translate(s * 0.066, 0.078 - i * 0.0125, -0.0035), 0x8d8a84])]), MATE);
    at.libro.position.set(0, -0.12, 0.35); at.libro.rotation.x = -0.75 + Math.PI; at.libro.rotation.z = Math.PI;
    h.Spine2.add(at.libro);
  }
}

// Bolsa de papel arrugada, abierta por arriba
function papel() {
  const g = new THREE.CylinderGeometry(0.075, 0.062, 0.17, 18, 7, true).scale(1, 1, 0.68), v = g.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const a = Math.atan2(v.getZ(i), v.getX(i)), y = v.getY(i), r = 1 + 0.07 * Math.sin(a * 5 + y * 40) + 0.05 * Math.sin(a * 9 - y * 70);
    v.setX(i, v.getX(i) * r); v.setZ(i, v.getZ(i) * r); if (y > 0.08) v.setY(i, y + 0.012 * Math.sin(a * 7));
  }
  g.computeVertexNormals();
  return g;
}

function ponerAcordeon(p, h) {
  const at = p.atrezo, g = at.acordeon = p.accordion = new THREE.Group();
  const lado = (s) => pieza('acordeon' + s, () => [
    [caja(0.085, 0.33, 0.17, 0.014), 0x6e1217], [caja(0.012, 0.29, 0.13, 0.004).translate(-s * 0.04, 0, 0), 0xb9a06a],
    ...(s > 0 ? [...Array(5)].flatMap((_, f) => [...Array(3)].map((_, c) => [cil(0.006, 0.006, 0.012, 8).rotateX(Math.PI / 2).translate(-0.022 + c * 0.022, 0.1 - f * 0.05, 0.088), 0xe8e4da]))
      : [[caja(0.05, 0.31, 0.012, 0.003).translate(-0.045, 0, 0.082), 0xefeade], ...[...Array(14)].map((_, i) => [new THREE.BoxGeometry(0.03, 0.009, 0.012).translate(-0.036, -0.138 + i * 0.0212, 0.09), 0x101011])])]);
  p.accK = [lado(-1), lado(1)];
  p.bellows = pieza('fuelle', () => [...Array(11)].map((_, i) => [caja(0.0125, i % 2 ? 0.285 : 0.31, i % 2 ? 0.135 : 0.155, 0.003).translate(-0.0625 + i * 0.0125, 0, 0), i % 2 ? 0x8d1d22 : 0x1a1614]), MATE);
  g.add(...p.accK, p.bellows);
  g.position.set(0, -0.17, 0.225);
  h.Spine2.add(g);
  at.fuelle = 0;
}

export function crearParaguas() {
  const color = pick(TELAS_PARAGUAS);
  const g = new THREE.Group();
  g.add(pieza('paraguas' + color, () => [
    [lona(), color], [cil(0.006, 0.006, 1.02, 8).translate(0, -0.19, 0), 0x55585c], [cil(0.013, 0.013, 0.13, 10).translate(0, -0.72, 0), 0x3a2416],
    [new THREE.TorusGeometry(0.032, 0.012, 7, 12, Math.PI).rotateX(Math.PI).translate(0.032, -0.785, 0), 0x3a2416], [cil(0.002, 0.006, 0.05, 6).translate(0, 0.345, 0), 0x2a2a2c],
    ...[...Array(8)].map((_, i) => [cil(0.0025, 0.0025, 0.36, 4).translate(0, 0.18, 0).rotateZ(-1.12).translate(0.012, 0.12, 0).rotateY(-(i * Math.PI) / 4), 0x77797c])], TELA));
  g.position.set(0.24, 1.95, 0.2);
  g.rotation.set(0.05, 0, 0.03);
  g.visible = false;
  return g;
}

// Tela tensada entre ocho varillas: cae más hacia el borde y hace ondas entre varilla y varilla
function lona() {
  const N = 48, R = 9, pos = [], idx = [];
  for (let r = 0; r <= R; r++) for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, t = r / R, entre = Math.abs(Math.sin(a * 4)), rad = 0.6 * Math.sin(t * 1.35) / Math.sin(1.35) * (1 - 0.07 * entre * t);
    pos.push(Math.cos(a) * rad, 0.32 - 0.27 * (1 - Math.cos(t * 1.35)) / (1 - Math.cos(1.35)) + 0.018 * entre * t, Math.sin(a) * rad);
    if (r && i) { const b = r * (N + 1) + i; idx.push(b - N - 2, b, b - 1, b - N - 2, b - N - 1, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const ojo = new THREE.Vector3();
export function moverAtrezo({ atrezo: at, huesos: h, anim: a, _s: s, bellows, accK }, dt) {
  if (at.camara) {
    at.subida = damp(at.subida, a.photo > 0 && a.angry <= 0 ? 1 : 0, 9, dt);
    ojo.set(0.01, 0.075, 0.2).applyQuaternion(h.Head.quaternion).add(h.Head.position).applyQuaternion(h.Neck.quaternion).add(h.Neck.position);
    at.camara.position.set(0, -0.215, 0.165).lerp(ojo, at.subida);
    at.camara.rotation.x = lerp(0.12, 0, at.subida);
    at.correa.visible = at.subida < 0.3;
  }
  if (at.acordeon) {
    const k = at.fuelle = 0.03 + (Math.sin(s.t * (1.4 + a.play * 1.6)) + 1) * (0.012 + a.play * 0.045), ancho = 0.075 + k;
    accK[0].position.x = -0.045 - ancho; accK[1].position.x = 0.045 + ancho;
    accK[0].rotation.z = 0.25 * k; accK[1].rotation.z = -0.25 * k;
    bellows.scale.x = ancho * 2 / 0.137;
  }
}
