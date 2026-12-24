// =============================================================
//  PostFX — posprocesado: resplandor (bloom) en luces y sol,
//  viñeta suave y un toque de color cálido. Se desactiva desde
//  el menú ("Efectos de luz") si el equipo va justo.
//  Game.render() pregunta a este sistema cómo dibujar el fotograma.
// =============================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { damp } from '../core/utils.js';
import { G } from '../graficos/registro.js';

// Viñeta + gradación de color (trabaja en espacio lineal, antes del tone mapping)
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    vignette: { value: 0.32 },
    warmth: { value: 0.04 },
    saturation: { value: 1.08 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float vignette; uniform float warmth; uniform float saturation;
    varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, saturation);
      c.rgb *= vec3(1.0 + warmth, 1.0, 1.0 - warmth);
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - vignette * smoothstep(0.25, 0.85, dot(d, d) * 2.2);
      gl_FragColor = c;
    }`,
};

export class PostFX {
  constructor(game) {
    if (G.cielo) return G.cielo.crearPost(game);   // misma interfaz, acabado realista
    this.game = game;
    this.enabled = game.settings.postfx !== false;
    const r = game.renderer;
    const size = r.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(game.scene, game.camera));
    // bloom a media resolución: barato y suave
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.12, 0.5, 2.2);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const r = this.game.renderer;
    this.composer.setPixelRatio(r.getPixelRatio());
    this.composer.setSize(innerWidth, innerHeight);
  }

  setEnabled(on) {
    this.enabled = on;
    this.game.settings.postfx = on;
    this.game.saveSettings();
  }

  update(dt) {
    // De noche las farolas y ventanas brillan más; con lluvia el color se apaga
    const night = this.game.day?.isNight ? 1 : 0;
    const rain = this.game.weather?.rain || 0;
    this.bloom.strength = damp(this.bloom.strength, 0.12 + night * 0.38, 2, dt);
    this.bloom.threshold = damp(this.bloom.threshold, night ? 0.8 : 2.2, 2, dt);
    const u = this.grade.uniforms;
    u.saturation.value = damp(u.saturation.value, 1.1 - rain * 0.3 - night * 0.05, 2, dt);
    u.warmth.value = damp(u.warmth.value, night ? -0.03 : 0.04 - rain * 0.05, 2, dt);
  }

  render() {
    if (this.enabled) this.composer.render();
    else this.game.renderer.render(this.game.scene, this.game.camera);
  }
}
