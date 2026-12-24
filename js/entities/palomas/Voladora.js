// Vuelo de las palomas: elegir por dónde salir y entrar sin atravesar nada,
// cruzar por encima de los tejados y seguir al jugador por el aire.
import * as THREE from 'three';
import { CONFIG } from '../../config.js';
import { MAPA } from '../../world/layout.js';
import { rand, dampAngle, clamp } from '../../core/utils.js';
import { ATASCO, PalomaBase } from './PalomaBase.js';

const NP = CONFIG.npcPigeons;
const PP = CONFIG.pigeon;
const Z = MAPA.palomas;
export const ENTRADA = 1.2;            // altura desde la que baja a posarse
const POSARSE = 0.6;            // m finales del vuelo en los que ya no esquiva nada
const CUERPO = [PP.radius * 0.9, PP.height, 0.3];   // radio, alto y escalón al volar
const HOLGURA = [PP.radius * 1.4, PP.height, 0];     // lo mismo al planear la ruta, con margen
const PASO = 0.5;               // cada cuántos metros se mira qué hay debajo del trayecto
const SALIDA = 1.2;             // m que se aparta de la fachada antes de subir
const GIROS = [0, 1, -1, 2, -2, 3, -3, 4].map((k) => k * Math.PI / 4);
const _p = new THREE.Vector3(), _q = new THREE.Vector3();

export class Voladora extends PalomaBase {
  // ¿Cabe una paloma en todo el tramo de a a b? (los últimos `fin` metros no se miran: ahí ya se posa)
  _despejado(a, b, fin = 0) {
    const phys = this.game.world.physics, L = a.distanceTo(b), n = Math.ceil(L / 0.3);
    for (let i = 0; i <= n && L * (1 - i / n) >= fin; i++) {
      const p = _p.lerpVectors(a, b, i / n), r = phys.resolve(p, ...HOLGURA);
      if (r.wall || r.ceiling) return false;
    }
    return true;
  }

  // Punto a `alto` m por encima de p con paso libre hasta p y hasta la altura `cielo`. Prueba primero hacia el centro del mapa.
  _hueco(p, lejos, alto, cielo = p.y) {
    const a0 = Math.atan2(-p.z, -p.x), arriba = _q;
    for (const r of [lejos, lejos / 2, lejos * 1.6, lejos * 3.2, 0]) for (const g of r ? GIROS : [0]) {
      const h = new THREE.Vector3(p.x + Math.cos(a0 + g) * r, p.y + alto, p.z + Math.sin(a0 + g) * r);
      if (this._despejado(h, p, POSARSE) && this._despejado(h, arriba.set(h.x, Math.max(h.y, cielo), h.z))) return h;
    }
    return null;
  }

  flyTo(goal) {
    const fin = new THREE.Vector3(goal.x, goal.y, goal.z), desde = this.pos.clone().setY(this.pos.y + 0.05);
    let cruise = Math.max(desde.y, goal.y) + rand(1.5, 4);
    let obstaculo = false;
    const phys = this.game.world.physics, n = Math.ceil(Math.hypot(goal.x - desde.x, goal.z - desde.z) / PASO);
    for (let i = 1; i < n; i++) if (phys.groundAt(desde.x + (goal.x - desde.x) * i / n, desde.z + (goal.z - desde.z) * i / n).y > 2) obstaculo = true;
    const pts = goal.y < 1 && desde.y < 1 && !obstaculo ? [new THREE.Vector3(desde.x, cruise, desde.z), fin] : null;
    this.flight = { i: 0, choques: 0, pts: pts && this._despejado(pts[0], fin, POSARSE) ? pts : this._ruta(desde, fin, cruise) };
    this.goal = goal;
    this.state = 'fly';
    this.vel.y = 3;
    this.game.audio?.flap(true, this._vol() * 0.6, this.pos);
  }

  // Salir a un sitio con cielo encima, cruzar por arriba y bajar por donde haya paso
  _ruta(desde, fin, cruise) {
    const recto = (p, alto) => p.clone().setY(p.y + alto);      // sin paso: por las bravas
    const sale = this._hueco(desde, SALIDA, 0.6, cruise) || recto(desde, 0.6), entra = this._hueco(fin, Z.aproximacion, ENTRADA, cruise) || recto(fin, ENTRADA);
    const phys = this.game.world.physics, n = Math.ceil(Math.hypot(entra.x - sale.x, entra.z - sale.z) / PASO) || 1;
    for (let i = 0; i <= n; i++) cruise = Math.max(cruise, phys.groundAt(sale.x + (entra.x - sale.x) * i / n, sale.z + (entra.z - sale.z) * i / n).y + 1.2);
    return [sale, sale.clone().setY(cruise), entra.clone().setY(cruise), entra, fin];
  }

  _fly(dt) {
    const f = this.flight, siguiendo = this.goal.tag === 'follow-air';
    if (siguiendo && !this._sitioEnBandada(f.pts[0])) return;
    const tgt = f.pts[f.i];
    const to = tgt.clone().sub(this.pos);
    const d = to.length();
    const last = !siguiendo && f.i === f.pts.length - 1;
    const speed = siguiendo ? Math.min(NP.followFlySpeed, d * 2.5) : last ? Math.min(6, 1.2 + d * 2.5) : f.i === 2 ? 7.5 : Math.min(7.5, 3 + d * 1.5);
    const desired = to.normalize().multiplyScalar(speed);
    // al llegar corrige más deprisa: si no, se queda dando vueltas al sitio
    this.vel.lerp(desired, 1 - Math.exp(-(last && d < 1.5 ? 14 : siguiendo ? 4 : 6) * dt));
    const paso = this.vel.length() * dt, phys = this.game.world.physics;
    const libre = !phys.pointInside(this.pos.x, this.pos.y + 0.1, this.pos.z);   // si ya está metida en algo, que salga recta
    this.pos.addScaledVector(this.vel, dt);
    if (libre && !(last && d < POSARSE) && f.choques < ATASCO && phys.resolve(this.pos, ...CUERPO, this.vel).wall) f.choques += dt;
    if (last && this.pos.y < tgt.y) this.pos.y = tgt.y;
    if (Math.hypot(this.vel.x, this.vel.z) > 0.2) this.yaw = dampAngle(this.yaw, Math.atan2(this.vel.x, this.vel.z), 6, dt);
    const a = this.model.anim;
    a.flap = this.vel.y > 0.2 || last ? 1 : 0.35;
    a.pitch = clamp(-this.vel.y * 0.08, -0.5, 0.5);
    a.bank = 0;
    if (siguiendo) return;
    if (d < (last ? Math.max(0.1, paso) : 0.8)) {
      f.i++;
      if (f.i >= f.pts.length) {
        this.pos.copy(tgt);
        this.vel.set(0, 0, 0);
        this.flight = null;
        if (this.goal?.tag === 'food' && this.food) { this.state = 'food'; }
        else if (this.goal && this.goal.y > 0.8) { this.state = 'perched'; this.timer = rand(6, 22); }
        else { this.state = 'wander'; this.timer = rand(0.5, 2); }
        if (this.followUntil > this.game.time && this.state !== 'food') { this.state = 'follow'; this.timer = 0; }
      }
    }
  }

  // Mueve el destino a su sitio detrás del jugador; false si ya no hay que seguirlo por el aire
  _sitioEnBandada(tgt) {
    const p = this.game.player, h = this.hueco, s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    if (this.followUntil < this.game.time) { this.flyTo(this.mgr.posadero({ near: this.pos, maxDist: 30 })); return false; }
    if (!p.flying) { this._volarJuntoAlJugador(); return false; }
    tgt.set(p.pos.x - s * h.z + c * h.x, Math.max(0.4, p.pos.y + h.y), p.pos.z - c * h.z - s * h.x);
    return true;
  }

  // Aterriza cerca del jugador, a su misma altura si hay sitio
  _volarJuntoAlJugador() {
    const p = this.game.player.pos, phys = this.game.world.physics;
    for (let i = 0; i < 6; i++) {
      const x = p.x + rand(-1.2, 1.2), z = p.z + rand(-1.2, 1.2), y = phys.groundAt(x, z, p.y + 0.3, 0).y;
      if (Math.abs(y - p.y) < 0.5 && !phys.pointInside(x, y + 0.1, z)) { this.flyTo({ x, y, z, tag: 'follow' }); return; }
    }
    this.flyTo({ x: p.x, y: p.y, z: p.z, tag: 'follow' });
  }
}
