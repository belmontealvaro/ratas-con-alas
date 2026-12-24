// Humano procedural low-poly con animación de andar, sentarse,
// enfadarse (puño), tirar migas y espantar. Origen en los pies, mira a +Z.
import * as THREE from 'three';
import { pick, damp, lerp, clamp } from '../core/utils.js';

const SKIN = [0xf1c7a5, 0xe0ac86, 0xc68a62, 0x8d5a3b, 0x6a4028, 0xf5d6bd];
const HAIR = [0x2a1d14, 0x5a3a22, 0x9a6a3a, 0xd9b36a, 0x1a1a1a, 0x8a8a8a, 0xb04a2a];
const TOPS = [0x3a5a8a, 0xb03a3a, 0x3a7a4a, 0xd9a03a, 0x6a3a7a, 0xe8e2d6, 0x2a2a2a, 0x8a6a4a, 0x4a8aa8, 0xd96a8a];
const BOTTOMS = [0x2a3a5a, 0x3a3a3a, 0x6a5a4a, 0x1a1a2a, 0x8a7a6a, 0x4a4a6a];

const PIERNA = 0.9;
const GESTO = 20;               // rapidez con la que los brazos cambian de postura

const mats = new Map();
const M = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })); return mats.get(c); };

export class HumanModel extends THREE.Group {
  constructor({ kid = false, granny = false, tourist = false, busker = false, director = false, rol = '' } = {}) {
    super();
    const skin = pick(SKIN);
    const hair = granny ? 0xd8d8d8 : pick(HAIR);
    const top = granny ? 0x6a4a7a : director ? 0x27364f : pick(TOPS);
    const bottom = granny ? 0x4a4a5a : director ? 0x1f2a3d : pick(BOTTOMS);
    const shoes = pick([0x1a1a1a, 0x5a3a22, 0xe8e8e8]);

    const add = (p, geo, color, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, M(color)); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m;
    };
    this.body = new THREE.Group(); this.add(this.body);

    // Piernas
    this.legs = [];
    for (const s of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(s * 0.1, 0.9, 0); this.body.add(hip);
      add(hip, new THREE.BoxGeometry(0.14, 0.45, 0.16).translate(0, -0.225, 0), bottom);
      const knee = new THREE.Group(); knee.position.y = -0.45; hip.add(knee);
      add(knee, new THREE.BoxGeometry(0.13, 0.42, 0.14).translate(0, -0.21, 0), bottom);
      add(knee, new THREE.BoxGeometry(0.13, 0.07, 0.26).translate(0, -0.44, 0.05), shoes);
      hip.userData.knee = knee;
      this.legs.push(hip);
    }
    // Torso
    this.torso = new THREE.Group(); this.torso.position.y = 0.9; this.body.add(this.torso);
    const t = add(this.torso, new THREE.BoxGeometry(0.42, 0.58, 0.24).translate(0, 0.29, 0), top);
    if (granny) add(this.torso, new THREE.BoxGeometry(0.46, 0.35, 0.28).translate(0, -0.05, 0), top); // falda/abrigo
    this.torsoMesh = t;
    // Cabeza
    this.headG = new THREE.Group(); this.headG.position.y = 0.62; this.torso.add(this.headG);
    add(this.headG, new THREE.CylinderGeometry(0.06, 0.07, 0.08, 8).translate(0, 0.02, 0), skin);
    this.head = add(this.headG, new THREE.SphereGeometry(0.13, 12, 10).translate(0, 0.17, 0), skin);
    add(this.headG, new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, 0.19, -0.01), hair);
    for (const s of [-1, 1]) add(this.headG, new THREE.SphereGeometry(0.018, 6, 4), 0x1a1a1a, s * 0.05, 0.19, 0.12);
    if (granny || (!director && Math.random() < 0.2)) {
      // sombrero / boina
      add(this.headG, new THREE.CylinderGeometry(0.15, 0.15, 0.05, 12).translate(0, 0.31, 0), granny ? 0x3a2a4a : pick(TOPS));
    }
    // Brazos
    this.arms = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(s * 0.27, 0.54, 0); this.torso.add(sh);
      add(sh, new THREE.BoxGeometry(0.11, 0.33, 0.12).translate(0, -0.165, 0), top);
      const el = new THREE.Group(); el.position.y = -0.33; sh.add(el);
      add(el, new THREE.BoxGeometry(0.1, 0.3, 0.1).translate(0, -0.15, 0), top);
      add(el, new THREE.BoxGeometry(0.09, 0.09, 0.09).translate(0, -0.33, 0), skin);
      sh.userData.el = el;
      this.arms.push(sh);
    }
    if (tourist) {
      // cámara de fotos y gorra
      const cam = add(this.arms[1].userData.el, new THREE.BoxGeometry(0.14, 0.09, 0.07).translate(0, -0.36, 0.08), 0x1a1a1a);
      add(this.arms[1].userData.el, new THREE.CylinderGeometry(0.03, 0.03, 0.05, 8).rotateX(Math.PI / 2).translate(0, -0.36, 0.13), 0x3a3a3a);
      add(this.headG, new THREE.CylinderGeometry(0.15, 0.15, 0.06, 12).translate(0, 0.3, 0), 0xe84a3a);
      add(this.headG, new THREE.BoxGeometry(0.2, 0.02, 0.14).translate(0, 0.28, 0.15), 0xe84a3a);
      this.cam = cam;
    }
    if (busker) {
      this.accordion = new THREE.Group();
      this.accordion.position.set(0, 0.25, 0.22);
      const k1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.2), M(0xb03a2e));
      const k2 = k1.clone(); k1.position.x = -0.17; k2.position.x = 0.17;
      this.bellows = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.18), M(0x1a1a1a));
      this.accordion.add(k1, k2, this.bellows);
      this.accordion.traverse((o) => { o.castShadow = true; });
      this.torso.add(this.accordion);
      this.accK = [k1, k2];
      add(this.headG, new THREE.CylinderGeometry(0.15, 0.15, 0.05, 12).translate(0, 0.31, 0), 0x2a2a2a);
    }
    if (director) {
      // camisa, corbata y carpeta
      add(this.torso, new THREE.BoxGeometry(0.15, 0.36, 0.02).translate(0, 0.39, 0.12), 0xf4f4f0);
      add(this.torso, new THREE.BoxGeometry(0.05, 0.32, 0.02).translate(0, 0.39, 0.135), 0xb03a3a);
      add(this.arms[0].userData.el, new THREE.BoxGeometry(0.05, 0.32, 0.24).translate(0, -0.3, 0.08), 0xd9a03a);
    }
    if (rol === 'reader') {
      // el periódico, abierto entre las manos
      this.diario = new THREE.Group(); this.diario.position.set(0, 0.3, 0.52); this.diario.rotation.x = -0.45; this.torso.add(this.diario);
      for (const s of [-1, 1]) {
        const hoja = new THREE.Group(); hoja.rotation.y = s * 0.3; this.diario.add(hoja);
        add(hoja, new THREE.BoxGeometry(0.27, 0.36, 0.008), 0xe9e6dc, s * 0.135);
        for (const [y, alto] of [[0.13, 0.05], [0.04, 0.07], [-0.08, 0.1]]) add(hoja, new THREE.BoxGeometry(0.21, alto, 0.002), 0xb9b5a8, s * 0.135, y, 0.006);
      }
    }
    if (granny) {
      // bolsa de pan
      const bag = add(this.arms[0].userData.el, new THREE.BoxGeometry(0.18, 0.2, 0.1).translate(0, -0.45, 0.05), 0xd9c08a);
      bag.castShadow = true;
    }

    // Paraguas (se abre cuando llueve)
    this.umbrella = new THREE.Group();
    this.umbrella.position.set(0.25, 1.95, 0.3);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.28, 8, 1, true), new THREE.MeshStandardMaterial({ color: pick([0x1a1a1a, 0x9b2d2d, 0x2d4a7b, 0xe8c84a, 0x2d6a4f]), side: THREE.DoubleSide, roughness: 0.6 }));
    canopy.position.y = 0.32; canopy.castShadow = true;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.75, 5), M(0x2a2a2a));
    stick.position.y = 0.0;
    this.umbrella.add(canopy, stick);
    this.umbrella.visible = false;
    this.add(this.umbrella);

    if (kid) this.scale.setScalar(0.62);
    this.kid = kid;
    this.height = (kid ? 0.62 : 1) * 1.85;
    this.anim = { speed: 0, sit: 0, angry: 0, throw: 0, shoo: 0, eat: 0, wipe: 0, photo: 0, play: 0 };
    this._s = { phase: Math.random() * 6, sit: 0, t: 0 };
  }

  headTopLocal() { return 0.9 + 0.62 + 0.31; }

  update(dt) {
    const a = this.anim, s = this._s;
    s.t += dt;
    // la zancada sale del largo de la pierna y la cadencia, de la velocidad: así el pie apoyado no patina
    const v = a.speed / this.scale.y, abre = lerp(0.42, 0.8, clamp((v - 1.5) / 3, 0, 1)) * Math.min(1, v);
    if (abre > 0.001) s.phase += v * dt * Math.PI * 2 / (4 * PIERNA * Math.sin(abre));
    s.sit = damp(s.sit, a.sit, 6, dt);
    const sw = Math.sin(s.phase) * abre, paso = Math.cos(s.phase) * abre;      // paso: qué pierna va por el aire (dobla la rodilla)

    // Piernas
    const [L, R] = this.legs;
    L.rotation.x = lerp(sw, -1.5, s.sit);
    R.rotation.x = lerp(-sw, -1.5, s.sit);
    L.userData.knee.rotation.x = lerp(Math.max(0, -paso) * 1.5, 1.5, s.sit);
    R.userData.knee.rotation.x = lerp(Math.max(0, paso) * 1.5, 1.5, s.sit);
    this.body.position.y = lerp(Math.abs(Math.cos(s.phase)) * 0.03 * Math.min(1, a.speed), -0.43, s.sit);

    // Brazos
    const [AL, AR] = this.arms;
    let lx = -sw * 0.8, rx = sw * 0.8, lz = 0.05, rz = -0.05, lel = -0.2, rel = -0.2;
    if (s.sit > 0.5) { lx = -0.5; rx = -0.5; lel = -0.9; rel = -0.9; }
    if (a.throw > 0) { const k = Math.sin(a.throw * Math.PI); rx = lerp(rx, -1.6 + k * 0.8, 1); rel = -0.3; }
    if (a.eat > 0) { const k = Math.sin(a.eat * Math.PI); rx = -0.5 - k * 0.4; rel = -0.9 - k * 1.3; }          // de la mesa a la boca
    if (a.angry > 0) {
      const shake = Math.sin(s.t * 22) * 0.25;
      rx = -2.9 + shake; rel = -0.6; rz = -0.2;
      this.headG.rotation.x = damp(this.headG.rotation.x, -0.5, 12, dt);
    } else this.headG.rotation.x = damp(this.headG.rotation.x, 0, 6, dt);
    if (a.shoo > 0) { const k = Math.sin(s.t * 16); lx = -1.3 + k * 0.4; rx = -1.3 - k * 0.4; lz = 0.4 + k * 0.4; rz = -0.4 + k * 0.4; }
    if (this.accordion && a.angry <= 0) {
      const k = Math.sin(s.t * (2 + a.play * 4)) * (0.04 + a.play * 0.06);
      this.accK[0].position.x = -0.17 - k; this.accK[1].position.x = 0.17 + k;
      this.bellows.scale.x = 1 + k * 4;
      lx = -1.1; rx = -1.1; lz = 0.55 + k * 2; rz = -0.55 - k * 2; lel = -0.9; rel = -0.9;
      this.headG.rotation.z = Math.sin(s.t * 3) * 0.08 * a.play;
    }
    if (this.umbrella.visible && a.angry <= 0) { rx = -0.9; rel = -2.1; rz = 0; }          // la mano, en el mango
    if (this.diario && a.angry <= 0 && a.throw <= 0) { lx = rx = -0.75; lel = rel = -0.75; lz = 0.12; rz = -0.12; this.headG.rotation.x = damp(this.headG.rotation.x, 0.3, 6, dt); }
    if (a.photo > 0 && a.angry <= 0) { lx = -1.25; rx = -1.25; lel = -1.25; rel = -1.25; lz = 0.3; rz = -0.3; }
    if (a.wipe > 0) { const k = Math.sin(s.t * 14); lx = -2.5; lel = -1.2; lz = 0.6 + k * 0.3; }
    const suave = (r, eje, a1) => { r[eje] = damp(r[eje], a1, GESTO, dt); };       // sin saltos entre gestos
    const EL = AL.userData.el.rotation, ER = AR.userData.el.rotation;
    suave(AL.rotation, 'x', lx); suave(AL.rotation, 'z', lz); suave(AR.rotation, 'x', rx); suave(AR.rotation, 'z', rz);
    suave(EL, 'x', lel); suave(ER, 'x', rel);

    a.throw = Math.max(0, a.throw - dt * 2.5);
    a.eat = Math.max(0, a.eat - dt * 1.2);
  }
}
