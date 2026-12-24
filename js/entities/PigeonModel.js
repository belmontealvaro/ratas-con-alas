// =============================================================
//  PigeonModel — malla procedural de paloma con animación.
//  Origen en los pies, mira hacia +Z. La comparten jugador y NPCs.
//  model.anim = { speed, flying, flap, glide, puff, sit } lo rellena
//  el controlador; model.peck() / model.poopKick() son one-shots.
// =============================================================
import * as THREE from 'three';
import { damp, lerp } from '../core/utils.js';

export const PIGEON_VARIANTS = {
  bluebar:  { body: 0x8d96a3, wing: 0x9aa3ae, bars: 0x2b2f36, neckA: 0x3fa36a, neckB: 0x7b4a9a, head: 0x6f7886, tail: 0x5e6672 },
  checker:  { body: 0x5f6672, wing: 0x6b717c, bars: 0x24272c, neckA: 0x3a9a66, neckB: 0x8a4aa0, head: 0x4b525d, tail: 0x3a3f47 },
  white:    { body: 0xeeeeea, wing: 0xf4f4f0, bars: 0xd6d6d0, neckA: 0xe6e6e0, neckB: 0xdcdcd4, head: 0xf2f2ee, tail: 0xe6e6e0 },
  red:      { body: 0x9a6a55, wing: 0xb07a60, bars: 0x6a3a2a, neckA: 0x8a7a4a, neckB: 0x9a5a6a, head: 0x8a5a48, tail: 0x7a5040 },
  black:    { body: 0x34373d, wing: 0x3b3e44, bars: 0x1b1c1f, neckA: 0x2f8a5a, neckB: 0x6a3a8a, head: 0x2c2f34, tail: 0x26282c },
  pied:     { body: 0xbfc4cc, wing: 0xe8e8e4, bars: 0x50555e, neckA: 0x4aa06e, neckB: 0x7b4a9a, head: 0xe2e2dc, tail: 0x6a707a },
};

// Ala plana con forma: puntos [x hacia fuera, z hacia delante]
function wingShape(pts, thick) {
  const sh = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? sh.lineTo(x, z) : sh.moveTo(x, z)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);          // (x, y=z_forma) -> (x, 0, -z_forma)... ajustado abajo
  g.scale(1, 1, -1);                // que +z de la forma sea hacia delante
  g.translate(0, -thick / 2, 0);
  g.computeVertexNormals();
  return g;
}

const sharedGeo = {
  body: new THREE.SphereGeometry(0.12, 14, 10),
  breast: new THREE.SphereGeometry(0.085, 12, 9),
  neck: new THREE.SphereGeometry(0.07, 12, 9),
  head: new THREE.SphereGeometry(0.058, 12, 10),
  eye: new THREE.SphereGeometry(0.012, 8, 6),
  pupil: new THREE.SphereGeometry(0.006, 6, 4),
  beak: new THREE.ConeGeometry(0.012, 0.045, 6),
  cere: new THREE.SphereGeometry(0.011, 6, 4),
  wingIn: wingShape([[0, 0.05], [0.155, 0.035], [0.155, -0.105], [0.06, -0.14], [0, -0.13]], 0.016),
  wingOut: wingShape([[0, 0.03], [0.07, 0.025], [0.17, -0.02], [0.21, -0.075], [0.16, -0.1], [0.09, -0.12], [0, -0.1]], 0.01),
  bar: new THREE.BoxGeometry(0.11, 0.004, 0.016),
  tail: new THREE.BoxGeometry(0.1, 0.012, 0.15),
  tailBand: new THREE.BoxGeometry(0.102, 0.014, 0.025),
  leg: new THREE.CylinderGeometry(0.008, 0.007, 0.09, 5),
  toe: new THREE.BoxGeometry(0.006, 0.006, 0.035),
};
// pivotes: el ala crece hacia +X desde el hombro
sharedGeo.tail.translate(0, 0, -0.075);
sharedGeo.tailBand.translate(0, 0, -0.14);
sharedGeo.leg.translate(0, -0.045, 0);
sharedGeo.beak.rotateX(Math.PI / 2);

const matCache = new Map();
function m(color, extra = {}) {
  const k = color + JSON.stringify(extra);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra }));
  return matCache.get(k);
}

export class PigeonModel extends THREE.Group {
  constructor(variant = 'bluebar', scale = 1) {
    super();
    const V = typeof variant === 'string' ? PIGEON_VARIANTS[variant] : variant;
    this.variant = V;
    const small = new Set([sharedGeo.eye, sharedGeo.pupil, sharedGeo.toe, sharedGeo.bar, sharedGeo.cere, sharedGeo.beak, sharedGeo.tailBand]);
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = !small.has(geo);
      parent.add(mesh);
      return mesh;
    };

    this.rig = new THREE.Group();          // todo el cuerpo (se inclina/baja)
    this.add(this.rig);

    const body = add(this.rig, sharedGeo.body, m(V.body), 0, 0.17, -0.01);
    body.scale.set(1, 0.88, 1.45);
    const breast = add(this.rig, sharedGeo.breast, m(V.body), 0, 0.185, 0.07);
    breast.scale.set(1, 1.05, 1);

    // Cuello iridiscente + cabeza
    this.neck = new THREE.Group(); this.neck.position.set(0, 0.23, 0.085); this.rig.add(this.neck);
    const neckMat = new THREE.MeshStandardMaterial({ color: V.neckA, roughness: 0.35, metalness: 0.45, emissive: V.neckB, emissiveIntensity: 0.12 });
    this.neckMesh = add(this.neck, sharedGeo.neck, neckMat, 0, 0, 0);
    this.neckMesh.scale.set(0.95, 1.15, 0.95);
    this.addEventListener('removed', () => neckMat.dispose());   // lo único que no se comparte entre palomas

    this.head = new THREE.Group(); this.head.position.set(0, 0.075, 0.03); this.neck.add(this.head);
    this.headBase = this.head.position.clone();
    add(this.head, sharedGeo.head, m(V.head), 0, 0, 0);
    const beak = add(this.head, sharedGeo.beak, m(0x2b2b2b), 0, -0.01, 0.07);
    beak.castShadow = false;
    add(this.head, sharedGeo.cere, m(0xf2efe6), 0, 0.004, 0.05);
    for (const s of [-1, 1]) {
      add(this.head, sharedGeo.eye, m(0xe0702a, { roughness: 0.3 }), s * 0.045, 0.012, 0.022);
      add(this.head, sharedGeo.pupil, m(0x0a0a0a), s * 0.055, 0.013, 0.026);
    }
    this.beakSocket = new THREE.Object3D(); this.beakSocket.position.set(0, -0.012, 0.09); this.head.add(this.beakSocket);

    // Alas
    this.wings = [];
    for (const s of [1, -1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(s * 0.075, 0.215, 0.04);
      shoulder.rotation.order = 'YXZ';
      this.rig.add(shoulder);
      const inner = new THREE.Group(); inner.scale.x = s; shoulder.add(inner);   // espejo ala derecha
      add(inner, sharedGeo.wingIn, m(V.wing));
      for (const bz of [-0.045, -0.08]) add(inner, sharedGeo.bar, m(V.bars), 0.085, 0.009, bz);
      const elbow = new THREE.Group(); elbow.position.set(0.15, 0, -0.005); inner.add(elbow);
      add(elbow, sharedGeo.wingOut, m(V.tail));
      shoulder.userData = { side: s, elbow };
      this.wings.push(shoulder);
    }

    // Cola
    this.tail = new THREE.Group(); this.tail.position.set(0, 0.17, -0.15); this.rig.add(this.tail);
    add(this.tail, sharedGeo.tail, m(V.tail));
    add(this.tail, sharedGeo.tailBand, m(V.bars));

    // Patas
    this.legs = [];
    for (const s of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(s * 0.035, 0.09, 0.0); this.rig.add(hip);
      add(hip, sharedGeo.leg, m(0xd0606a));
      const foot = new THREE.Group(); foot.position.set(0, -0.09, 0); hip.add(foot);
      for (const a of [-0.45, 0, 0.45]) {
        const t = add(foot, sharedGeo.toe, m(0xd0606a), 0, 0, 0.012);
        t.rotation.y = a; t.position.x = Math.sin(a) * 0.012;
      }
      const back = add(foot, sharedGeo.toe, m(0xd0606a), 0, 0, -0.012); back.scale.z = 0.6;
      this.legs.push(hip);
    }

    this.scale.setScalar(scale);
    this.anim = { speed: 0, flying: false, flap: 0, glide: 0, puff: 0, sit: 0, bank: 0, pitch: 0, inWater: 0 };
    this._s = { walkPhase: 0, flapPhase: Math.random() * 6, spread: 0, peck: 0, poop: 0, lookT: 0, look: 0, lookTarget: 0, puff: 0, sit: 0, flapAmt: 0 };
  }

  peck() { this._s.peck = 1; }
  poopKick() { this._s.poop = 1; }

  update(dt) {
    const a = this.anim, s = this._s;

    // ---- Andar: cabeceo característico ----
    s.walkPhase += a.speed * dt * 14;
    const walking = !a.flying && a.speed > 0.05;
    const bob = walking ? ((s.walkPhase / (Math.PI * 2)) % 1) : 0;
    // la cabeza adelanta y espera: diente de sierra
    const headZ = walking ? (bob < 0.5 ? bob * 2 : 1 - (bob - 0.5) * 2) * 0.035 - 0.012 : 0;

    // ---- Picotazo ----
    s.peck = Math.max(0, s.peck - dt * 4);
    const pk = Math.sin(s.peck * Math.PI);

    // ---- Mirar alrededor (idle) ----
    s.lookT -= dt;
    if (s.lookT <= 0) { s.lookT = 0.6 + Math.random() * 2; s.lookTarget = walking || a.flying ? 0 : (Math.random() - 0.5) * 1.6; }
    s.look = damp(s.look, s.lookTarget, 8, dt);

    this.head.position.set(this.headBase.x, this.headBase.y - pk * 0.06, this.headBase.z + headZ + pk * 0.05);
    this.head.rotation.set(pk * 0.9, s.look, 0);
    this.neck.rotation.x = pk * 0.7 + (a.flying ? -0.35 : 0);

    // ---- Patas ----
    const legSwing = walking ? Math.sin(s.walkPhase) * 0.6 : 0;
    this.legs[0].rotation.x = legSwing;
    this.legs[1].rotation.x = -legSwing;
    const legsUp = a.flying ? 1 : 0;
    for (const l of this.legs) l.rotation.x = lerp(l.rotation.x, -1.2, legsUp);
    for (const l of this.legs) l.visible = s.sit < 0.8;

    // ---- Alas ----
    const wantSpread = a.flying ? 1 : 0;
    s.spread = damp(s.spread, wantSpread, 10, dt);
    s.flapAmt = damp(s.flapAmt, a.flying ? a.flap : 0, 8, dt);
    s.flapPhase += dt * (10 + s.flapAmt * 14);
    const flapAngle = Math.sin(s.flapPhase) * 1.0 * s.flapAmt;
    const glideAngle = 0.08;
    for (const w of this.wings) {
      const side = w.userData.side, fold = 1.52;
      w.rotation.y = side * lerp(fold, 0, s.spread);   // replegada: ala hacia atrás
      w.rotation.z = side * lerp(0.1, flapAngle + glideAngle * (1 - s.flapAmt), s.spread);
      w.rotation.x = lerp(-0.55, 0, s.spread);                 // plegada: pegada al costado
      w.position.x = side * lerp(0.095, 0.075, s.spread);
      w.position.y = lerp(0.22, 0.215, s.spread);
      w.userData.elbow.rotation.z = lerp(0, Math.sin(s.flapPhase - 0.6) * 0.5 * s.flapAmt, s.spread);
      w.userData.elbow.rotation.y = lerp(0.12, 0, s.spread);
      w.userData.elbow.position.y = lerp(0.006, 0, s.spread);
    }

    // ---- Arrullo (inflarse) ----
    s.puff = damp(s.puff, a.puff, 6, dt);
    const ps = 1 + s.puff * 0.35;
    this.neckMesh.scale.set(0.95 * ps, 1.15 * ps, 0.95 * ps);
    this.tail.rotation.x = -0.15 + s.puff * -0.5 + (a.flying ? 0.1 : 0) + Math.sin(s.poop * Math.PI) * -0.8;
    this.tail.scale.x = 1 + s.puff * 0.6 + (a.flying ? 0.3 : 0);
    s.poop = Math.max(0, s.poop - dt * 3);

    // ---- Postura general ----
    s.sit = damp(s.sit, a.sit, 5, dt);
    const bodyPitch = a.flying ? a.pitch : (walking ? Math.sin(s.walkPhase * 2) * 0.03 : 0) + pk * 0.15;
    this.rig.rotation.set(bodyPitch, 0, a.flying ? a.bank : 0);
    this.rig.position.y = -s.sit * 0.08 - a.inWater * 0.06 + (s.puff > 0.1 ? Math.abs(Math.sin(performance.now() * 0.008)) * 0.01 * s.puff : 0);
  }
}
