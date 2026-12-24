// Luz de noche: un puñado fijo de luces que se reparte entre las farolas y
// apliques más cercanos (el número no cambia: nada se recompila en marcha).
import * as THREE from 'three';
import { FAROLAS } from './ajustes.js';
import { damp } from '../../core/utils.js';

export class Farolas {
  constructor(game, Q) {
    this.game = game;
    const A = game.world.anchors;
    this.puntos = [...(A.lampPositions || []), ...(A.apliques || [])].map((p) => ({ p: new THREE.Vector3(p.x, p.y - 0.15, p.z), k: p.k ?? 1 }));
    const n = Math.min(this.puntos.length, FAROLAS.luces[Q.id] ?? 5);
    this.luces = Array.from({ length: n }, () => {
      const l = new THREE.PointLight(FAROLAS.color, 0, FAROLAS.alcance, 2);
      l.userData = { punto: null, v: 0 };
      game.scene.add(l);
      return l;
    });
    const fo = A.fountain || { x: 0, z: 0 };
    this.fuente = new THREE.PointLight(0xbfe0ff, 0, 9, 1.8);
    this.fuente.position.set(fo.x, 0.9, fo.z);
    const st = A.statue || A.foco;
    this.foco = new THREE.SpotLight(0xffd6a0, 0, 16, 0.5, 0.7, 1.4);
    this.foco.position.set(st.x + 3.5, 0.3, st.z + 3.5);
    this.foco.target.position.set(st.x, 4.5, st.z);
    game.scene.add(this.fuente, this.foco, this.foco.target);
    this.t = 0;
  }

  update(dt, encendido, saltar) {
    this.t -= dt;
    if ((this.t <= 0 || saltar) && encendido > 0) {
      this.t = 0.4;
      const cam = this.game.camera, f = cam.getWorldDirection(new THREE.Vector3());
      const c = cam.position.clone().addScaledVector(f, 5);
      const cercanos = this.puntos.map((o) => ({ o, d: o.p.distanceToSquared(c) })).sort((a, b) => a.d - b.d).slice(0, this.luces.length).map((x) => x.o);
      const libres = cercanos.filter((o) => !this.luces.some((l) => l.userData.punto === o));
      for (const l of this.luces) l.userData.sig = cercanos.includes(l.userData.punto) ? null : libres.shift();   // si vuelve a hacer falta, se queda
    }
    for (const l of this.luces) {
      const u = l.userData;
      // cambia de farola solo cuando ya se ha apagado
      if (u.sig && (u.v < 0.02 || saltar)) { u.punto = u.sig; u.sig = null; l.position.copy(u.punto.p); }
      const meta = u.sig || !u.punto ? 0 : encendido * u.punto.k;
      u.v = saltar ? meta : damp(u.v, meta, 5, dt);
      l.intensity = u.v < 0.005 ? 0 : u.v * FAROLAS.candelas;
    }
    this.fuente.intensity = encendido * (3 + Math.sin(performance.now() * 0.003) * 0.3);
    this.foco.intensity = encendido * 42;
  }
}
