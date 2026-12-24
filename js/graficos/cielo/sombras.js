// Sol en dos cascadas: una nítida que sigue a la cámara y otra amplia que se
// refresca a ratos. La mezcla entre ambas la hace el sombreador (parches.js).
import * as THREE from 'three';
import { SOMBRAS } from './ajustes.js';

const ALTO = 130;   // distancia de la cámara de sombra al centro

export class Sol {
  constructor(game, Q) {
    this.game = game;
    const luz = (medio, lado, bias, normal) => {
      const l = new THREE.DirectionalLight(0xffffff, 0), c = l.shadow.camera;
      l.castShadow = true;
      l.shadow.mapSize.set(lado, lado);
      Object.assign(c, { left: -medio, right: medio, top: medio, bottom: -medio, near: 1, far: ALTO * 2 });
      c.updateProjectionMatrix();
      l.shadow.bias = bias; l.shadow.normalBias = normal;
      game.scene.add(l, l.target);
      return l;
    };
    this.cerca = luz(SOMBRAS.cerca, Q.sombras, -0.00006, 0.014);
    this.lejos = luz(SOMBRAS.lejos, Q.sombras, -0.00035, 0.09);
    this.datos = luz(1, 1, 0, 0);          // hueco para el mapa de alturas
    this.cerca.shadow.autoUpdate = this.lejos.shadow.autoUpdate = this.datos.shadow.autoUpdate = false;
    this.dir = new THREE.Vector3(0, 1, 0); // dirección aplicada (a pasos cortos)
    this.t = 0; this.tLejos = 0;
    this.centroLejos = new THREE.Vector3(1e9, 0, 0);
    this._v = new THREE.Vector3(); this._m = new THREE.Matrix4(); this._mi = new THREE.Matrix4();
  }

  ponerAlturas(rt) { this.datos.shadow.map = rt; }

  // Centra la cascada encajándola a téxeles enteros: los bordes no tiemblan
  _coloca(luz, centro, medio) {
    const px = medio * 2 / luz.shadow.mapSize.x;
    this._m.lookAt(this.dir, new THREE.Vector3(), THREE.Object3D.DEFAULT_UP); this._mi.copy(this._m).invert();
    const v = this._v.copy(centro).applyMatrix4(this._mi);
    v.x = Math.round(v.x / px) * px; v.y = Math.round(v.y / px) * px;
    v.applyMatrix4(this._m);
    luz.target.position.copy(v); luz.position.copy(v).addScaledVector(this.dir, ALTO);
    luz.target.updateMatrixWorld(); luz.updateMatrixWorld();
  }

  update(dt, dir, color, saltar) {
    this.t -= dt; this.tLejos -= dt;
    if (this.t <= 0 || saltar) { this.t = SOMBRAS.paso; this.dir.copy(dir); }
    this.cerca.color.copy(color); this.cerca.intensity = 1;
    const cam = this.game.camera, f = cam.getWorldDirection(new THREE.Vector3());
    f.y *= 0.4;
    // las cascadas se reparten: la cercana un fotograma sí y otro no, la lejana en los huecos
    this.turno = !this.turno;
    const c = cam.position.clone().addScaledVector(f.normalize(), SOMBRAS.cerca * 0.62);
    if (this.turno || saltar) { this._coloca(this.cerca, c, SOMBRAS.cerca); this.cerca.shadow.needsUpdate = true; }
    if (this.turno && !saltar) return;
    c.copy(cam.position).addScaledVector(f, SOMBRAS.lejos * 0.55); c.y = Math.min(c.y, 12);
    if (saltar || this.tLejos <= 0 || c.distanceToSquared(this.centroLejos) > 36) {
      this.tLejos = SOMBRAS.lejosCada;
      this.centroLejos.copy(c);
      this._coloca(this.lejos, c, SOMBRAS.lejos);
      this.lejos.shadow.needsUpdate = true;
    }
  }
}
