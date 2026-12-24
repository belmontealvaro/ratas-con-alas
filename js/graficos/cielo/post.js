// Acabado de imagen propio (sustituye a EffectComposer): escena HDR con MSAA →
// oclusión ambiental → resplandor físico → revelado AgX, en pocas pasadas.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { IMAGEN } from './ajustes.js';
import { VERT, AO, FILTRO_AO, BAJA, SUBE, REVELADO } from './glslPost.js';
import { damp, lerp } from '../../core/utils.js';

const NIVELES = 5;

export class Posprocesado {
  constructor(game, Q, cielo) {
    this.game = game; this.cielo = cielo; this.Q = Q;
    this.enabled = game.settings.postfx !== false;
    this.escala = 1; this.lento = this.sobrado = this.descanso = 0;
    this.desdeSubida = Infinity; this.espera = IMAGEN.resolucion.subir;
    const r = game.renderer;
    r.toneMapping = THREE.AgXToneMapping;       // si se apagan los efectos, revela el propio three
    this.muestras = Math.min(4, r.capabilities.maxSamples);
    const mat = (frag, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
    const v2 = () => ({ value: new THREE.Vector2() }), n = (value) => ({ value });
    this.prof = { tProf: n(null), uCerca: v2(), uTan: v2() };
    this.mAO = mat(AO(IMAGEN.ao.muestras), { ...this.prof, uPx: v2(), uRadio: n(IMAGEN.ao.radio), uFuerza: n(IMAGEN.ao.fuerza) });
    this.mFiltro = mat(FILTRO_AO, { t: n(null), uPx: v2() });
    this.mBaja = mat(BAJA, { t: n(null), uPx: v2(), uTope: n(30) });
    this.mSube = mat(SUBE, { t: n(null), tBase: n(null), uPx: v2(), uMezcla: n(0.6) });
    this.mFin = mat(REVELADO, { ...this.prof, t: n(null), tBrillo: n(null), tAO: n(null), uPxAO: v2(), uExpo: n(1), toneMappingExposure: n(1),
      uBrillo: n(IMAGEN.brillo.dia), uVineta: n(IMAGEN.vineta), uContraste: n(IMAGEN.contraste), uSat: n(IMAGEN.saturacion), uGrano: n(1 / 90), uTinte: n(new THREE.Color(1, 1, 1)) },
    Q.ao ? { CON_AO: 1 } : {});
    this.quad = new FullScreenQuad();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const pr = this.game.renderer.getPixelRatio() * this.escala;
    const W = Math.max(2, Math.floor(innerWidth * pr)), H = Math.max(2, Math.floor(innerHeight * pr));
    if (this.escena && this.escena.width === W && this.escena.height === H) return;
    this._soltar();
    const rt = (w, h, extra = {}) => new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: THREE.HalfFloatType, depthBuffer: false, ...extra });
    // R11F_G11F_B10F: HDR sin canal alfa, la mitad de memoria que RGBA16F
    const hdr = (t) => { t.texture.internalFormat = 'R11F_G11F_B10F'; t.texture.format = THREE.RGBFormat; return t; };
    this.escena = hdr(rt(W, H, { depthBuffer: true, samples: this.muestras }));
    if (this.Q.ao) {
      this.escena.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
      const w = W >> 1, h = H >> 1, op = { format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
      this.ao = [rt(w, h, op), rt(w, h, op)];
      this.prof.tProf.value = this.escena.depthTexture;
      for (const m of [this.mAO, this.mFiltro]) m.uniforms.uPx.value.set(1 / w, 1 / h);
      this.mFin.uniforms.uPxAO.value.set(1 / w, 1 / h);
    }
    this.baja = []; this.sube = [];
    for (let i = 1; i <= NIVELES; i++) this.baja.push(hdr(rt(W >> i, H >> i)));
    for (let i = 1; i < NIVELES; i++) this.sube.push(hdr(rt(W >> i, H >> i)));
  }

  _soltar() {
    this.escena?.depthTexture?.dispose();
    for (const t of [this.escena, ...(this.ao || []), ...(this.baja || []), ...(this.sube || [])]) t?.dispose();
  }

  setEnabled(on) { this.enabled = on; this.game.settings.postfx = on; this.game.saveSettings(); }

  update(dt) {
    const u = this.mFin.uniforms, noche = this.cielo.noche, lluvia = this.game.weather?.rain || 0;
    u.uBrillo.value = damp(u.uBrillo.value, lerp(IMAGEN.brillo.dia, IMAGEN.brillo.noche, noche) + lluvia * 0.03, 3, dt);
    u.uSat.value = damp(u.uSat.value, IMAGEN.saturacion - lluvia * 0.14 - noche * 0.06, 3, dt);
    this._resolucion(dt);
  }

  // Si el equipo no llega, baja la resolución interna a pasos (y la recupera si sobra).
  // Con pantalla de 60 Hz nunca se ven más de 60 fps: basta con llegar ahí para probar a
  // subir; si al subir vuelve a ir lento, la siguiente prueba tarda el doble.
  _resolucion(dt) {
    const g = this.game, R = IMAGEN.resolucion, meta = R.fps[this.Q.id] ?? 45;
    if (!g.started || g.paused || document.hidden || !g.fps) return;
    this.desdeSubida += dt;
    if ((this.descanso -= dt) > 0) return;
    this.lento = g.fps < meta ? this.lento + dt : 0;
    this.sobrado = g.fps > Math.min(meta * 1.45, R.techoFps) ? this.sobrado + dt : 0;
    if (this.lento > R.bajar) {
      if (this.previo && g.fps < this.previo.fps * R.mejora) {      // bajar no ayuda (procesador o pantalla lenta): se deshace
        this._escala(this.previo.escala); this.previo = null; this.descanso = R.descanso;
        return;
      }
      if (this.desdeSubida < R.subir) this.espera = Math.min(R.subirMax, this.espera * 2);
      this.previo = this.escala > R.min ? { fps: g.fps, escala: this.escala } : null;
      this._escala(Math.max(R.min, this.escala - 0.1));
    } else if (this.sobrado > this.espera && this.escala < 1) { this.previo = null; this.desdeSubida = 0; this._escala(Math.min(1, this.escala + 0.1)); }
    else if (g.fps >= meta) this.previo = null;
  }

  _escala(v) { this.lento = this.sobrado = 0; if (v !== this.escala) { this.escala = v; this.resize(); } }

  _pasa(material, destino) {
    this.quad.material = material; this.game.renderer.setRenderTarget(destino); this.quad.render(this.game.renderer);
  }

  render() {
    const { renderer: r, scene, camera: c } = this.game;
    if (!this.enabled) { r.render(scene, c); return; }
    const autoSombra = r.shadowMap.autoUpdate;
    r.setRenderTarget(this.escena); r.render(scene, c);
    r.shadowMap.autoUpdate = false;               // las pasadas de imagen no repiten sombras
    if (this.Q.ao) {
      this.prof.uCerca.value.set(c.near, c.far);
      const t = Math.tan(c.fov * Math.PI / 360); this.prof.uTan.value.set(t * c.aspect, t);
      this._pasa(this.mAO, this.ao[0]);
      this.mFiltro.uniforms.t.value = this.ao[0].texture; this._pasa(this.mFiltro, this.ao[1]);
      this.mFin.uniforms.tAO.value = this.ao[1].texture;
    }
    let de = this.escena;
    const b = this.mBaja.uniforms, s = this.mSube.uniforms;
    b.uTope.value = 24 / this.cielo.exposicion;
    for (const d of this.baja) { b.t.value = de.texture; b.uPx.value.set(1 / de.width, 1 / de.height); this._pasa(this.mBaja, d); de = d; }
    for (let i = NIVELES - 2; i >= 0; i--) {
      s.t.value = de.texture; s.tBase.value = this.baja[i].texture; s.uPx.value.set(0.5 / de.width, 0.5 / de.height);
      this._pasa(this.mSube, this.sube[i]); de = this.sube[i];
    }
    const f = this.mFin.uniforms;
    f.t.value = this.escena.texture; f.tBrillo.value = de.texture; f.uExpo.value = this.cielo.exposicion;
    this._pasa(this.mFin, null);
    r.shadowMap.autoUpdate = autoSombra;
  }
}
