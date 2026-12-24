// Efectos: partículas (salpicaduras, polvo, migas), plumas que caen
// planeando y corazones. Todo con pools: no crea objetos en caliente.
import * as THREE from 'three';
import { rand } from '../core/utils.js';
import { G } from '../graficos/registro.js';

const N = 900;
const ROCE_PLUMA = 1.2;   // frenado de las plumas, por segundo

export class FX {
  constructor(game) {
    this.game = game;
    // ---- Partículas puntuales ----
    this.pos = new Float32Array(N * 3);
    this.col = new Float32Array(N * 3);
    this.vel = new Float32Array(N * 3);
    this.life = new Float32Array(N);
    this.grav = new Float32Array(N);
    this.next = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo = g;
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.06, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }));
    G.cielo?.redondear(this.points.material);
    this.points.frustumCulled = false;
    for (let i = 0; i < N; i++) this.pos[i * 3 + 1] = -100;
    game.scene.add(this.points);

    // ---- Plumas ----
    const fgeo = new THREE.PlaneGeometry(0.03, 0.08);
    fgeo.translate(0, 0.04, 0);
    this.feathers = [];
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(fgeo, new THREE.MeshStandardMaterial({ color: 0x9aa3ae, side: THREE.DoubleSide, roughness: 0.9 }));
      m.visible = false;
      game.scene.add(m);
      this.feathers.push({ m, life: 0, vel: new THREE.Vector3(), spin: 0, phase: 0 });
    }

    // ---- Corazones / iconos flotantes ----
    const heart = new THREE.Shape();
    heart.moveTo(0, -0.05);
    heart.bezierCurveTo(-0.09, 0.02, -0.04, 0.08, 0, 0.04);
    heart.bezierCurveTo(0.04, 0.08, 0.09, 0.02, 0, -0.05);
    const hgeo = new THREE.ShapeGeometry(heart);
    this.hearts = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(hgeo, new THREE.MeshBasicMaterial({ color: 0xff4d7a, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      m.visible = false;
      game.scene.add(m);
      this.hearts.push({ m, life: 0 });
    }
    this._c = new THREE.Color();
  }

  emit(p, n, { color = 0xffffff, speed = 1, up = 1, spread = 1, gravity = 9.8, life = 0.8 } = {}) {
    this._c.set(color);
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (this.next + 1) % N;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      const a = rand(0, Math.PI * 2), s = rand(0.2, 1) * speed * spread;
      this.vel[i * 3] = Math.cos(a) * s;
      this.vel[i * 3 + 1] = rand(0.4, 1) * up * speed;
      this.vel[i * 3 + 2] = Math.sin(a) * s;
      const v = rand(0.85, 1.1);
      this.col[i * 3] = this._c.r * v; this.col[i * 3 + 1] = this._c.g * v; this.col[i * 3 + 2] = this._c.b * v;
      this.life[i] = life * rand(0.6, 1.2);
      this.grav[i] = gravity;
    }
  }

  splash(p, s = 1) { this.emit(p, Math.round(18 * s), { color: 0xcfeaff, speed: 2.2 * s, up: 1.4 }); }
  dust(p) { this.emit(p, 10, { color: 0xb8ab90, speed: 0.8, up: 0.5, gravity: 1, life: 0.6 }); }
  crumbs(p) { this.emit(p, 6, { color: 0xe8c98a, speed: 0.8, up: 0.8 }); }
  splatFx(p) { this.emit(p, 12, { color: 0xf4f4ee, speed: 1.4, up: 0.8 }); }

  feather(p, color = 0x9aa3ae, n = 3) {
    for (let k = 0; k < n; k++) {
      const f = this.feathers.find((x) => x.life <= 0) || this.feathers[0];
      f.m.material.color.set(color);
      f.m.position.set(p.x + rand(-0.1, 0.1), p.y + rand(0, 0.15), p.z + rand(-0.1, 0.1));
      f.vel.set(rand(-0.6, 0.6), rand(0.3, 1.2), rand(-0.6, 0.6));
      f.life = rand(2.5, 4);
      f.spin = rand(-4, 4);
      f.phase = rand(0, 6);
      f.m.visible = true;
    }
  }

  heart(p) {
    const h = this.hearts.find((x) => x.life <= 0) || this.hearts[0];
    h.m.position.set(p.x + rand(-0.1, 0.1), p.y, p.z + rand(-0.1, 0.1));
    h.life = 1.4;
    h.m.visible = true;
  }

  update(dt) {
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.life[i] <= 0 || this.pos[i * 3 + 1] < 0) { this.pos[i * 3 + 1] = -100; this.life[i] = 0; }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;

    const phys = this.game.world.physics;
    for (const f of this.feathers) {
      if (f.life <= 0) continue;
      f.life -= dt;
      f.phase += dt * 3;
      f.vel.y = Math.max(f.vel.y - 3 * dt, -0.35);
      const roce = Math.exp(-ROCE_PLUMA * dt);
      f.vel.x *= roce; f.vel.z *= roce;
      f.m.position.x += (f.vel.x + Math.sin(f.phase) * 0.4) * dt;
      f.m.position.y += f.vel.y * dt;
      f.m.position.z += f.vel.z * dt;
      f.m.rotation.set(Math.sin(f.phase) * 0.8, f.m.rotation.y + f.spin * dt, Math.cos(f.phase * 0.7) * 0.6);
      const gy = phys.groundAt(f.m.position.x, f.m.position.z, f.m.position.y, 0).y;
      if (f.m.position.y < gy + 0.01) { f.m.position.y = gy + 0.01; f.vel.set(0, 0, 0); f.spin = 0; }
      if (f.life <= 0) f.m.visible = false;
    }

    const cam = this.game.camera;
    for (const h of this.hearts) {
      if (h.life <= 0) continue;
      h.life -= dt;
      h.m.position.y += dt * 0.5;
      h.m.quaternion.copy(cam.quaternion);
      h.m.material.opacity = Math.min(1, h.life);
      h.m.scale.setScalar(1 + (1.4 - h.life) * 0.5);
      if (h.life <= 0) h.m.visible = false;
    }
  }
}
