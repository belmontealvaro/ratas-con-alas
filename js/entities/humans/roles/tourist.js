// Turista: pasea y se para a fotografiar la estatua, la fuente o la iglesia.
// Si la paloma se cruza en la foto: 'photobomb'.
import * as THREE from 'three';
import { CONFIG } from '../../../config.js';
import { damp, dampAngle, chance } from '../../../core/utils.js';
import { walker } from './walker.js';

export const tourist = {
  model: { tourist: true },
  home: 'walk',
  umbrella: true,

  spawn(mgr) {
    const g = mgr.game, A = g.world.anchors;
    mgr.photoSubjects = [
      { name: 'la estatua', x: A.statue.x, y: A.statue.headY - 0.6, z: A.statue.z },
      { name: 'la fuente', x: 0, y: 2.2, z: 0 },
      { name: 'la iglesia', x: A.belfry.x - 6, y: 9, z: A.belfry.z + 3 },
    ];
    // Flash (una sola luz reutilizada)
    mgr.flashLight = new THREE.PointLight(0xffffff, 0, 8, 2);
    g.scene.add(mgr.flashLight);
    mgr.onUpdate((dt) => {
      if (mgr._flashT > 0) { mgr._flashT -= dt; if (mgr._flashT <= 0) mgr.flashLight.intensity = 0; }
    });
    for (let i = 0; i < (CONFIG.humans.tourists ?? 2); i++) mgr.add('tourist');
  },

  update(h, dt) {
    if (h.photo) {
      const ph = h.photo;
      ph.t -= dt;
      h.speed = damp(h.speed, 0, 8, dt); h.moving = false;
      h.yaw = dampAngle(h.yaw, Math.atan2(ph.look.x - h.pos.x, ph.look.z - h.pos.z), 6, dt);
      h.model.anim.photo = 1;
      if (!ph.shot && ph.t < 1.0) { ph.shot = true; flash(h, ph); }
      if (ph.t <= 0) { h.photo = null; h.model.anim.photo = 0; }
      return;
    }
    const before = h.node;
    walker.update(h, dt);
    if (h.node !== before && chance(0.45) && !h.game.weather?.raining) {
      const subj = h.mgr.photoSubjects.map((s) => ({ s, d: Math.hypot(s.x - h.pos.x, s.z - h.pos.z) }))
        .filter((o) => o.d < 13).sort((a, b) => a.d - b.d)[0];
      if (subj) h.photo = { look: subj.s, name: subj.s.name, t: 2.6, shot: false };
    }
  },
};

function flash(h, ph) {
  const g = h.game, mgr = h.mgr;
  const camPos = h.model.cam ? h.model.cam.getWorldPosition(new THREE.Vector3()) : h.pos.clone().setY(1.6);
  mgr.flashLight.position.copy(camPos);
  mgr.flashLight.intensity = 25;
  mgr._flashT = 0.12;
  g.audio?.shutter?.(camPos);
  // ¿Sale la paloma en la foto?
  const p = g.player.pos;
  const toSubj = new THREE.Vector3(ph.look.x - camPos.x, ph.look.y - camPos.y, ph.look.z - camPos.z).normalize();
  const toP = new THREE.Vector3(p.x - camPos.x, p.y + 0.15 - camPos.y, p.z - camPos.z);
  const dP = toP.length(); toP.normalize();
  if (toSubj.dot(toP) > 0.93 && dP < 16) {
    h.say(['¡Una paloma en mi foto!', '¡Sal de ahí! …Bueno, queda mona', 'Foto del año, oye'], 2.2);
    g.addScore(20, 'foto');
    g.events.emit('photobomb', { subject: ph.name });
    g.events.emit('toast', { text: `¡Sales en la foto de ${ph.name}! (+20)` });
  }
}
