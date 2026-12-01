// Músico callejero con acordeón. Deja una moneda en su sombrero y te dedica una canción.
import * as THREE from 'three';
import { PHRASES } from '../../../config.js';
import { LAYOUT } from '../../../world/layout.js';
import { rand } from '../../../core/utils.js';

export const busker = {
  model: { busker: true },
  home: 'vanish',
  leavesInRain: true,

  spawn(mgr) {
    const game = mgr.game, B = LAYOUT.busker;
    const b = mgr.add('busker', { seat: { x: B.x, z: B.z, ry: B.ry, standing: true } });
    // sombrero en el suelo, delante
    const hat = new THREE.Group();
    const felt = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, side: THREE.DoubleSide });
    hat.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 14), felt));
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.1, 14, 1, true), felt);
    crown.position.y = 0.05; hat.add(crown);
    hat.position.set(B.x + Math.sin(B.ry) * 0.8, 0.13, B.z + Math.cos(B.ry) * 0.8);
    game.scene.add(hat);
    mgr.hatPos = hat.position;
    game.events.on('drop', ({ item, by }) => {
      if (by !== 'player' || item.type !== 'coin' || b.away) return;
      if (Math.hypot(item.pos.x - mgr.hatPos.x, item.pos.z - mgr.hatPos.z) > 1.6) return;
      game.items.remove(item);
      b.say(PHRASES.busker, 2.5);
      b.playing = 9; b.timer = 40;
      game.audio?.tune?.(b.pos, 0.8);
      game.addScore(30, 'propina');
      game.bubbles?.float('+30', b.pos.clone().setY(2));
      game.events.emit('tip', {});
    });
  },

  update(h, dt) {
    h.stand(dt);
    h.model.anim.play = h.playing > 0 ? 1 : 0.35;
    h.playing = Math.max(0, (h.playing || 0) - dt);
    if (h.timer <= 0) {
      h.timer = rand(25, 45);
      if (h.game.camera.position.distanceTo(h.pos) < 25) h.game.audio?.tune?.(h.pos, 0.35);
      h.playing = 7;
    }
  },
};
