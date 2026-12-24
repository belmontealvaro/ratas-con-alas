// =============================================================
//  Game — el orquestador. Crea renderer/escena, construye el mundo
//  y ejecuta los sistemas en orden cada frame.
//
//  Para añadir un sistema nuevo:
//    1. crea una clase con constructor(game) y update(dt)
//    2. regístrala en SYSTEMS (el orden importa)
//  Cualquier sistema es accesible como game.<nombre>.
// =============================================================
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { EventBus } from './EventBus.js';
import { TEX } from './utils.js';
import { Input } from './Input.js';
import { World } from '../world/World.js';
import { MAPA } from '../world/layout.js';
import { DayCycle } from '../systems/DayCycle.js';
import { Weather } from '../systems/Weather.js';
import { Items } from '../systems/Items.js';
import { Nest } from '../systems/Nest.js';
import { FX } from '../systems/FX.js';
import { PoopSystem } from '../systems/PoopSystem.js';
import { Player } from '../entities/Player.js';
import { NpcPigeons } from '../entities/NpcPigeons.js';
import { Humans } from '../entities/humans/Humans.js';
import { Cars } from '../entities/Cars.js';
import { Cats } from '../entities/Cats.js';
import { CameraRig } from '../systems/CameraRig.js';
import { Missions } from '../systems/Missions.js';
import { AudioSystem } from '../systems/Audio.js';
import { HUD } from '../ui/HUD.js';
import { PostFX } from '../systems/PostFX.js';
import { Bubbles } from '../ui/Bubbles.js';
import { Minimap } from '../ui/Minimap.js';
import { G, Q } from '../graficos/registro.js';

// [nombre, clase] — se actualizan en este orden
const SYSTEMS = [
  ['day', DayCycle],
  ['weather', Weather],
  ['audio', AudioSystem],
  ['items', Items],
  ['nest', Nest],
  ['fx', FX],
  ['poop', PoopSystem],
  ['player', Player],
  ['npcs', NpcPigeons],
  ['humans', Humans],
  ['cars', Cars],
  ['cats', Cats],
  ['cameraRig', CameraRig],
  ['missions', Missions],
  ['bubbles', Bubbles],
  ['hud', HUD],
  ['minimap', Minimap],
  ['postfx', PostFX],
];

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.events = new EventBus();
    this.input = new Input(canvas);
    this.time = 0;
    this.paused = true;
    this.started = false;
    this.score = 0;
    this.targets = [];      // cosas que reciben caca: { kind, hit(p), onSplat(p) }
    this.platforms = [];    // superficies móviles: { tag, topAt(x,z,yMax), delta, onLand }
    this.systems = [];
    this.settings = loadSettings();
  }

  init() {
    const r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !(G.cielo && this.settings.postfx), powerPreference: 'high-performance' });
    r.setPixelRatio(this.pixelRatio());
    r.setSize(innerWidth, innerHeight, false);
    r.shadowMap.enabled = CONFIG.render.shadows && this.settings.shadows;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = r;

    this.scene = new THREE.Scene();
    const fog = MAPA.niebla || { near: CONFIG.render.fogNear, far: CONFIG.render.fogFar };
    this.scene.fog = new THREE.Fog(0xcfe3f0, fog.near, fog.far);
    this.camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, innerWidth / innerHeight, 0.05, 400);

    // Calidad de texturas según la GPU y los ajustes
    TEX.anisotropy = Math.min(16, r.capabilities.getMaxAnisotropy());
    TEX.maxSize = Math.min(4096, r.capabilities.maxTextureSize);
    TEX.scale = this.settings.lowRes ? 1 : CONFIG.render.textureScale;
    this.world = new World(this);
    this.world.build();

    // Antes que los sistemas: PostFX también escucha y necesita el tamaño ya puesto
    addEventListener('resize', () => this.resize());
    for (const [name, Cls] of SYSTEMS) {
      try {
        const sys = new Cls(this);
        this[name] = sys;
        this.systems.push({ name, sys });
      } catch (e) {
        console.error(`[Game] No se pudo crear el sistema '${name}':`, e);
      }
    }
    for (const { name, sys } of this.systems) {
      try { sys.init?.(); } catch (e) { console.error(`[Game] Error al iniciar '${name}':`, e); }
    }
    this.applyEnvMap();

    this.resize();
    this._vigilaDensidad();
    this.clock = new THREE.Clock();
  }

  // Reflejos del cielo solo en lo que brilla (agua, cristales, metal, coches):
  // así no se aclara todo lo demás.
  applyEnvMap() {
    if (!this.envMap) return;
    const seen = new Set();
    this.envMats = [];
    this.scene.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material)) {
        if (!m || seen.has(m) || !m.isMeshStandardMaterial) continue;
        seen.add(m);
        const shiny = m.roughnessMap || m.roughness < 0.5 || m.metalness > 0.3;
        if (!shiny) continue;
        m.envMap = this.envMap;
        m.userData.envBase = m.roughnessMap ? 0.9 : 0.7;
        m.needsUpdate = true;
        this.envMats.push(m);
      }
    });
  }

  pixelRatio() {
    return Math.min(devicePixelRatio, Q.pixel ?? CONFIG.render.maxPixelRatio) * (this.settings.lowRes ? 0.6 : 1);
  }

  addScore(n, reason) {
    this.score = Math.max(0, this.score + n);
    this.events.emit('score', { score: this.score, delta: n, reason });
  }

  resize() {
    if (!innerWidth || !innerHeight) return;   // ventana minimizada: no hay proporción válida
    // El zoom del navegador y el cambio de monitor cambian la densidad de píxeles
    const pr = this.pixelRatio();
    if (this.renderer.getPixelRatio() !== pr) this.renderer.setPixelRatio(pr);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  // Pasar la ventana a otro monitor puede cambiar solo la densidad, sin evento 'resize'
  _vigilaDensidad() {
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => {
      this.resize();
      this.postfx?.resize?.();
      this._vigilaDensidad();
    }, { once: true });
  }

  setPaused(p) {
    this.paused = p;
    this.input.clear();
    this.events.emit('pause', { paused: p });
  }

  start() {
    const loop = () => {
      requestAnimationFrame(loop);
      const raw = this.clock.getDelta();
      const dt = Math.min(raw, 0.05);
      this.fps = this.fps ? this.fps * 0.95 + (1 / Math.max(raw, 1e-4)) * 0.05 : 60;
      if (!this.paused) this.step(dt);
      else if (!this.started) { this.step(dt); this._menuCamera(); }
      else this.hud?.update?.(0);
      this._dibuja();
    };
    loop();
  }

  // Si el acabado de imagen falla, se dibuja sin él
  _dibuja() {
    if (this.postfx && !this._sinPost) {
      try { return this.postfx.render(); } catch (e) {
        console.error("[Game] Error al dibujar con 'postfx', se desactiva:", e);
        this._sinPost = true;
        this.renderer.setRenderTarget(null);
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  // Cámara del menú principal: vuelta lenta alrededor de la plaza
  _menuCamera() {
    const a = this.time * 0.05 + 0.8, C = MAPA.camaraMenu;
    this.camera.position.set(C.x + Math.sin(a) * C.radio, C.alto + Math.sin(this.time * 0.1) * 2, C.z + Math.cos(a) * C.radio);
    this.camera.lookAt(C.x, C.mira, C.z);
  }

  // Las figuras lejanas no proyectan sombra (ahorra mucho en GPUs modestas)
  _shadowLOD() {
    const cam = this.camera.position, R2 = 28 * 28;
    const actors = [...(this.npcs?.list || []), ...(this.humans?.list || [])];
    for (const a of actors) {
      const near = a.pos.distanceToSquared(cam) < R2;
      if (a._shadowNear === near) continue;
      a._shadowNear = near;
      a.model.traverse((o) => { if (o.isMesh) { if (o.userData.cast === undefined) o.userData.cast = o.castShadow; o.castShadow = near && o.userData.cast; } });
    }
  }

  step(dt) {
    this.time += dt;
    this.lastDt = dt;
    this._lodT = (this._lodT || 0) - dt;
    if (this._lodT <= 0) { this._lodT = 0.5; this._shadowLOD(); }
    try { this.world.update(dt, this.time); } catch (e) {
      if (!this.world._errored) console.error("[Game] Error en 'world':", e);
      this.world._errored = true;
    }
    for (const { name, sys } of this.systems) {
      if (!sys.update) continue;
      try { sys.update(dt); } catch (e) {
        // Un sistema roto no tumba el juego: se registra y se sigue
        if (!sys._errored) console.error(`[Game] Error en '${name}':`, e);
        sys._errored = true;
      }
    }
    this.input.endFrame();
  }

  saveSettings() {
    try { localStorage.setItem('palomas.settings', JSON.stringify(this.settings)); } catch (_) {}
  }
}

function loadSettings() {
  const def = { sensitivity: 1, invertY: false, volume: 0.7, shadows: true, lowRes: false, showFps: false, postfx: true };
  try { return { ...def, ...JSON.parse(localStorage.getItem('palomas.settings') || '{}') }; } catch (_) { return def; }
}
