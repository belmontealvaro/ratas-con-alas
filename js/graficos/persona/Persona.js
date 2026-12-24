// Una persona: esqueleto propio + geometría y material compartidos. Misma interfaz pública que HumanModel.
import * as THREE from 'three';
import { damp } from '../../core/utils.js';
import { ANIMACION as A } from './datos.js';
import { posarCuerpo } from './cuerpo.js';
import { posarBrazos } from './brazos.js';
import { ponerAtrezo, crearParaguas, moverAtrezo } from './atrezo.js';
import { ancla } from './manchas.js';

const LADOS = ['R', 'L'];        // arms[0]/legs[0] están en -x, como en HumanModel
const VARIA = 0.035;             // diferencia de estatura entre adultos (±)
const _v = new THREE.Vector3();

export class Persona extends THREE.Group {
  constructor(avatar, material, opts) {
    super();
    this.userData.dynamic = true;
    this.avatar = avatar;
    this.opts = opts;
    this.kid = !!opts.kid;
    this.anim = { speed: 0, sit: 0, angry: 0, throw: 0, shoo: 0, eat: 0, wipe: 0, photo: 0, play: 0 };
    this._s = { phase: Math.random() * 6, ciclo: Math.random(), sit: 0, t: Math.random() * 60, sentada: false,
      mira: { x: 0, y: 0, ox: 0, oy: 0, hasta: 0 }, parpadeo: 1 + Math.random() * 4, puno: [0.25, 0.25] };

    this.body = new THREE.Group();
    this.body.scale.setScalar(this.kid ? 1 : 1 + (Math.random() * 2 - 1) * VARIA);
    super.add(this.body);

    // Esqueleto propio (los huesos en reposo miran todos hacia los ejes del modelo)
    const h = this.huesos = {};
    const copia = avatar.raiz.clone(true);
    copia.traverse((b) => { h[b.name] = b; b.userData.pos0 = b.position.clone(); });
    this.body.add(copia);
    const malla = this.malla = new THREE.SkinnedMesh(avatar.lods[0], material);
    malla.userData.dynamic = true;
    malla.castShadow = malla.receiveShadow = true;
    malla.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.25);   // holgada: no se recalcula por pose
    malla.bind(new THREE.Skeleton(avatar.nombres.map((n) => h[n]), avatar.inversas), new THREE.Matrix4());
    this.body.add(malla);
    this._vista = { cerca: true, dist: 0, visible: true };
    malla.onBeforeRender = (r, escena, camara) => {
      this._vista.visible = true;
      if (camara.isPerspectiveCamera) this._vista.dist = _v.setFromMatrixPosition(malla.matrixWorld).distanceTo(_v2.setFromMatrixPosition(camara.matrixWorld));
    };
    this._turno = Math.floor(Math.random() * 12); this._dt = 0;

    this.torso = h.Spine2; this.headG = h.Head;
    this.legs = LADOS.map((l) => { h[`${l}_Thigh`].userData.knee = h[`${l}_Calf`]; return h[`${l}_Thigh`]; });
    this.arms = LADOS.map((l) => { h[`${l}_UpperArm`].userData.el = h[`${l}_Forearm`]; return h[`${l}_UpperArm`]; });
    this.medidas = medir(this);
    // Dianas de las manchas: siguen al hueso y las pegan a la superficie
    const m = this.medidas;
    this.head = ancla(h.Head, new THREE.Vector3(0, m.alto - m.cabeza.y - 0.115, 0.015), new THREE.Vector3(0.088, 0.117, 0.108));
    this.torsoMesh = ancla(h.Spine1, new THREE.Vector3(0, 0.07, 0.01), new THREE.Vector3(0.19, 0.34, 0.135));

    this.atrezo = {};
    ponerAtrezo(this, opts);
    this.umbrella = crearParaguas();
    super.add(this.umbrella);

    if (this.kid) this.scale.setScalar(0.62);
    this.height = m.alto * this.body.scale.y * this.scale.y;
    this.actualizarPose(1 / 60);
  }

  // Lo único que el juego cuelga después es el globo: se guarda para llevarlo de la mano
  add(o, ...resto) { if (o && !this.globo) this.globo = o; return super.add(o, ...resto); }

  /** Coronilla en coordenadas del modelo. Human.js le resta `bajaSentada` cuando está sentada. */
  headTopLocal() {
    const { alto, cadera } = this.medidas, s = this._s;
    return (alto - (s.sit > 0.5 ? 0 : cadera - s.y)) * this.body.scale.y;
  }
  get bajaSentada() { return this.medidas.cadera * this.body.scale.y - A.asiento + 0.03; }

  update(dt) {
    const s = this._s, v = this._vista, a = this.anim;
    s.t += dt;
    s.sit = damp(s.sit, a.sit, 6, dt);
    this._dt += dt;
    this._turno++;
    const cada = v.visible ? A.ritmo.find(([d]) => v.dist < d)[1] : A.ritmoFuera;
    if (this._turno % cada === 0) {
      v.visible = false;
      const lod = this.avatar.lods[v.dist > A.lodCerca * (this.malla.geometry === this.avatar.lods[1] ? 0.94 : 1.06) ? 1 : 0];   // con holgura: no parpadea en el límite
      if (this.malla.geometry !== lod) this.malla.geometry = lod;
      this.actualizarPose(Math.min(this._dt, 0.25));
      this._dt = 0;
    }
    a.throw = Math.max(0, a.throw - dt * 1.6);
    a.eat = Math.max(0, a.eat - dt * 0.6);
  }

  actualizarPose(dt) {
    posarCuerpo(this, dt);
    posarBrazos(this, dt);
    moverAtrezo(this, dt);
  }
}

const _v2 = new THREE.Vector3();

function medir({ huesos: h, avatar }) {
  const brazo = h.R_UpperArm, pierna = h.R_Thigh;
  const y = (n) => { let t = 0; for (let b = h[n]; b?.isBone; b = b.parent) t += b.position.y; return t; };
  const z = (n) => { let t = 0; for (let b = h[n]; b?.isBone; b = b.parent) t += b.position.z; return t; };
  return {
    alto: avatar.alto, cadera: h.Pelvis.position.y,
    muslo: h.R_Calf.position.length(), espinilla: h.R_Foot.position.length(),
    humero: h.R_Forearm.position.length(), antebrazo: h.R_Hand.position.length(),
    tobillo: 0.1, pieX: Math.abs(pierna.position.x) + 0.005, pieZ: 0, punta: 0.135, talon: 0.05,
    hombro: brazo.position.clone(), cabeza: new THREE.Vector3(0, y('Head'), z('Head')), pecho: new THREE.Vector3(0, y('Spine2'), z('Spine2')),
  };
}
