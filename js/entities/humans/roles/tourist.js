// Turista: va de monumento en monumento (los `fotos` del mapa) y en cada uno tira una ráfaga.
// Si la paloma se cruza en la foto: 'photobomb'.
import * as THREE from 'three';
import { CONFIG } from '../../../config.js';
import { dampAngle, pick, rand } from '../../../core/utils.js';
import { walker } from './walker.js';
import { MAPA, PATHS } from '../../../world/layout.js';

const F = CONFIG.humans.fotos;

export const tourist = {
  model: { tourist: true },
  home: 'walk',
  umbrella: true,

  spawn(mgr) {
    const g = mgr.game;
    mgr.photoSubjects = MAPA.fotos(g.world.anchors);
    // Flash: una luz y un destello reutilizados (de día la luz sola no se ve)
    mgr.flashLight = new THREE.PointLight(0xffffff, 0, 8, 2);
    mgr.destello = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaDestello(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    mgr.destello.visible = false;
    g.scene.add(mgr.flashLight, mgr.destello);
    mgr.onUpdate((dt) => {
      if (!(mgr._flashT > 0)) return;
      mgr._flashT -= dt;
      mgr.destello.scale.setScalar(1.5 * Math.max(0.01, mgr._flashT / F.destello));
      if (mgr._flashT <= 0) { mgr.flashLight.intensity = 0; mgr.destello.visible = false; }
    });
    for (let i = 0; i < (CONFIG.humans.tourists ?? 2); i++) mgr.add('tourist');
  },

  update(h, dt) {
    if (h.photo) { posar(h, dt); return; }
    h.descanso = (h.descanso ?? rand(2, 5)) - dt;
    const llegado = h.node;
    walker.update(h, dt);
    if (h.node === llegado || h.wantsHome()) return;     // sigue de camino, o ya se va a casa

    // Acaba de llegar a un cruce: foto si toca, y siguiente paso hacia el próximo monumento
    if (!h.plan || h.plan.nodo === llegado) {
      const sitio = h.plan?.sitio;
      h.plan = elegirPlan(h, llegado, sitio);
      if (sitio) empezar(h, sitio);
    } else if (h.descanso <= 0) {
      const cerca = h.mgr.photoSubjects.find((s) => aTiro(s, PATHS.nodes[llegado]));
      if (cerca) empezar(h, cerca);
    }
    if (h.plan) irA(h, siguiente(llegado, h.plan.nodo));
  },
};

function empezar(h, s) {
  if (h.game.weather?.raining) return;
  h.photo = { look: s, name: s.name, t: F.preparar, hechas: 0, colada: false };
}

// Quieto, cámara en alto y una ráfaga de fotos
function posar(h, dt) {
  const ph = h.photo;
  h.stand(dt);
  h.yaw = dampAngle(h.yaw, Math.atan2(ph.look.x - h.pos.x, ph.look.z - h.pos.z), 6, dt);
  h.model.anim.photo = 1;
  ph.t -= dt;
  if (ph.t > 0) return;
  if (ph.hechas < F.rafaga) {
    ph.hechas++;
    ph.t = ph.hechas < F.rafaga ? F.entreFotos : F.guardar;
    flash(h, ph);
  } else {
    h.photo = null; h.model.anim.photo = 0; h.descanso = rand(...F.descanso);
  }
}

// ¿Se puede fotografiar el monumento s desde el cruce p?
function aTiro(s, p) {
  if (s.desde && s.desde !== p.tag) return false;
  const d = Math.hypot(s.x - p.x, s.z - p.z);
  return d >= F.minimo && d <= (s.alcance ?? F.alcance);
}

// Próximo monumento (mejor si está cerca) y el cruce desde donde se fotografía
function elegirPlan(h, desde, anterior) {
  let mejor = null;
  for (const sitio of h.mgr.photoSubjects) {
    if (sitio === anterior) continue;
    const nodos = PATHS.nodes.map((n, i) => i).filter((i) => i !== desde && aTiro(sitio, PATHS.nodes[i]));
    if (!nodos.length) continue;
    const nota = Math.random() * (Math.hypot(sitio.x - h.pos.x, sitio.z - h.pos.z) + 15);
    if (!mejor || nota < mejor.nota) mejor = { sitio, nodo: pick(nodos), nota };
  }
  return mejor;
}

// Primer cruce del camino más corto entre dos nodos
function siguiente(desde, hasta) {
  const previo = new Map([[hasta, hasta]]), cola = [hasta];
  while (cola.length) {
    const n = cola.shift();
    if (n === desde) return previo.get(n);
    for (const v of PATHS.adj[n]) if (!previo.has(v)) { previo.set(v, n); cola.push(v); }
  }
  return pick(PATHS.adj[desde]);
}

function irA(h, nodo) {
  const n = PATHS.nodes[nodo];
  h.node = nodo;
  h.goal = { x: n.x + rand(-0.8, 0.8), z: n.z + rand(-0.8, 0.8) };
}

function texturaDestello() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function flash(h, ph) {
  const g = h.game, mgr = h.mgr;
  const camPos = h.model.cam ? h.model.cam.getWorldPosition(new THREE.Vector3()) : h.pos.clone().setY(1.6);
  mgr.flashLight.position.copy(camPos);
  mgr.flashLight.intensity = 25;
  mgr.destello.position.copy(camPos); mgr.destello.visible = true;
  mgr._flashT = F.destello;
  g.audio?.shutter?.(camPos);
  // ¿Sale la paloma en la foto? (cuenta una vez por ráfaga)
  if (ph.colada) return;
  const p = g.player.pos;
  const toSubj = new THREE.Vector3(ph.look.x - camPos.x, ph.look.y - camPos.y, ph.look.z - camPos.z).normalize();
  const toP = new THREE.Vector3(p.x - camPos.x, p.y + 0.15 - camPos.y, p.z - camPos.z);
  const dP = toP.length(); toP.normalize();
  if (toSubj.dot(toP) > 0.93 && dP < 16) {
    ph.colada = true;
    h.say(['¡Una paloma en mi foto!', '¡Sal de ahí! …Bueno, queda mona', 'Foto del año, oye'], 2.2);
    g.addScore(20, 'foto');
    g.events.emit('photobomb', { subject: ph.name });
    g.events.emit('toast', { text: `¡Sales en la foto de ${ph.name}! (+20)` });
  }
}
