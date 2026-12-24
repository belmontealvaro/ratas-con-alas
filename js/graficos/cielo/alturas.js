// Mapa de alturas del escenario visto desde arriba, hecho una sola vez:
//  R altura media difuminada · G su desviación · B altura exacta
// Sirve para saber qué está bajo techo (luz, lluvia, charcos y exposición).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { EXTENSION } from './parches.js';

const LADO = 1024, TECHO = 80, FONDO = -5, CPU = 256;

const material = (frag, uniforms = {}, vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }') =>
  new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, toneMapped: false, fog: false, depthTest: true });

const DIFUMINA = `varying vec2 vUv; uniform sampler2D t; uniform vec2 eje;
void main(){ vec2 s = vec2(0.0); float w = 0.0;
 for (int i = -14; i <= 14; i++) { float k = exp(-float(i * i) / 72.0); s += texture2D(t, vUv + eje * float(i)).rg * k; w += k; }
 gl_FragColor = vec4(s / w, texture2D(t, vUv).b, 1.0); }`;

export class Alturas {
  constructor(game) { this.game = game; this.cpu = null; }

  hacer() {
    const r = this.game.renderer, escena = this.game.scene;
    const rt = (n, tipo, filtro) => new THREE.WebGLRenderTarget(n, n, { type: tipo, minFilter: filtro, magFilter: filtro, depthBuffer: false });
    const a = rt(LADO, THREE.FloatType, THREE.NearestFilter), b = rt(LADO, THREE.FloatType, THREE.NearestFilter);
    a.depthBuffer = true;
    this.rt ||= rt(LADO, THREE.HalfFloatType, THREE.LinearFilter);
    const M = EXTENSION / 2, cam = new THREE.OrthographicCamera(-M, M, M, -M, 0, TECHO - FONDO);
    cam.position.set(0, TECHO, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    // solo el escenario: ni personas, ni palomas, ni nada transparente
    const ocultos = [];
    for (const o of escena.children) if (o !== this.game.world.root && o.visible) { o.visible = false; ocultos.push(o); }
    this.game.world.root.traverse((o) => {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m && o.visible && (o.isPoints || o.isLine || o.isSprite || (m.transparent && !m.alphaTest))) { o.visible = false; ocultos.push(o); }
    });
    const previa = escena.overrideMaterial, fondo = r.getClearColor(new THREE.Color()), alfa = r.getClearAlpha(), rtPrevio = r.getRenderTarget(), auto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    escena.overrideMaterial = material(`void main(){ float h = ${TECHO.toFixed(1)} - gl_FragCoord.z * ${(TECHO - FONDO).toFixed(1)}; gl_FragColor = vec4(h, h * h, h, 1.0); }`, {},
      '#include <common>\n#include <skinning_pars_vertex>\nvoid main(){\n#include <begin_vertex>\n#include <project_vertex>\n}');
    r.setClearColor(0x000000, 1); r.setRenderTarget(a); r.clear(); r.render(escena, cam);
    escena.overrideMaterial.dispose(); escena.overrideMaterial = previa;
    for (const o of ocultos) o.visible = true;
    r.setClearColor(fondo, alfa); r.shadowMap.autoUpdate = auto;

    const q = new FullScreenQuad();
    const pasa = (frag, u, destino) => { q.material = material(frag, u); r.setRenderTarget(destino); q.render(r); q.material.dispose(); };
    pasa(DIFUMINA, { t: { value: a.texture }, eje: { value: new THREE.Vector2(1.1 / LADO, 0) } }, b);
    pasa(DIFUMINA, { t: { value: b.texture }, eje: { value: new THREE.Vector2(0, 1.1 / LADO) } }, a);
    pasa('varying vec2 vUv; uniform sampler2D t; void main(){ vec4 c = texture2D(t, vUv); gl_FragColor = vec4(c.r, sqrt(max(0.0, c.g - c.r * c.r)), c.b, 1.0); }', { t: { value: a.texture } }, this.rt);
    const chico = rt(CPU, THREE.FloatType, THREE.NearestFilter);
    pasa('varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, vUv); }', { t: { value: this.rt.texture } }, chico);
    this.cpu = new Float32Array(CPU * CPU * 4);
    r.readRenderTargetPixels(chico, 0, 0, CPU, CPU, this.cpu);
    r.setRenderTarget(rtPrevio);
    for (const x of [a, b, chico, q]) x.dispose();
  }

  /** Cielo visible (0 bajo techo … 1 al raso) desde un punto, en CPU. */
  visible(p) {
    if (!this.cpu) return 1;
    const x = Math.round((p.x / EXTENSION + 0.5) * CPU), y = Math.round((-p.z / EXTENSION + 0.5) * CPU);
    if (x < 0 || y < 0 || x >= CPU || y >= CPU) return 1;
    const o = (y * CPU + x) * 4, d = this.cpu[o] - p.y - 0.3, v = this.cpu[o + 1] ** 2 + 0.02;
    return d <= 0 ? 1 : v / (v + d * d);
  }
}
