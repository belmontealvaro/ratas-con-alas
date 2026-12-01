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
    if (inp.wheel) this.zoom = clamp(this.zoom * (inp.wheel > 0 ? 1.12 : 0.89), 0.45, 3);

    // En vuelo la cámara apunta un poco por debajo de la paloma: se ve más suelo (y la mira)
    this.flyOff = damp(this.flyOff || 0, p.flying ? -0.7 : 0, p.flying ? 3 : 8, dt);
    // ...pero nunca por debajo del suelo que pisa (si no, la cámara se mete en él)
    const floorY = this.game.world.physics.groundAt(p.pos.x, p.pos.z, p.pos.y + 0.05, 0.05).y;
    const want = new THREE.Vector3(p.pos.x, Math.max(floorY + 0.2, p.pos.y + C.heightOffset + this.flyOff), p.pos.z);
    this.target.x = damp(this.target.x, want.x, C.followLerp * 1.5, dt);
    this.target.y = damp(this.target.y, want.y, C.followLerp, dt);
    this.target.z = damp(this.target.z, want.z, C.followLerp * 1.5, dt);

    const base = p.flying ? C.distanceFly : C.distanceWalk;
    const wantDist = clamp(base * this.zoom, C.minDistance, C.maxDistance);

    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const dir = new THREE.Vector3(-Math.sin(this.yaw) * cp, sp, -Math.cos(this.yaw) * cp); // de objetivo a cámara

    // Colisión de cámara contra el escenario
    const hit = g.world.physics.raycast(this.target.x, this.target.y, this.target.z, dir.x, dir.y, dir.z, wantDist + 0.2);
    let d = Math.min(wantDist, hit.dist - 0.2);
    d = Math.max(d, 0.12);
    this.dist = d < this.dist ? d : damp(this.dist, d, 4, dt);

    const cam = g.camera;
    cam.position.copy(this.target).addScaledVector(dir, this.dist);
    if (cam.position.y < 0.08) cam.position.y = 0.08;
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
}
