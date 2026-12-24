// Cámara en tercera persona que orbita con el ratón y evita atravesar paredes.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { clamp, damp } from '../core/utils.js';

const C = CONFIG.camera;

export class CameraRig {
  constructor(game) {
    this.game = game;
    this.yaw = Math.PI;      // misma convención que la paloma: mira hacia (sin yaw, cos yaw)
    this.pitch = 0.28;       // positivo = cámara arriba mirando hacia abajo
    this.zoom = 1;
    this.dist = C.distanceWalk;
    this.target = new THREE.Vector3();
    this.shake = 0;
    this._dir = new THREE.Vector3();
    game.events.on('bonk', () => { this.shake = 0.4; });
    game.events.on('bell', (e) => { if (!e.auto) this.shake = Math.max(this.shake, 0.25); });
  }

  init() {
    const p = this.game.player;
    this.yaw = p.yaw;
    this.target.copy(p.pos);
  }

  update(dt) {
    const g = this.game, inp = g.input, p = g.player;
    const sens = C.sensitivity * (g.settings.sensitivity || 1);
    this.yaw -= inp.mouseDX * sens;
    this.pitch += inp.mouseDY * sens * (g.settings.invertY ? -1 : 1);
    // Sin captura de ratón: girar al acercar el cursor a los bordes
    if (inp.freeLook && inp.active) {
      const edge = (v) => (v < 0.12 ? (v - 0.12) / 0.12 : v > 0.88 ? (v - 0.88) / 0.12 : 0);
      this.yaw -= edge(inp.mouseX) * 2.2 * dt * (g.settings.sensitivity || 1);
      this.pitch += edge(inp.mouseY) * 1.2 * dt * (g.settings.invertY ? -1 : 1);
    }
    this.pitch = clamp(this.pitch, C.minPitch, C.maxPitch);
    if (inp.wheel) this.zoom = clamp(this.zoom * Math.pow(C.zoomStep, inp.wheel), C.zoomMin, C.zoomMax);

    // En vuelo la cámara apunta un poco por debajo de la paloma: se ve más suelo (y la mira)
    this.flyOff = damp(this.flyOff || 0, p.flying ? -0.7 : 0, p.flying ? 3 : 8, dt);
    // ...pero nunca por debajo del suelo que pisa (si no, la cámara se mete en él)
    const floorY = this.game.world.physics.groundAt(p.pos.x, p.pos.z, p.pos.y + 0.05, 0.05).y;
    const want = new THREE.Vector3(p.pos.x, Math.max(floorY + 0.2, p.pos.y + C.heightOffset + this.flyOff), p.pos.z);
    this.target.x = damp(this.target.x, want.x, C.followLerp * 1.5, dt);
    this.target.y = damp(this.target.y, want.y, C.followLerp, dt);
    this.target.z = damp(this.target.z, want.z, C.followLerp * 1.5, dt);

    // Al seguir con retraso, el objetivo puede quedar tras una esquina o en un techo: se acerca a la paloma
    this._sinTapar(p);

    const base = p.flying ? C.distanceFly : C.distanceWalk;
    const wantDist = clamp(base * this.zoom, C.minDistance, C.maxDistance);

    // Con una pared justo detrás no cabe la cámara: se levanta hasta que quepa y mira desde arriba
    this.lift = damp(this.lift || 0, this._cabeceoLibre(wantDist) - this.pitch, C.liftLerp, dt);
    const dir = this._direccion(this.pitch + this.lift, new THREE.Vector3());

    // Colisión de cámara contra el escenario
    const d = this._distLibre(dir, wantDist);
    this.dist = d < this.dist ? d : damp(this.dist, d, 4, dt);

    const cam = g.camera;
    cam.position.copy(this.target).addScaledVector(dir, this.dist);
    const suelo = g.world.physics.groundAt(cam.position.x, cam.position.z, cam.position.y, C.floorMargin).y;
    cam.position.y = Math.max(cam.position.y, suelo + C.floorMargin);
    p.model.visible = this.dist > C.hideDistance;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      cam.position.x += (Math.random() - 0.5) * this.shake * 0.3;
      cam.position.y += (Math.random() - 0.5) * this.shake * 0.3;
    }
    cam.lookAt(this.target);

    // FOV ligeramente mayor a gran velocidad
    const hs = Math.hypot(p.vel.x, p.vel.z);
    const fov = C.fov + (p.flying ? clamp((hs - 6) * 1.2, 0, 12) : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = damp(cam.fov, fov, 3, dt); cam.updateProjectionMatrix(); }
  }

  // Dirección del objetivo a la cámara
  _direccion(pitch, v) {
    const cp = Math.cos(pitch);
    return v.set(-Math.sin(this.yaw) * cp, Math.sin(pitch), -Math.cos(this.yaw) * cp);
  }

  _distLibre(dir, max) {
    const t = this.target;
    const hit = this.game.world.physics.raycast(t.x, t.y, t.z, dir.x, dir.y, dir.z, max + C.wallMargin);
    return Math.max(Math.min(max, hit.dist - C.wallMargin), 0.12);
  }

  _cabeceoLibre(max) {
    let mejor = this.pitch, dist = this._distLibre(this._direccion(mejor, this._dir), max);
    for (let a = this.pitch + C.liftStep; dist < C.minRoom && a < C.maxPitch + C.liftStep; a += C.liftStep) {
      const pitch = Math.min(a, C.maxPitch), d = this._distLibre(this._direccion(pitch, this._dir), max);
      if (d > dist + 0.05) { mejor = pitch; dist = d; }
    }
    return mejor;
  }

  _sinTapar(p) {
    const t = this.target, y = p.pos.y + p.height * 0.6;
    const dx = t.x - p.pos.x, dy = t.y - y, dz = t.z - p.pos.z, l = Math.hypot(dx, dy, dz);
    if (l < 1e-4) return;
    const hit = this.game.world.physics.raycast(p.pos.x, y, p.pos.z, dx / l, dy / l, dz / l, l + C.targetMargin);
    if (!hit.collider) return;
    const k = Math.max(0, hit.dist - C.targetMargin) / l;
    t.set(p.pos.x + dx * k, y + dy * k, p.pos.z + dz * k);
  }
}
