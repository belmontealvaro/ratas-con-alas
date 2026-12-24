// Una paloma de la bandada: su cuerpo, andar y posarse en sitio libre.
// Encima van Voladora.js (rutas y vuelo) y Paloma.js (comportamiento).
import * as THREE from 'three';
import { CONFIG } from '../../config.js';
import { PIGEON_VARIANTS } from '../PigeonModel.js';
import { crearPaloma } from '../modelos.js';
import { MAPA } from '../../world/layout.js';
import { puntoEnRect } from '../../world/mapas/caminos.js';
import { rand, pick, damp, dampAngle, clamp } from '../../core/utils.js';

const PP = CONFIG.pigeon;
const Z = MAPA.palomas;
const ALTO_SUELO = 0.16;        // hasta la acera; más arriba ya es la fuente, un banco o un macetero
export const ATASCO = 0.8;             // s empujando contra algo antes de rendirse
const VARIANTS = Object.keys(PIGEON_VARIANTS);

export class PalomaBase {
  constructor(mgr, i) {
    this.mgr = mgr;
    this.game = mgr.game;
    const variant = i === 0 ? 'white' : pick(VARIANTS);
    this.model = crearPaloma(variant, rand(0.92, 1.06));
    this.game.scene.add(this.model);
    const n = this._puntoSuelo(Z.nacen);
    this.pos = new THREE.Vector3(n.x, n.y, n.z);
    this.vel = new THREE.Vector3();
    this.yaw = rand(0, Math.PI * 2);
    this.state = 'wander';
    this.timer = rand(0, 3);
    this.goal = null;
    this.flight = null;
    this.food = null;
    this.descartada = null;   // comida a la que no hay forma de llegar
    this.atasco = 0;
    this.followUntil = 0;
    this.hueco = { x: rand(-1.8, 1.8), y: rand(-0.7, 0.5), z: rand(0.7, 2.6) };   // su sitio en la bandada, detrás del jugador
    this.respuesta = 0;       // s hasta contestar a un arrullo

    // diana para la caca del jugador
    this.target = {
      kind: 'pigeon', owner: null,
      hit: (p) => Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 0.16 && p.y > this.pos.y && p.y < this.pos.y + 0.32,
      onSplat: () => { this.scare(this.pos, true); return this.model.rig; },
    };
    this.game.targets.push(this.target);
  }

  // --------- utilidades ---------
  // Punto del suelo al azar donde quepa una paloma (ni la fuente, ni un muro, ni un banco)
  _puntoSuelo(zonas = Z.suelo) {
    for (let i = 0; i < 12; i++) {
      const p = puntoEnRect(pick(zonas)), y = this._sueloLibre(p.x, p.z);
      if (y !== null) return { ...p, y, tag: 'ground' };
    }
    return { ...puntoEnRect(pick(zonas)), y: 0, tag: 'ground' };
  }

  _sueloCerca(r) {
    for (let i = 0; i < 6; i++) {
      const x = this.pos.x + rand(-r, r), z = this.pos.z + rand(-r, r), y = this._sueloLibre(x, z);
      if (y !== null) return { x, y, z, tag: 'ground' };
    }
    return this._puntoSuelo();
  }

  // Altura del suelo en (x, z), o null si hay algo sólido encima
  _sueloLibre(x, z) {
    const phys = this.game.world.physics, y = phys.groundAt(x, z, 0.6, 0).y;
    return y > ALTO_SUELO || phys._near(x, z, 0.2).some((c) => c.solid && c.y0 < y + PP.height && c.y1 > y + 0.05 && phys._contains(c, x, z, 0.2)) ? null : y;
  }

  // Fin de lo que estuviera haciendo: sigue al jugador si aún toca; si no, a lo suyo
  _libre(espera) {
    this.state = this.followUntil > this.game.time ? 'follow' : 'wander';
    this.goal = null;
    this.timer = espera;
  }

  _walkTo(dt, tx, tz, speed) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.08) { this.vel.x = damp(this.vel.x, 0, 10, dt); this.vel.z = damp(this.vel.z, 0, 10, dt); return d; }
    const s = Math.min(speed, d * 3);
    this.vel.x = damp(this.vel.x, (dx / d) * s, 10, dt);
    this.vel.z = damp(this.vel.z, (dz / d) * s, 10, dt);
    this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 9, dt);
    return d;
  }

  _groundPhysics(dt) {
    const phys = this.game.world.physics;
    this.vel.y -= PP.gravity * dt;
    this.pos.addScaledVector(this.vel, dt);
    this.choca = phys.resolve(this.pos, PP.radius * 0.9, PP.height, PP.stepHeight, this.vel).wall;
    const g = phys.groundAt(this.pos.x, this.pos.z, this.pos.y, PP.stepHeight, 0.05);
    if (this.pos.y <= g.y) { this.pos.y = g.y; this.vel.y = 0; this.surfaceTag = g.collider?.tag || 'ground'; }
    else if (this.pos.y > g.y + 0.4) {
      // se ha caído de un borde: vuela al suelo cerca
      this.flyTo(this._sueloCerca(3));
    }
  }

  _vol() {
    const c = this.game.camera.position;
    return clamp(1 - this.pos.distanceTo(c) / 25, 0, 1);
  }
}
