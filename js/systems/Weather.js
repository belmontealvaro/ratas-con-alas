// Tiempo atmosférico: despejado ↔ nublado ↔ lluvia.
// Expone: weather.rain (0..1), weather.cloud (0..1), weather.raining (bool).
// Otros sistemas lo leen (DayCycle oscurece, Humans sacan paraguas, Audio suena).
// Tecla L: forzar/quitar lluvia.
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { damp, rand, chance } from '../core/utils.js';
import { G } from '../graficos/registro.js';

const W = CONFIG.weather;
const N = 4000;
const BOX = 26;   // cubo de lluvia alrededor de la cámara

export class Weather {
  constructor(game) {
    this.game = game;
    this.rain = 0;
    this.cloud = 0;
    this.target = { rain: 0, cloud: 0 };
    this.timer = rand(W.minSpell, W.maxSpell);

    const pos = new Float32Array(N * 6);
    this.speed = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const x = rand(-BOX, BOX), y = rand(0, BOX * 1.2), z = rand(-BOX, BOX);
      pos.set([x, y, z, x, y - 0.35, z], i * 6);
      this.speed[i] = rand(11, 15);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xaec4d6, transparent: true, opacity: 0, depthWrite: false }));
    this.lines.frustumCulled = false;
    game.scene.add(this.lines);

    addEventListener('keydown', (e) => {
      if (e.code === 'KeyL' && !e.repeat && !e.ctrlKey && !e.metaKey && game.started && !game.paused) this.toggle();
    });
  }

  get raining() { return this.rain > 0.3; }

  toggle() {
    const on = this.target.rain < 0.5;
    this.target = on ? { rain: 1, cloud: 1 } : { rain: 0, cloud: 0.2 };
    this.timer = rand(W.minSpell, W.maxSpell);
    this.game.events.emit('toast', { text: on ? 'Empieza a llover…' : 'Escampa' });
  }

  update(dt) {
    if (this.game.started) this.timer -= dt;   // en el menú el tiempo no cambia
    if (this.timer <= 0) {
      const llovia = this.target.rain > 0;
      this.timer = rand(W.minSpell, W.maxSpell);
      const r = Math.random();
      if (r < W.rainChance) this.target = { rain: 1, cloud: 1 };
      else if (r < W.rainChance + 0.3) this.target = { rain: 0, cloud: 0.7 };
      else this.target = { rain: 0, cloud: 0 };
      const llueve = this.target.rain > 0;
      if (llueve !== llovia) this.game.events.emit('toast', { text: llueve ? 'Se está poniendo a llover' : 'Escampa' });
    }
    this.cloud = damp(this.cloud, this.target.cloud, 0.4, dt);
    this.rain = damp(this.rain, this.target.rain * Math.min(1, this.cloud * 1.2), 0.5, dt);

    if (G.cielo) return;   // la lluvia realista la dibuja js/graficos/cielo
    // Gotas
    const vis = this.rain > 0.02;
    this.lines.visible = vis;
    if (vis) {
      this.lines.material.opacity = 0.7 * this.rain;
      const cam = this.game.camera.position;
      this.lines.position.set(cam.x, cam.y - BOX * 0.5, cam.z);
      const p = this.lines.geometry.attributes.position.array;
      const active = Math.floor(N * this.rain);
      for (let i = 0; i < N; i++) {
        const o = i * 6;
        if (i >= active) { p[o + 1] = -999; p[o + 4] = -999; continue; }
        let y = p[o + 1] - this.speed[i] * dt;
        if (y < 0 || y > BOX * 1.2) {
          y = BOX * 1.2;
          p[o] = p[o + 3] = rand(-BOX, BOX);
          p[o + 2] = p[o + 5] = rand(-BOX, BOX);
        }
        p[o + 1] = y; p[o + 4] = y - 0.35;
      }
      this.lines.geometry.attributes.position.needsUpdate = true;
      // salpicaduras en el suelo cerca de la paloma
      if (chance(dt * 30 * this.rain)) {
        const pl = this.game.player.pos;
        const x = pl.x + rand(-6, 6), z = pl.z + rand(-6, 6);
        const gy = this.game.world.physics.groundAt(x, z, 80, 0).y;
        this.game.fx?.emit({ x, y: gy + 0.02, z }, 3, { color: 0xcfe0ee, speed: 0.6, up: 0.8, life: 0.3 });
      }
    }
  }
}
