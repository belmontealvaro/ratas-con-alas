// Interfaz: marcador, barras, misiones, avisos, menús de inicio y pausa.
import { NIVELES } from '../data/calidad.js';
import { Q, cambiarGraficos } from '../graficos/registro.js';
import { CONFIG } from '../config.js';
import { MAPA } from '../world/layout.js';
import { MAPAS, cambiarMapa } from '../world/mapas/index.js';
import { Indicador } from './Indicador.js';
import { PIGEON_VARIANTS } from '../entities/PigeonModel.js';

const $ = (id) => document.getElementById(id);
const P = CONFIG.pigeon;

const PAUSA_CAPTURA = 1300;   // ms: tras pulsar Esc, el navegador no deja volver a capturar el ratón enseguida
const CONFIRMAR = 4000;       // ms para confirmar el reinicio
const VARIANT_NAMES = { bluebar: 'Clásica', checker: 'Moteada', white: 'Blanca', red: 'Rojiza', black: 'Tizón', pied: 'Pía' };

export class HUD {
  constructor(game) {
    this.game = game;
    this.el = {
      hud: $('hud'), score: $('score'), clock: $('clock'), stamina: $('stamina'), belly: $('belly'),
      alt: $('alt'), carry: $('carry'), missions: $('missions'), prompt: $('prompt'), toasts: $('toasts'),
      overlay: $('overlay'), play: $('play'), title: $('ov-title'), done: $('done'), help: $('help'),
      sens: $('set-sens'), inv: $('set-inv'), vol: $('set-vol'), shadows: $('set-shadows'), inf: $('set-inf'),
      variants: $('variants'), reset: $('reset'), freelook: $('freelook'),
      fx: $('set-fx'), low: $('set-low'), showFps: $('set-fps'), fps: $('fps'), aviso: $('aviso-ajuste'),
    };
    this._t = 0;
    this._photo = false;
    this.indicador = new Indicador(game);
    this._setupMenu();
    this._setupTeclas();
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
    maps.addEventListener('click', (ev) => { const b = ev.target.closest('.mapbtn'); if (b) this._cambiar('mapa', b.dataset.m, MAPA.id, cambiarMapa); });
    // selector de gráficos
    const graf = $('graficos');
    graf.innerHTML = Object.entries(NIVELES).map(([k, n]) => `<button class="mapbtn${k === Q.id ? ' on' : ''}" data-g="${k}" aria-pressed="${k === Q.id}">${esc(n.nombre)}</button>`).join('');
    graf.addEventListener('click', (ev) => { const b = ev.target.closest('.mapbtn'); if (b) this._cambiar('graficos', b.dataset.g, Q.id, cambiarGraficos); });
    this.guarda = puedeGuardar();
    $('sin-guardado').hidden = this.guarda;
    if (MAPA.entradilla) $('lede').textContent = MAPA.entradilla + (MAPA.enObras ? ' Mapa en construcción: ya se puede jugar, pero cambiará.' : '');

    // selector de plumaje
    e.variants.innerHTML = Object.entries(PIGEON_VARIANTS).map(([k, v]) => {
      const c = (n) => '#' + n.toString(16).padStart(6, '0');
      return `<button class="swatch" data-v="${k}" aria-label="Plumaje ${VARIANT_NAMES[k]}" title="${VARIANT_NAMES[k]}"
        style="--a:${c(v.body)};--b:${c(v.neckA)};--c:${c(v.bars)}"><span></span><em>${VARIANT_NAMES[k]}</em></button>`;
    }).join('');
    const markVariant = () => e.variants.querySelectorAll('.swatch').forEach((b) => { const on = b.dataset.v === (s.variant || 'bluebar'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    markVariant();
    e.variants.addEventListener('click', (ev) => {
      const b = ev.target.closest('.swatch'); if (!b) return;
      s.variant = b.dataset.v; g.saveSettings(); markVariant();
      g.player?.setVariant?.(b.dataset.v);
    });

    e.sens.value = s.sensitivity; e.inv.checked = s.invertY; e.vol.value = s.volume; e.shadows.checked = s.shadows; e.inf.checked = !!s.infinitePoop;
    // el control corrige lo que venga mal guardado (texto, fuera de rango…)
    s.sensitivity = +e.sens.value; s.volume = +e.vol.value;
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
    e.fx.onchange = () => { g.postfx?.setEnabled(e.fx.checked); if (Q.realista) this._avisarRecarga('El suavizado de bordes'); };
    e.low.onchange = () => { s.lowRes = e.low.checked; g.saveSettings(); g.renderer.setPixelRatio(g.pixelRatio()); g.resize(); g.postfx?.resize(); if (!Q.realista) this._avisarRecarga('El detalle de las texturas'); };
    e.showFps.onchange = () => { s.showFps = e.showFps.checked; g.saveSettings(); e.fps.hidden = !s.showFps; };
    e.reset.onclick = () => this._reiniciar();

    e.play.addEventListener('click', () => this.resume());
    g.canvas.addEventListener('click', () => {
      if (g.started && !g.paused && !g.input.locked) g.input.requestLock();
    });
    g.input.onLockChange = (locked) => {
      if (locked) e.freelook.hidden = true;
      else this._suelto = performance.now();
      if (!locked && g.started && !g.paused && !g.input.freeLook) this.showMenu(true);
    };
    g.input.onFallback = (first) => {
      e.freelook.hidden = false;
      if (first) this.toast('Ratón libre: lleva el cursor al borde para girar (clic para capturarlo)', true);
    };
    // Con el ratón libre nada avisa de que has cambiado de ventana: se pausa aquí
    const alSalir = () => { if (g.started && !g.paused && !g.input.locked) this.showMenu(); };
    addEventListener('blur', alSalir);
    document.addEventListener('visibilitychange', () => { if (document.hidden) alSalir(); });
  }

  _setupTeclas() {
    const g = this.game, s = g.settings, e = this.el;
    addEventListener('keydown', (ev) => {
      if (!g.started || ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.code === 'Escape' && g.input.freeLook) { g.paused ? this.resume() : this.showMenu(true); }
      if (ev.code === 'KeyH' && !g.paused) e.help.classList.toggle('show');
      if (ev.code === 'KeyP' && !g.paused) { this._foto(!this._photo); if (this._photo) this.toast('Modo foto: pulsa P para volver'); }
      if (ev.code === 'KeyM' && !g.paused) { if (s.volume > 0) this._volumen = s.volume; const v = s.volume > 0 ? 0 : this._volumen || 0.7; s.volume = v; e.vol.value = v; g.audio?.setVolume(v); g.saveSettings(); this.toast(v ? 'Sonido activado' : 'Silencio'); }
    });
  }

  // Mapa y gráficos se eligen al arrancar. Si no se puede guardar, van en la dirección.
  _cambiar(parametro, id, actual, guardarYRecargar) {
    if (id === actual) return;
    if (this.guarda) { guardarYRecargar(this.game, id); return; }
    const u = new URL(location.href);
    u.searchParams.set(parametro, id); u.hash = '';
    location.href = u.href;
  }

  _avisarRecarga(que) {
    this.el.aviso.textContent = `Aplicado. ${que} cambiará cuando recargues la página.`;
    this.el.aviso.hidden = false;
  }

  _reiniciar() {
    const g = this.game, b = this.el.reset;
    clearTimeout(this._tReinicio);
    const normal = () => { delete b.dataset.seguro; b.textContent = 'Reiniciar progreso'; };
    if (!b.dataset.seguro) {
      b.dataset.seguro = '1'; b.textContent = '¿Seguro? Pulsa otra vez: se borran puntos, misiones y nido de este mapa';
      this._tReinicio = setTimeout(normal, CONFIRMAR);
      return;
    }
    normal();
    g.score = 0; this._combo = 0;   // antes que las misiones: al reiniciarse guardan también los puntos
    g.missions.reset(); g.nest?.reset();
    this.el.score.textContent = 0;
    this.renderMissions(); this.renderDone();
  }

  _foto(on) {
    this._photo = on;
    this.el.hud.classList.toggle('photo', on);
  }

  _capturarRaton() {
    const g = this.game, falta = PAUSA_CAPTURA - (performance.now() - (this._suelto ?? -PAUSA_CAPTURA));
    if (falta <= 0) { g.input.requestLock(); return; }
    g.input.freeLook = true;   // mientras tanto se puede mirar igual
    clearTimeout(this._tCaptura);
    this._tCaptura = setTimeout(() => { if (!g.paused && !g.input.locked) g.input.requestLock(); }, falta);
  }

  resume() {
    const g = this.game;
    g.audio?.unlock();
    this._capturarRaton();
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
    clearTimeout(this._tCaptura);
    g.setPaused(true);
    g.input.active = false;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (_) {} }
    this._foto(false);
    this.renderDone();
    this.el.overlay.classList.add('show');
    this.el.play.focus({ preventScroll: true });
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
    if (st) st.textContent = this.game.started || this.game.score || m.completed.length ? `Llevas ${this.game.score} puntos y ${m.completed.length} de ${m.defs.length} misiones.` : '';
    const d = m.completed;
    this.el.done.innerHTML = d.length
      ? d.map((x) => `<li>${esc(x.title)}</li>`).join('')
      : '<li class="empty">Aún ninguna. Las primeras salen solas.</li>';
  }

  toast(text, big = false) {
    // el mismo aviso repetido no se amontona: sustituye al anterior
    for (const v of [...this.el.toasts.children]) if (v.textContent === text) v.remove();
    const t = document.createElement('div');
    t.className = 'toast' + (big ? ' big' : '');
    t.textContent = text;
    this.el.toasts.appendChild(t);
    while (this.el.toasts.children.length > 4) this.el.toasts.firstChild.remove();
    setTimeout(() => t.classList.add('out'), big ? 2600 : 1600);
    setTimeout(() => t.remove(), big ? 3200 : 2200);
  }

  update(dt) {
    if (this.game.started) this.indicador.update(this._photo);
    this._t -= dt;
    if (this._t > 0) return;
    this._t = 0.08;
    this.indicador.medirTarjetas();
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

function puedeGuardar() {
  try { localStorage.setItem('palomas.prueba', '1'); localStorage.removeItem('palomas.prueba'); return true; } catch (_) { return false; }
}

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
