// Reparto de instancias: cada grupo es un tipo de planta con su malla de cerca y de lejos.
// Al moverse la cámara se decide qué ejemplares van en cada una (una llamada de dibujo por malla).
import * as THREE from 'three';

const CADA = 1.5, GIRO = 0.996;   // metros y coseno de giro de la cámara a partir de los que se vuelve a repartir
const SOMBRAS = 22, HOLGURA = 1.5;  // fuera de cuadro solo se dibuja lo que esté así de cerca (por su sombra)
const tronco = new THREE.Frustum(), mpv = new THREE.Matrix4(), bola = new THREE.Sphere();
const e = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();

export class Grupo {
  /** geo: geometría suelta o { cerca, lejos }. hasta: distancia a la que deja de dibujarse. */
  constructor(geo, { distancia = 25, hasta = Infinity, sombra = true, tono = 1 } = {}) {
    this.geo = geo.cerca ? geo : { cerca: geo }; this.distancia = distancia; this.hasta = hasta; this.sombra = sombra; this.tono = tono; this.items = [];
    const b = this.geo.cerca.boundingSphere; this.alto = b.center.y; this.radio = b.radius;
  }

  poner(x, y, z, { giro = 0, rx = 0, rz = 0, escala = 1, ancho = 1, estira = 1, tono = Math.random() } = {}) {
    const m = new THREE.Matrix4().compose(p.set(x, y, z), q.setFromEuler(e.set(rx, giro, rz, 'YXZ')), s.set(escala * ancho, escala, escala * ancho));
    this.items.push({ m, x, y, z, e: escala * Math.max(1, estira), i: [estira, tono, (x * 1.7 + z * 2.3) % 6.28, this.tono] });
  }

  montar(raiz, mat, sombra) {
    if (!this.items.length) return;
    this.mallas = Object.values(this.geo).map((g) => {
      const im = new THREE.InstancedMesh(g, mat, this.items.length);
      im.inst = new THREE.InstancedBufferAttribute(new Float32Array(this.items.length * 4), 4);
      g.setAttribute('aInst', im.inst);
      im.castShadow = this.sombra; im.receiveShadow = true; im.customDepthMaterial = sombra;
      im.frustumCulled = false; im.userData.dynamic = true; im.count = 0; im.visible = false;
      raiz.add(im); return im;
    });
  }

  repartir(cam) {
    if (!this.mallas) return;
    const n = this.mallas.map(() => 0);
    for (const it of this.items) {
      const d = Math.hypot(it.x - cam.x, it.y - cam.y, it.z - cam.z);
      if (d > this.hasta) continue;
      bola.center.set(it.x, it.y + this.alto, it.z); bola.radius = this.radio * it.e + HOLGURA;
      if (d > (this.sombra ? SOMBRAS : 2) && !tronco.intersectsSphere(bola)) continue;
      const k = this.mallas.length > 1 && d > this.distancia ? 1 : 0, im = this.mallas[k];
      im.setMatrixAt(n[k], it.m); im.inst.set(it.i, n[k] * 4); n[k]++;
    }
    this.mallas.forEach((im, k) => { im.count = n[k]; im.visible = n[k] > 0; im.instanceMatrix.needsUpdate = im.inst.needsUpdate = true; });
  }
}

/** Reparte los grupos justo antes de dibujar, solo cuando la cámara principal se ha movido. */
export function alDibujar(game, grupos, extra) {
  const ult = new THREE.Vector3(1e9, 0, 0), antes = game.scene.onBeforeRender, cam = new THREE.Vector3(), mira = new THREE.Vector3(), ultMira = new THREE.Vector3();
  game.scene.onBeforeRender = function (r, esc, camara, ...o) {
    antes?.call(this, r, esc, camara, ...o);
    if (camara !== game.camera) return;
    cam.setFromMatrixPosition(camara.matrixWorld);
    extra(cam);
    camara.getWorldDirection(mira);
    if (cam.distanceTo(ult) < CADA && mira.dot(ultMira) > GIRO) return;
    ult.copy(cam); ultMira.copy(mira);
    tronco.setFromProjectionMatrix(mpv.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse));
    for (const g of grupos) g.repartir(cam);
  };
}
