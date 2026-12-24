// Vuelo de la paloma del jugador: velocidad, aterrizaje y choques.
// Son métodos de Player (se añaden a su prototipo en Player.js).
import { CONFIG } from '../../config.js';
import { clamp, damp, dampAngle, wrapAngle } from '../../core/utils.js';

const P = CONFIG.pigeon;

export const VUELO = {
  _updateFly(dt, move, hasMove, fIn) {
    const g = this.game, inp = g.input;
    this.airTime += dt;
    const boost = inp.isDown('run') && fIn > 0 && this.stamina > 1;
    let targetSpeed = P.flyHoverSpeed;
    if (hasMove) targetSpeed = fIn > 0 ? (boost ? P.flyBoostSpeed : P.flySpeed) : P.flySpeed * 0.45;
    const tx = hasMove ? move.x * targetSpeed : 0, tz = hasMove ? move.z * targetSpeed : 0;
    const accel = hasMove ? P.flyAccel : P.flyAccel * 0.8;
    this.vel.x = damp(this.vel.x, tx, accel, dt);
    this.vel.z = damp(this.vel.z, tz, accel, dt);

    // Vertical: subir/bajar con teclas + mirar arriba/abajo al ir hacia delante
    const hs = Math.hypot(this.vel.x, this.vel.z);
    const pitch = g.cameraRig ? g.cameraRig.pitch : 0;
    let vyT = hs > 3 ? -P.glideSink : -0.35;
    let flap = hs > 3 ? 0.25 : 0.7;
    if (fIn > 0 && hs > 2.5) vyT += clamp(-(pitch - 0.25), -1, 1) * hs * 0.45;
    const tired = this.stamina <= 0.5;
    if (inp.isDown('up') && !tired) { vyT = P.climbSpeed + Math.max(0, vyT * 0.5); flap = 1; }
    if (inp.isDown('down')) { vyT = -P.diveSpeed; flap = 0; }
    if (tired) vyT = Math.min(vyT, -1.6);
    if (this.pos.y > P.maxAltitude) vyT = Math.min(vyT, -0.5);
    this.vel.y = damp(this.vel.y, vyT, 3, dt);
    this.flapLevel = flap;
    if (boost) this.flapLevel = 1;

    const prevYaw = this.yaw;
    if (hs > 0.3) this.yaw = dampAngle(this.yaw, Math.atan2(this.vel.x, this.vel.z), 5, dt);
    else if (hasMove) this.yaw = dampAngle(this.yaw, Math.atan2(move.x, move.z), 5, dt);
    const yawRate = wrapAngle(this.yaw - prevYaw) / Math.max(dt, 1e-4);

    // Ayuda al aterrizaje: si bajas despacio cerca de un posadero estrecho, te centra encima
    if (hs < 3.5 && this.vel.y < 0.2 && !inp.isDown('up')) {
      const near = g.world.physics.groundAt(this.pos.x, this.pos.z, this.pos.y, 0.05, 0.4);
      const here = g.world.physics.groundAt(this.pos.x, this.pos.z, this.pos.y, 0.05, 0);
      if (near.collider && near.y > here.y + 0.2 && this.pos.y - near.y < 1.8) {
        const t = g.world.physics.closestOnTop(near.collider, this.pos.x, this.pos.z);
        this.pos.x += (t.x - this.pos.x) * Math.min(1, 4 * dt);
        this.pos.z += (t.z - this.pos.z) * Math.min(1, 4 * dt);
      }
    }

    const prevY = this.pos.y;
    const hit = this._mueve(this.vel.x * dt, this.vel.y * dt, this.vel.z * dt, P.stepHeight);
    if (hs > P.bonkSpeed && hit.golpe > P.bonkFrontal) this._bonk(hit);

    // ¿Aterrizamos? Un borde sólido que queda a la altura de un escalón se sube, no se choca
    const alto = Math.max(prevY, this.pos.y);
    let gr = this._ground(this.pos.x, this.pos.z, alto, 0.05);
    const borde = this._ground(this.pos.x, this.pos.z, alto, P.stepHeight);
    if (borde.collider?.solid && borde.y > gr.y) gr = borde;
    if (this.pos.y <= gr.y && this.vel.y <= 0.5 && this.airTime > 0.15) {
      this.pos.y = gr.y;
      this.state = 'ground';
      this.vel.y = 0;
      this.vel.x *= 0.3; this.vel.z *= 0.3;
      this._setSurface(gr);
      g.audio?.flap(false);
      if (gr.y > 0.3) g.fx?.dust(this.pos);
      g.events.emit('land', { tag: gr.tag, y: gr.y, pos: this.pos.clone(), platform: gr.platform });
    } else if (this.pos.y < gr.y) {
      this.pos.y = gr.y;
      this.vel.y = Math.max(0, this.vel.y);
    }
    this.altitudeMax = Math.max(this.altitudeMax, this.pos.y);

    // Animación de vuelo
    const a = this.model.anim;
    a.flap = this.flapLevel;
    a.bank = damp(a.bank, clamp(-yawRate * 0.12, -0.7, 0.7), 6, dt);
    a.pitch = damp(a.pitch, clamp(-this.vel.y * 0.08, -0.5, 0.6), 6, dt);
    if (this.flapLevel > 0.6 && Math.random() < dt * 3) g.audio?.flap(true, 0.4);
  },

  _bonk(hit) {
    const g = this.game;
    this.stun = 0.9;
    this.vel.multiplyScalar(0.3);
    this.vel.x += hit.nx * hit.golpe * P.bonkBounce;   // sale despedida de la pared
    this.vel.z += hit.nz * hit.golpe * P.bonkBounce;
    g.fx?.feather(this.pos.clone().setY(this.pos.y + 0.2), this.model.variant.wing, 5);
    g.audio?.bonk();
    g.events.emit('bonk', {});
    g.events.emit('toast', { text: '¡Pum! Cristal no, pared…' });
  },
};
