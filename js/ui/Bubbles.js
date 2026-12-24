// Bocadillos de texto sobre las cabezas (DOM proyectado desde 3D).
import * as THREE from 'three';

const MARGEN = 8;   // px entre un bocadillo y el borde de la pantalla

export class Bubbles {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('bubbles');
    this.list = [];
    this._v = new THREE.Vector3();
  }

  // who: cualquier cosa con .pos (y opcional headY())
  say(who, text, dur = 2.2) {
    const old = this.list.find((b) => b.who === who);
    if (old) { old.el.remove(); this.list.splice(this.list.indexOf(old), 1); }
    const el = document.createElement('div');
    el.className = 'bubble';
    el.textContent = text;
    this.root.appendChild(el);
    this.list.push({ who, el, life: dur, medio: el.offsetWidth / 2 + MARGEN });
  }

  // Texto flotante (p. ej. puntos) que sube y se desvanece en un punto 3D
  float(text, pos, cls = '') {
    const el = document.createElement('div');
    el.className = 'floaty ' + cls;
    el.textContent = text;
    this.root.appendChild(el);
    this.list.push({ who: { pos: pos.clone(), headY: () => 0.3 }, el, life: 1.1, float: true });
  }

  update(dt) {
    const cam = this.game.camera;
    const W = innerWidth, H = innerHeight;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.life -= dt;
      const p = b.who.pos;
      const h = (b.who.headY ? b.who.headY() + 0.35 : 2.2) + (b.float ? (1.1 - b.life) * 0.8 : 0);
      this._v.set(p.x, p.y + h, p.z).project(cam);
      const dist = cam.position.distanceTo(p);
      const x = (this._v.x * 0.5 + 0.5) * W;
      let vis = this._v.z < 1 && dist < 40 && x > 0 && x < W;
      if (vis && !b.float) {
        // ¿hay un edificio en medio?
        const c = cam.position, tx = p.x, ty = p.y + h, tz = p.z;
        const dx = tx - c.x, dy = ty - c.y, dz = tz - c.z, L = Math.hypot(dx, dy, dz);
        const hit = this.game.world.physics.raycast(c.x, c.y, c.z, dx / L, dy / L, dz / L, L);
        if (hit.dist < L - 0.6) vis = false;
      }
      b.el.style.display = vis ? 'block' : 'none';
      if (vis) {
        b.el.style.transform = `translate(${b.float ? x : Math.max(b.medio, Math.min(W - b.medio, x))}px, ${(-this._v.y * 0.5 + 0.5) * H}px) translate(-50%, -100%)`;
        b.el.style.opacity = Math.min(1, b.life * 2);
      }
      if (b.life <= 0) { b.el.remove(); this.list.splice(i, 1); }
    }
  }
}
