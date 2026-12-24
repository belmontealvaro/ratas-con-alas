// Interfaz: marcador, barras, misiones, avisos, menús de inicio y pausa.
import { NIVELES } from '../data/calidad.js';
import { Q, cambiarGraficos } from '../graficos/registro.js';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { MAPA } from '../world/layout.js';
import { MAPAS, cambiarMapa } from '../world/mapas/index.js';
import { PIGEON_VARIANTS } from '../entities/PigeonModel.js';

const $ = (id) => document.getElementById(id);
const P = CONFIG.pigeon;

const VARIANT_NAMES = { bluebar: 'Clásica', checker: 'Moteada', white: 'Blanca', red: 'Rojiza', black: 'Tizón', pied: 'Pía' };

export class HUD {
  constructor(game) {
    this.game = game;
    this.el = {
      hud: $('hud'), score: $('score'), clock: $('clock'), stamina: $('stamina'), belly: $('belly'),
      alt: $('alt'), carry: $('carry'), missions: $('missions'), prompt: $('prompt'), toasts: $('toasts'),
      overlay: $('overlay'), play: $('play'), title: $('ov-title'), done: $('done'), help: $('help'),
      sens: $('set-sens'), inv: $('set-inv'), vol: $('set-vol'), shadows: $('set-shadows'), inf: $('set-inf'),
      variants: $('variants'), reset: $('reset'), freelook: $('freelook'), beacon: $('beacon'),
      fx: $('set-fx'), low: $('set-low'), showFps: $('set-fps'), fps: $('fps'),
    };
    this._t = 0;
    this._photo = false;
    this._setupMenu();
    game.events.on('toast', (e) => this.toast(e.text, e.big));
    game.events.on('missions-changed', () => this.renderMissions());
    game.events.on('mission', () => this.renderMissions());
    game.events.on('score', (e) => {
      this.el.score.textContent = e.score;
      if (e.delta > 0) { this.el.score.classList.remove('pop'); void this.el.score.offsetWidth; this.el.score.classList.add('pop'); }
    });
    game.events.on('splat', (e) => {
      if (e.owner !== 'player') return;
      let pts = { human: 10, kid: 8, car: 6, statue: 5, pigeon: 4, cat: 15, umbrella: 3 }[e.kind];
      // Racha: aciertos a gente seguidos (menos de 8 s entre uno y otro) multiplican
      if (e.kind === 'human' || e.kind === 'kid') {
        this._combo = game.time - (this._lastHit ?? -99) < 8 ? (this._combo || 1) + 1 : 1;
        this._lastHit = game.time;
        if (this._combo > 1) { pts *= this._combo; this.toast(`¡Racha x${this._combo}!`, true); game.events.emit('combo', { n: this._combo }); }
      }
      if (pts) { game.addScore(pts, 'caca'); game.bubbles?.float(`+${pts}`, e.point); this.toast(`+${pts} ${{ human: '¡Diana!', kid: '¡Al crío!', car: 'Coche decorado', statue: 'Homenaje', pigeon: 'Fuego amigo', cat: '¡Toma, gato!', umbrella: 'Paraguas' }[e.kind]}`); }
    });
  }

  init() {
    this.el.score.textContent = this.game.score;
    this.renderMissions();
    this.showMenu(true);
  }

  _setupMenu() {
    const g = this.game, s = g.settings, e = this.el;
    // selector de mapa
    const maps = $('maps');
    maps.innerHTML = Object.values(MAPAS).map((m) => `<button class="mapbtn${m === MAPA ? ' on' : ''}" data-m="${m.id}" aria-pressed="${m === MAPA}">${esc(m.nombre)}${m.enObras ? '<small>en construcción</small>' : ''}</button>`).join('');
    maps.addEventListener('click', (ev) => { const b = ev.target.closest('.mapbtn'); if (b) cambiarMapa(g, b.dataset.m); });
    // selector de gráficos
    const graf = $('graficos');
    graf.innerHTML = Object.entries(NIVELES).map(([k, n]) => `<button class="mapbtn${k === Q.id ? ' on' : ''}" data-g="${k}" aria-pressed="${k === Q.id}">${esc(n.nombre)}</button>`).join('');
    graf.addEventListener('click', (ev) => { const b = ev.target.closest('.mapbtn'); if (b) cambiarGraficos(g, b.dataset.g); });
    if (MAPA.entradilla) $('lede').textContent = MAPA.entradilla + (MAPA.enObras ? ' Mapa en construcción: ya se puede jugar, pero cambiará.' : '');

    // selector de plumaje
    e.variants.innerHTML = Object.entries(PIGEON_VARIANTS).map(([k, v]) => {
      const c = (n) => '#' + n.toString(16).padStart(6, '0');
      return `<button class="swatch" data-v="${k}" aria-label="Plumaje ${VARIANT_NAMES[k]}" title="${VARIANT_NAMES[k]}"
        style="--a:${c(v.body)};--b:${c(v.neckA)};--c:${c(v.bars)}"><span></span><em>${VARIANT_NAMES[k]}</em></button>`;
    }).join('');
    const markVariant = () => e.variants.querySelectorAll('.swatch').forEach((b) => b.classList.toggle('on', b.dataset.v === (s.variant || 'bluebar')));
    markVariant();
    e.variants.addEventListener('click', (ev) => {
      const b = ev.target.closest('.swatch'); if (!b) return;
      s.variant = b.dataset.v; g.saveSettings(); markVariant();
      g.player?.setVariant?.(b.dataset.v);
    });

    e.sens.value = s.sensitivity; e.inv.checked = s.invertY; e.vol.value = s.volume; e.shadows.checked = s.shadows; e.inf.checked = !!s.infinitePoop;
    e.sens.oninput = () => { s.sensitivity = +e.sens.value; g.saveSettings(); };
    e.inv.onchange = () => { s.invertY = e.inv.checked; g.saveSettings(); };
    e.vol.oninput = () => { s.volume = +e.vol.value; g.audio?.setVolume(s.volume); g.saveSettings(); };
    e.shadows.onchange = () => {
      s.shadows = e.shadows.checked; g.saveSettings();
      g.renderer.shadowMap.enabled = s.shadows;
      g.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
    };
    e.inf.onchange = () => { s.infinitePoop = e.inf.checked; g.saveSettings(); };
    e.low.checked = !!s.lowRes; e.showFps.checked = !!s.showFps; e.fps.hidden = !s.showFps;
    e.fx.checked = s.postfx !== false;
    e.fx.onchange = () => { g.postfx?.setEnabled(e.fx.checked); };
    e.low.onchange = () => { s.lowRes = e.low.checked; g.saveSettings(); g.renderer.setPixelRatio(g.pixelRatio()); g.resize(); g.postfx?.resize(); };
    e.showFps.onchange = () => { s.showFps = e.showFps.checked; g.saveSettings(); e.fps.hidden = !s.showFps; };
    e.reset.onclick = () => { g.missions.reset(); g.nest?.reset(); g.score = 0; e.score.textContent = 0; this.renderMissions(); this.renderDone(); };

    e.play.addEventListener('click', () => this.resume());
    g.canvas.addEventListener('click', () => {
      if (g.started && !g.paused && !g.input.locked) g.input.requestLock();
    });
    g.input.onLockChange = (locked) => {
      if (!locked && g.started && !g.paused && !g.input.freeLook) this.showMenu(true);
    };
    g.input.onFallback = (first) => {
      e.freelook.hidden = false;
      if (first) this.toast('Ratón libre: lleva el cursor al borde para girar (clic para capturarlo)', true);
    };

    addEventListener('keydown', (ev) => {
      if (!g.started) return;
      if (ev.code === 'Escape' && g.input.freeLook) { g.paused ? this.resume() : this.showMenu(true); }
      if (ev.code === 'KeyH' && !g.paused) e.help.classList.toggle('show');
      if (ev.code === 'KeyP' && !g.paused) { this._photo = !this._photo; e.hud.classList.toggle('photo', this._photo); }
      if (ev.code === 'KeyM' && !g.paused) { const v = s.volume > 0 ? 0 : 0.7; s.volume = v; e.vol.value = v; g.audio?.setVolume(v); g.saveSettings(); this.toast(v ? 'Sonido activado' : 'Silencio'); }
    });
  }

  resume() {
    const g = this.game;
    g.audio?.unlock();
    g.input.requestLock();
    g.started = true;
    g.input.active = true;
    g.setPaused(false);
    this.el.overlay.classList.remove('show');
    this.el.hud.classList.add('on');
    this.el.play.textContent = 'Seguir jugando';
    this.el.title.textContent = 'Pausa';
  }

  showMenu() {
    const g = this.game;
    g.setPaused(true);
    g.input.active = false;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (_) {} }
    this.renderDone();
    this.el.overlay.classList.add('show');
  }

  renderMissions() {
    const m = this.game.missions;
    if (!m) return;
    const act = m.active;
    const total = m.defs.length, done = m.completed.length;
    this.el.missions.innerHTML = `<h3>Misiones <span>${done}/${total}</span></h3>` + (act.length ? act.map((d) => {
      const s = m.state.get(d.id);
      const pct = Math.round((s.progress / d.goal) * 100);
      return `<li><b>${esc(d.title)}</b><small>${esc(d.desc)}</small>${d.goal > 1 ? `<i style="--p:${pct}%"></i><em>${s.progress}/${d.goal}</em>` : ''}</li>`;
    }).join('') : `<li><b>${esc(MAPA.textos.todo)}</b><small>Has completado todas las misiones. Sigue haciendo el ganso… digo, la paloma.</small></li>`);
  }

  renderDone() {
    const m = this.game.missions;
    if (!m) return;
    const st = document.getElementById('stats');
    if (st) st.textContent = this.game.started ? `Llevas ${this.game.score} puntos y ${m.completed.length} de ${m.defs.length} misiones.` : '';
    const d = m.completed;
    this.el.done.innerHTML = d.length
      ? d.map((x) => `<li>${esc(x.title)}</li>`).join('')
      : '<li class="empty">Aún ninguna. Las primeras salen solas.</li>';
  }

  toast(text, big = false) {
    const t = document.createElement('div');
    t.className = 'toast' + (big ? ' big' : '');
    t.textContent = text;
    this.el.toasts.appendChild(t);
    while (this.el.toasts.children.length > 4) this.el.toasts.firstChild.remove();
    setTimeout(() => t.classList.add('out'), big ? 2600 : 1600);
    setTimeout(() => t.remove(), big ? 3200 : 2200);
  }

  // Indicador de la primera misión activa que tiene sitio concreto
  _beacon() {
    const g = this.game, el = this.el.beacon;
    const m = g.missions?.active.find((x) => x.where);
    const w = m && m.where(g);
    if (!w || this._photo) { el.style.display = 'none'; return; }
    const v = new THREE.Vector3(w.x, (w.y ?? 0) + 0.6, w.z);
    const dist = v.distanceTo(g.player.pos);
    if (dist < 2.5) { el.style.display = 'none'; return; }
    v.project(g.camera);
    const W = innerWidth, H = innerHeight;
    let x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
    const behind = v.z > 1;
    if (behind) { x = W - x; y = H - y; }
    const m2 = 40;
    const off = behind || x < m2 || x > W - m2 || y < m2 || y > H - m2;
    let rot = -45;
    if (off) {
      const cx = W / 2, cy = H / 2;
      const dx = x - cx, dy = y - cy;
      const k = Math.min((W / 2 - m2) / Math.abs(dx || 1e-6), (H / 2 - m2) / Math.abs(dy || 1e-6));
      x = cx + dx * k; y = cy + dy * k;
      rot = Math.atan2(dy, dx) * 180 / Math.PI - 135;
    }
    el.style.display = 'block';
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.querySelector('i').style.setProperty('--r', rot + 'deg');
    el.querySelector('span').textContent = `${m.title} · ${Math.round(dist)} m`;
  }

  update(dt) {
    if (this.game.started) this._beacon();
    this._t -= dt;
    if (this._t > 0) return;
    this._t = 0.08;
    const g = this.game, p = g.player;
    if (!p) return;
    this.el.stamina.style.setProperty('--v', (p.stamina / P.staminaMax * 100).toFixed(1) + '%');
    this.el.stamina.classList.toggle('low', p.stamina < 20);
    const b = Math.floor(p.belly);
    if (this._belly !== b) {
      this._belly = b;
      this.el.belly.innerHTML = Array.from({ length: P.bellyMax }, (_, i) => `<span class="${i < b ? 'f' : ''}"></span>`).join('');
    }
    if (g.settings.showFps) this.el.fps.textContent = `${Math.round(g.fps || 0)} FPS · ${g.renderer.info.render.calls} llamadas`;
    const h = g.day?.hours ?? 12;
    this.el.clock.textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
    this.el.alt.textContent = p.flying ? `${p.pos.y.toFixed(1)} m` : (p.surface?.tag && p.pos.y > 0.3 ? 'posada' : 'en el suelo');
    this.el.carry.textContent = p.carried ? `En el pico: ${p.carried.def.name}` : '';
    this.el.carry.hidden = !p.carried;
    const pr = p.prompt;
    if (pr !== this._prompt) {
      this._prompt = pr;
      this.el.prompt.innerHTML = pr ? `<kbd>E</kbd> ${esc(pr)}` : '';
      this.el.prompt.classList.toggle('show', !!pr);
    }
  }
}

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
