// =============================================================
//  Audio — todo sintetizado con WebAudio (sin archivos).
//  Sonidos posicionales sencillos: volumen y panorama según la cámara.
//  El contexto arranca con el primer clic (política del navegador).
// =============================================================
import { CONFIG } from '../config.js';
import { clamp, rand } from '../core/utils.js';

const VOLUMEN = 0.7;   // si el ajuste guardado no vale
const volumenValido = (v) => (Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, 0, 1) : VOLUMEN);

export class AudioSystem {
  constructor(game) {
    this.game = game;
    this.ctx = null;
    this.master = null;
    this.volumen = volumenValido(game.settings.volume);
    // En pausa o con la pestaña oculta se para todo (si no, el viento y la lluvia seguían sonando)
    game.events.on('pause', () => this._sincronizar());
    document.addEventListener('visibilitychange', () => this._sincronizar());
    // Ningún sonido puede romper el juego: todos los métodos van protegidos
    const skip = new Set(['constructor', 'update', 'unlock', 'setVolume']);
    for (const k of Object.getOwnPropertyNames(AudioSystem.prototype)) {
      if (skip.has(k) || k.startsWith('_') || typeof this[k] !== 'function') continue;
      const fn = this[k].bind(this);
      this[k] = (...a) => { if (!this._suena) return; try { return fn(...a); } catch (e) { if (!this._warned) { console.warn('[Audio]', e); this._warned = true; } } };
    }
  }

  // ¿Merece la pena crear sonidos? Con el contexto parado se amontonarían y saldrían todos de golpe
  get _suena() { return this.ctx?.state === 'running' && this.volumen > 0; }

  _sincronizar() {
    if (!this.ctx) return;
    const p = this.game.paused || document.hidden ? this.ctx.suspend() : this.ctx.resume();
    p?.catch?.(() => {});
  }

  // Llamar desde un gesto del usuario
  unlock() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = CONFIG.audio.master * this.volumen;
      this.master.connect(this.ctx.destination);
      this._noise = this._makeNoise();
      this._ambient();
    } catch (e) { console.warn('Audio no disponible', e); this.ctx = null; }
  }

  setVolume(v) {
    this.volumen = volumenValido(v);
    if (this.master) this.master.gain.value = CONFIG.audio.master * this.volumen;
  }

  _makeNoise() {
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // Volumen y panorama según la posición
  _spatial(pos, base = 1) {
    if (!pos) return { gain: base, pan: 0 };
    const cam = this.game.camera;
    const dx = pos.x - cam.position.x, dy = pos.y - cam.position.y, dz = pos.z - cam.position.z;
    const d = Math.hypot(dx, dy, dz);
    const gain = base * clamp(1.6 / (1 + d * 0.25), 0, 1);
    // pan: proyección sobre el eje derecho de la cámara
    const e = cam.matrixWorld.elements;
    const rx = e[0], rz = e[2];
    const pan = clamp((dx * rx + dz * rz) / Math.max(d, 1), -1, 1) * 0.8;
    return { gain, pan };
  }

  _out(pos, base) {
    const { gain, pan } = this._spatial(pos, base);
    const g = this.ctx.createGain(); g.gain.value = gain;
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner(); p.pan.value = pan;
      g.connect(p); p.connect(this.master);
    } else g.connect(this.master);
    return g;
  }

  _env(g, t, a, peak, d) {
    peak = Math.max(peak, 0.0002);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  _tone({ type = 'sine', f0, f1 = f0, dur = 0.2, vol = 0.3, pos = null, attack = 0.01, filter = null, delay = 0 }) {
    if (!this._suena) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.ctx.createGain();
    this._env(g, t, attack, vol, dur);
    let node = o;
    if (filter) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f); node = f; }
    node.connect(g); g.connect(this._out(pos, 1));
    o.start(t); o.stop(t + attack + dur + 0.05);
  }

  _noiseHit({ dur = 0.15, vol = 0.3, freq = 1200, q = 1, type = 'bandpass', pos = null, delay = 0, sweep = null }) {
    if (!this._suena) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource(); s.buffer = this._noise;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    const g = this.ctx.createGain(); this._env(g, t, 0.005, vol, dur);
    s.connect(f); f.connect(g); g.connect(this._out(pos, 1));
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  // ---------------- Sonidos del juego ----------------
  coo(pitch = 1, vol = 0.6, pos = null) {
    // "rru-cu-cuuu": tres sílabas graves con vibrato
    const notes = [[0, 0.16, 520, 420], [0.2, 0.12, 470, 430], [0.36, 0.42, 500, 360]];
    for (const [d, dur, a, b] of notes) {
      const t = this.ctx.currentTime + d;
      const o = this.ctx.createOscillator(); o.type = 'triangle';
      o.frequency.setValueAtTime(a * pitch * 0.5, t);
      o.frequency.exponentialRampToValueAtTime(b * pitch * 0.5, t + dur);
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 28;
      const lg = this.ctx.createGain(); lg.gain.value = 18 * pitch;
      lfo.connect(lg); lg.connect(o.frequency);
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      const g = this.ctx.createGain(); this._env(g, t, 0.03, 0.35 * vol, dur);
      o.connect(f); f.connect(g); g.connect(this._out(pos, 1));
      o.start(t); lfo.start(t); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
    }
  }

  flap(strong = true, vol = 1, pos = null) {
    const n = strong ? 4 : 2;
    for (let i = 0; i < n; i++) this._noiseHit({ dur: 0.07, vol: 0.18 * vol, freq: rand(500, 900), q: 0.7, delay: i * 0.075, pos });
  }
  peck() { this._noiseHit({ dur: 0.03, vol: 0.25, freq: 2500, q: 3 }); this._noiseHit({ dur: 0.03, vol: 0.2, freq: 2200, q: 3, delay: 0.07 }); }
  plop(pos = null) { this._tone({ type: 'sine', f0: 600, f1: 220, dur: 0.12, vol: 0.12, pos }); }
  splat(pos) { this._noiseHit({ dur: 0.18, vol: 0.5, freq: 900, sweep: 200, q: 0.8, type: 'lowpass', pos }); this._tone({ f0: 180, f1: 70, dur: 0.12, vol: 0.25, pos }); }
  splash() { this._noiseHit({ dur: 0.35, vol: 0.35, freq: 2500, sweep: 800, q: 0.6 }); }
  sip() { for (let i = 0; i < 3; i++) this._tone({ f0: 900, f1: 1400, dur: 0.05, vol: 0.08, delay: i * 0.12 }); }
  bonk() { this._tone({ type: 'square', f0: 200, f1: 60, dur: 0.18, vol: 0.2, filter: 800 }); }
  rustle() { for (let i = 0; i < 5; i++) this._noiseHit({ dur: 0.08, vol: 0.15, freq: rand(2500, 4500), q: 1, delay: i * 0.06 }); }
  success() { [523, 659, 784, 1046].forEach((f, i) => this._tone({ type: 'triangle', f0: f, dur: 0.25, vol: 0.12, delay: i * 0.09 })); }
  hiss(pos) { this._noiseHit({ dur: 0.5, vol: 0.3, freq: 5000, q: 0.8, type: 'highpass', pos }); this._tone({ type: 'sawtooth', f0: 700, f1: 500, dur: 0.25, vol: 0.05, filter: 2000, pos }); }
  shutter(pos) { this._noiseHit({ dur: 0.03, vol: 0.3, freq: 3000, q: 2, pos }); this._noiseHit({ dur: 0.05, vol: 0.25, freq: 1800, q: 2, delay: 0.08, pos }); }
  pop(pos) { this._noiseHit({ dur: 0.08, vol: 0.6, freq: 1500, q: 0.5, pos }); this._tone({ f0: 300, f1: 80, dur: 0.08, vol: 0.3, pos }); }
  // Melodía de acordeón (modo frigio, muy de plaza)
  tune(pos, vol = 0.5) {
    const A = 220;
    const scale = [0, 1, 4, 5, 7, 8, 10, 12];
    const mel = [7, 6, 5, 4, 4, 5, 4, 3, 2, 1, 2, 3, 4, 4, 0, 1, 2, 3, 4, 2, 1, 0];
    const dur = [0.25, 0.25, 0.25, 0.5, 0.25, 0.25, 0.25, 0.25, 0.5, 0.25, 0.25, 0.25, 0.75, 0.25, 0.25, 0.25, 0.25, 0.25, 0.5, 0.25, 0.25, 1];
    let t = 0;
    mel.forEach((n, i) => {
      const f = A * Math.pow(2, scale[n] / 12);
      const d = dur[i] * 0.9;
      // dos "lengüetas" algo desafinadas = acordeón
      this._tone({ type: 'sawtooth', f0: f, dur: d, vol: 0.06 * vol, filter: 1800, pos, delay: t, attack: 0.03 });
      this._tone({ type: 'sawtooth', f0: f * 1.006, dur: d, vol: 0.05 * vol, filter: 1800, pos, delay: t, attack: 0.03 });
      if (i % 4 === 0) this._tone({ type: 'triangle', f0: A / 2 * Math.pow(2, scale[[0, 4, 3, 0][Math.floor(i / 4) % 4]] / 12), dur: 0.9, vol: 0.06 * vol, pos, delay: t, attack: 0.02 });
      t += dur[i];
    });
  }
  step(wet) { this._noiseHit({ dur: 0.025, vol: wet ? 0.12 : 0.06, freq: wet ? 1500 : 3500, q: 2 }); }
  honk(pos) { this._tone({ type: 'sawtooth', f0: 392, dur: 0.35, vol: 0.18, filter: 1500, pos }); this._tone({ type: 'sawtooth', f0: 494, dur: 0.35, vol: 0.14, filter: 1500, pos }); }
  yell(kid = false, pos = null) {
    const b = kid ? 520 : 240;
    this._tone({ type: 'sawtooth', f0: b * 1.3, f1: b, dur: 0.3, vol: 0.12, filter: 1400, pos });
    this._tone({ type: 'sawtooth', f0: b * 1.5, f1: b * 0.9, dur: 0.35, vol: 0.1, filter: 1400, delay: 0.32, pos });
  }
  timbre(pos) { this._tone({ f0: 784, dur: 0.5, vol: 0.3, pos }); this._tone({ f0: 622, dur: 0.8, vol: 0.3, pos, delay: 0.4 }); }
  bell() {
    const pos = this.game.world.anchors.belfry;
    for (const [f, v, d] of [[220, 0.5, 4], [440, 0.25, 3], [550, 0.15, 2.5], [660, 0.12, 2], [880, 0.08, 1.5]]) {
      this._tone({ type: 'sine', f0: f, f1: f * 0.995, dur: d, vol: v, attack: 0.005, pos: { x: pos.x, y: pos.y, z: pos.z } });
    }
  }

  _ambient() {
    // Sin lechos de ruido constantes (sonaban a tele sin señal).
    // Solo viento al volar rápido y lluvia cuando llueve, ambos muy filtrados y suaves.
    const mk = (freq) => {
      const s = this.ctx.createBufferSource(); s.buffer = this._noise; s.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = 0.3;
      const g = this.ctx.createGain(); g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(this.master); s.start();
      return g;
    };
    this.windGain = mk(400);
    this.rainGain = mk(1200);
    this._birdT = 2;
    this._dropT = 0;
  }

  // Gotitas de agua de la fuente: "plinks" sueltos, más audibles cuanto más cerca
  _fountainDrop(gain) {
    const f = rand(900, 2200);
    this._tone({ type: 'sine', f0: f, f1: f * rand(1.3, 1.8), dur: rand(0.04, 0.09), vol: 0.05 * gain, attack: 0.003 });
  }

  update(dt) {
    if (!this.ctx || !this.windGain) return;
    const cam = this.game.camera.position;
    const p = this.game.player;
    const sp = p && p.flying ? Math.hypot(p.vel.x, p.vel.y, p.vel.z) : 0;
    this.windGain.gain.value = clamp((sp - 6) * 0.008, 0, 0.06);
    this.rainGain.gain.value = (this.game.weather?.rain || 0) * 0.06;
    // fuente: gotas sueltas en vez de siseo
    const d = Math.hypot(cam.x, cam.z, cam.y * 0.5);
    const near = clamp(1 - d / 22, 0, 1);
    this._dropT -= dt;
    if (near > 0 && this._dropT <= 0) { this._dropT = rand(0.06, 0.22); this._fountainDrop(near); }
    const night = this.game.day?.isNight;
    // gorriones lejanos de día
    this._birdT -= dt;
    if (this._birdT <= 0 && !night) {
      this._birdT = rand(3, 9);
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) this._tone({ f0: rand(3000, 4200), f1: rand(2500, 3800), dur: 0.06, vol: 0.03, delay: i * 0.1 });
    }
  }

}
