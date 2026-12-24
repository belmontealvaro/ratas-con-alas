// Paloma realista: una sola malla con esqueleto propio (1 draw call) y dos niveles de
// detalle. Misma interfaz que PigeonModel: rig, neck, head, wings, tail, legs,
// beakSocket, variant, anim, _s, peck(), poopKick(), update(dt). Mira a +Z, origen en los pies.
import * as THREE from 'three';
import { PIGEON_VARIANTS } from '../../entities/PigeonModel.js';
import { DIST_LEJOS } from './datos.js';
import { Esqueleto } from './esqueleto.js';
import { animar } from './pose.js';

const ESFERA = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 0.62), pos = new THREE.Vector3();

export class Paloma extends THREE.Group {
  /** kit: { geo, geoLejos, material } */
  constructor(variante, escala, kit) {
    super();
    this.variant = PIGEON_VARIANTS[variante];
    this.kit = kit;
    this.rig = new THREE.Group(); this.add(this.rig);
    this.esq = new Esqueleto();
    const m = this.malla = new THREE.SkinnedMesh(kit.geo, kit.material);
    m.bindMode = THREE.DetachedBindMode; m.bind(this.esq, new THREE.Matrix4());
    m.boundingSphere = ESFERA; m.castShadow = m.receiveShadow = true; m.userData.dynamic = true;
    m.morphTargetInfluences = [1];
    if (kit.geoLejos) m.onBeforeRender = (r, s, cam) => { this._lejos = pos.setFromMatrixPosition(this.matrixWorld).distanceTo(cam.position) > DIST_LEJOS * (this._lejos ? 0.94 : 1.06); };
    this.rig.add(m);

    this.neck = new THREE.Group(); this.nuca = new THREE.Group(); this.head = new THREE.Group();
    this.rig.add(this.neck); this.neck.add(this.nuca); this.nuca.add(this.head);
    this.beakSocket = new THREE.Object3D(); this.beakSocket.position.set(0, 0.003, 0.078); this.head.add(this.beakSocket);
    this.neckMesh = m; this.wings = []; this.tail = new THREE.Group(); this.legs = [];     // las mueve el esqueleto propio

    this.scale.setScalar(escala);
    this.anim = { speed: 0, flying: false, flap: 0, glide: 0, puff: 0, sit: 0, bank: 0, pitch: 0, inWater: 0 };
    this._w = { abre: 0, base: 0, sube: 0, giro: 0, flex: 0, retraso: 0, comba: 0, torsion: 0, giroMano: 0 };
    this._s = { t: Math.random() * 9, walkPhase: Math.random(), flapPhase: Math.random() * 6, spread: 0, flapAmt: 0, peck: 0, poop: 0, puff: 0, sit: 0, anda: 0, aire: 0, frena: 0,
      lookT: 0, look: 0, lookObj: 0, ladea: 0, ladeaObj: 0, parp: 1 + Math.random() * 3, px: 0, py: 0, pz: 0, vy: 0, vh: 0, suelo: 0 };
    this.addEventListener('removed', () => this.esq.boneTexture.dispose());
    animar(this, 0);
  }
  peck() { this._s.peck = 1; }
  poopKick() { this._s.poop = 1; }
  update(dt) {
    if (this.kit.geoLejos) {
      const g = this._lejos ? this.kit.geoLejos : this.kit.geo;
      if (this.malla.geometry !== g) this.malla.geometry = g;
    }
    animar(this, dt);
  }
}
