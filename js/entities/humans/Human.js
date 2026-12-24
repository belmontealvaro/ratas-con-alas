// =============================================================
//  Human — un vecino de la plaza. Lo común a todos:
//  andar por el grafo de caminos, reaccionar a la caca, llevar
//  paraguas o globo, dejar que una paloma se le pose en la cabeza,
//  irse a casa de noche. Lo específico lo pone su ROL (./roles/).
// =============================================================
import * as THREE from 'three';
import { CONFIG, PHRASES } from '../../config.js';
import { crearPersona } from '../modelos.js';
import { PATHS, MAPA } from '../../world/layout.js';
import { rand, pick, damp, dampAngle, chance } from '../../core/utils.js';
import { ROLES } from './roles/index.js';
import { esquivar, haciaCasa } from './caminos.js';

const H = CONFIG.humans;

export class Human {
  constructor(mgr, role, opts = {}) {
    this.mgr = mgr;
    this.game = mgr.game;
    this.role = role;
    this.R = ROLES[role];
    this.isKid = role === 'kid';
    this.model = crearPersona({ ...(opts.model || this.R.model), rol: role });
    this.game.scene.add(this.model);
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.speed = 0;
    this.baseSpeed = this.isKid ? H.kidRunSpeed : rand(...H.walkSpeed);
    this.moving = false;
    this.angry = 0;
    this.shooing = false;
    this.hurry = 0;
    this.timer = rand(1, 4);
    this.lastNode = null;
    this.node = null;
    this.seat = opts.seat || null;
    this.table = opts.table || null;
    this.splats = 0;
    this.lastDelta = new THREE.Vector3();
    this.annoy = 0;
    this.nightOwl = chance(0.35);
    this.away = false;
    this._tmp = new THREE.Vector3();
    this._avisos = new Map();     // cosas pendientes, en tiempo de juego
    if (this.R.balloon) this.giveBalloon();

    if (this.seat) {
      this.pos.set(this.seat.x, 0, this.seat.z);
      this.yaw = this.seat.ry;
      this.model.anim.sit = this.seat.standing ? 0 : 1;
    } else {
      const n = Math.floor(Math.random() * PATHS.nodes.length);
      this.node = n;
      this.pos.set(PATHS.nodes[n].x, 0, PATHS.nodes[n].z);
      this.pickNext();
    }

    // Diana de caca
    this.target = {
      kind: this.isKid ? 'kid' : 'human', owner: null, human: this,
      hit: (p) => {
        if (this.away) return false;
        if (this.model.umbrella.visible) {
          const u = this.model.umbrella.getWorldPosition(this._tmp);
          if (Math.hypot(p.x - u.x, p.z - u.z) < 0.6 && p.y > u.y && p.y < u.y + 0.5) return true;
        }
        const top = this.pos.y + this.headY();
        return Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < (this.isKid ? 0.2 : 0.27) && p.y > this.pos.y + 0.2 && p.y < top + 0.05;
      },
      kindAt: (p) => (this._umbrellaBlocks(p) ? 'umbrella' : (this.isKid ? 'kid' : 'human')),
      onSplat: (p) => {
        if (this._umbrellaBlocks(p)) { if (chance(0.5)) this.say(['¡Ja! Paraguas', 'Hoy no, paloma', 'Previsora que es una']); return this.model.umbrella; }
        this.onPooped(p);
        return p.y > this.pos.y + this.headY() - 0.3 ? this.model.head : this.model.torsoMesh;
      },
    };
    this.game.targets.push(this.target);

    // Plataforma: la paloma se puede posar en la cabeza
    this.platform = {
      tag: 'human-head', delta: this.lastDelta, human: this,
      topAt: (x, z, yMax) => {
        if (this.away) return null;
        const top = this.pos.y + this.headY() + 0.02;
        if (top > yMax) return null;
        const r = this.isKid ? 0.1 : 0.14;
        return Math.hypot(x - this.pos.x, z - this.pos.z) < r ? top : null;
      },
      onLand: () => this.onHeadLanding(),
    };
    this.game.platforms.push(this.platform);
  }

  headY() { return (this.model.headTopLocal() + (this.model._s.sit > 0.5 ? -(this.model.bajaSentada ?? 0.43) : 0)) * this.model.scale.y; }

  say(list, dur = 2.2) { this.game.bubbles?.say(this, pick(list), dur); }

  /** Ejecuta fn dentro de seg segundos de juego (se para con la pausa). Una misma clave sustituye a la anterior. */
  dentroDe(seg, clave, fn) { this._avisos.set(clave, { t: seg, fn }); }

  _avisar(dt) {
    for (const [clave, a] of this._avisos) if ((a.t -= dt) <= 0) { this._avisos.delete(clave); a.fn(); }
  }

  espantar(seg) {
    this.shooing = true; this.model.anim.shoo = 1;
    this.dentroDe(seg, 'espantar', () => { this.shooing = false; this.model.anim.shoo = 0; });
  }

  // ---------- Caminar ----------
  pickNext() {
    const adj = PATHS.adj[this.node];
    let opts = adj.filter((n) => n !== this.lastNode);
    if (!opts.length) opts = adj;
    this.lastNode = this.node;
    this.irA(this.wantsHome() ? haciaCasa(this.node) : pick(opts));
  }

  irA(nodo) {
    const n = PATHS.nodes[nodo];
    this.node = nodo;
    this.goal = { x: n.x + rand(-0.8, 0.8), z: n.z + rand(-0.8, 0.8) };
  }

  walk(dt, speedMul = 1) {
    const dx = this.goal.x - this.pos.x, dz = this.goal.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const sp = this.baseSpeed * speedMul * (this.hurry > 0 ? 1.6 : 1);
    const lado = d > 0.01 ? esquivar(this, dx / d, dz / d) : 0;
    if (d < 0.3 || (lado && d < 1)) return true;      // si hay alguien justo en el sitio, vale con llegar cerca
    this.speed = damp(this.speed, sp, 4, dt);
    this.desvio = damp(this.desvio || 0, lado, 5, dt);
    let mx = dx / d - this.desvio * dz / d, mz = dz / d + this.desvio * dx / d;
    const paso = this.speed * dt, L = Math.hypot(mx, mz);
    mx /= L; mz /= L;
    // apartarse no vale para meterse en una pared
    if (this.game.world.physics.pointInside(this.pos.x + mx * (paso + 0.2), this.pos.y + 0.6, this.pos.z + mz * (paso + 0.2))) { mx = dx / d; mz = dz / d; this.desvio = 0; }
    this.pos.x += mx * paso;
    this.pos.z += mz * paso;
    this.yaw = dampAngle(this.yaw, Math.atan2(mx, mz), 6, dt);
    this.moving = true;
    return false;
  }

  stand(dt) { this.speed = damp(this.speed, 0, 8, dt); this.moving = false; }

  // ¿Esperar en el paso de cebra porque viene un coche?
  crossingBlocked() {
    const n = PATHS.nodes[this.node], l = PATHS.nodes[this.lastNode];
    if (!n || !l) return false;
    const crossing = (n.tag === 'sidewalk' && l.tag === 'square') || (l.tag === 'sidewalk' && n.tag === 'square');
    if (!crossing) return false;
    if (!MAPA.esperaCruce(this.pos.x, this.pos.z)) return false; // lejos, o ya cruzando: que acabe
    return this.game.cars?.list.some((c) => c.pos.distanceTo(this.pos) < 10 && c.speed > 2) ?? false;
  }

  // ---------- Accesorios ----------
  _umbrellaBlocks(p) { return this.model.umbrella.visible && p.y > this.pos.y + this.headY() - 0.05; }

  giveBalloon() {
    if (!this.balloon) {
      const g = new THREE.Group();
      const col = pick([0xe63946, 0x2a9df4, 0xf4d03f, 0x8e44ad, 0x2ecc71]);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.1 }));
      ball.scale.y = 1.15; ball.position.y = 1.25; ball.castShadow = true;
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.1, 3), new THREE.MeshBasicMaterial({ color: 0xdddddd }));
      str.position.y = 0.6;
      g.add(ball, str);
      g.position.set(0.3, 1.2, 0.1);
      this.model.add(g);
      this.balloon = g; this.balloonBall = ball; this.balloonColor = col;
    }
    this.balloon.visible = true;
  }

  popBalloon() {
    const g = this.game;
    const wp = this.balloonBall.getWorldPosition(new THREE.Vector3());
    this.balloon.visible = false;
    g.fx?.emit(wp, 24, { color: this.balloonColor, speed: 3, up: 1, life: 0.7 });
    g.audio?.pop?.(wp);
    this.angry = 2.5;
    this.say(PHRASES.balloon, 2.2);
    g.events.emit('balloon', { human: this });
    g.addScore(15, 'globo');
    g.bubbles?.float('+15', wp);
    this.dentroDe(H.globoNuevo, 'globo', () => this.giveBalloon());   // los padres compran otro
  }

  // ---------- Reacciones ----------
  onPooped() {
    this.splats++;
    this.angry = H.angryTime;
    this.hurry = 10;
    this.say(this.R.frases?.pooped || PHRASES.pooped);
    this.R.onPooped?.(this);
    this.game.audio?.yell(this.isKid, this.pos);
    this.model.anim.wipe = 0;
    this.dentroDe(H.limpiarse[0], 'limpiarse', () => {
      this.model.anim.wipe = 1;
      this.dentroDe(H.limpiarse[1], 'limpia', () => { this.model.anim.wipe = 0; this.game.poop.clearOn(this.model.head); this.game.poop.clearOn(this.model.torsoMesh); });
    });
  }

  onHeadLanding() {
    this.annoy = 1.6;
    this.game.events.emit('ride', { human: this });
    if (this.R.frases?.head) this.say(this.R.frases.head);
    else if (this.isKid) this.say(['¡Mamá, mira!', '¡Tengo una paloma!']);
    else this.say(['¿Qué tengo en la cabeza?', '¡Quita, bicho!', 'Ay, ay, ay…']);
  }

  // De noche (o con lluvia, según el rol) se van a casa y vuelven después
  //   R.home = 'vanish' → desaparece en el sitio · 'walk' → se va andando por la acera
  _awayCheck() {
    const R = this.R, night = !!this.game.day?.isNight, rain = !!this.game.weather?.raining;
    if (R.home === 'vanish') {
      const gone = night || (R.leavesInRain && rain);
      if (gone !== this.away) this._ausentar(gone);
      return this.away;
    }
    if (R.home !== 'walk' || this.nightOwl) return false;
    if (night && !this.away && this.enCasa) this._ausentar(true);
    else if (!night && this.away) this._ausentar(false);
    return this.away;
  }

  _ausentar(si) {
    this.away = si; this.model.visible = !si;
    this.moving = false; this.speed = 0; this.angry = 0; this.enCasa = false;   // que no asuste a nadie sin estar
  }

  wantsHome() { return this.R.home === 'walk' && !this.nightOwl && !!this.game.day?.isNight; }

  // ---------- Bucle ----------
  update(dt) {
    this._avisar(dt);
    if (this._awayCheck()) return;
    const prev = this._tmp.copy(this.pos).clone();
    this.angry = Math.max(0, this.angry - dt);
    this.hurry = Math.max(0, this.hurry - dt);
    this.timer -= dt;
    const a = this.model.anim;
    a.angry = this.angry > 0 ? 1 : 0;

    // Paraguas: si llueve, quien tenga lo abre
    const rainy = !!this.game.weather?.raining;
    if (this.R.umbrella) {
      this._umbrellaOwner ??= chance(0.75);
      if (this._umbrellaOwner && this.model.umbrella.visible !== rainy) this.model.umbrella.visible = rainy;
      if (rainy) this.hurry = Math.max(this.hurry, 0.5);
    }

    // Globo: si la paloma lo toca, ¡pum!
    if (this.balloon?.visible) {
      const wp = this.balloonBall.getWorldPosition(this._tmp);
      const pp = this.game.player.pos;
      if (Math.hypot(pp.x - wp.x, pp.y + 0.15 - wp.y, pp.z - wp.z) < 0.4) this.popBalloon();
      this.balloon.rotation.z = Math.sin(this.game.time * 1.7 + this.pos.x) * 0.12;
    }

    // ¿Paloma en la cabeza? Al rato la espanta
    const p = this.game.player;
    if (p.platform === this.platform) {
      this.annoy -= dt;
      if (this.annoy <= 0) {
        this.espantar(0.9);
        p.takeoff(true); p.vel.y = 3; p.vel.x += rand(-2, 2); p.vel.z += rand(-2, 2);
        this.say(PHRASES.shoo);
      }
    }

    if (this.angry > 0) {
      this.moving = false; this.speed = 0;
      this.yaw = dampAngle(this.yaw, Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 5, dt);
    } else {
      this.R.update(this, dt);
    }

    // altura: suben aceras y escalones
    const g = this.game.world.physics.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.3, 0.3);
    const gy = g.collider && ['sidewalk', 'church-steps'].includes(g.collider.tag) ? g.y : 0;
    this.pos.y = this.seat && !this.seat.standing ? 0 : damp(this.pos.y, gy, 12, dt);

    this.model.position.copy(this.pos);
    this.model.rotation.y = this.yaw;
    a.speed = this.speed;
    this.model.update(dt);
    this.lastDelta.subVectors(this.pos, prev);
  }
}
