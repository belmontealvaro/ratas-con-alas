// Lluvia en la tarjeta gráfica: estelas finas que caen con el viento y coronas
// de salpicadura en el suelo. El mapa de alturas evita que llueva bajo techo.
import * as THREE from 'three';
import { LLUVIA } from './ajustes.js';
import { EXTENSION } from './parches.js';

const COMUN = /* glsl */`
  uniform float uT, uLluvia; uniform vec3 uCam, uColor; uniform sampler2D tAlturas; attribute vec4 semilla;
  float altura(vec2 xz) { return texture2D(tAlturas, vec2(xz.x, -xz.y) / ${EXTENSION.toFixed(1)} + 0.5).b; }
`;
const GOTAS_V = /* glsl */`
  ${COMUN} centroid varying vec2 vQ; varying float vA;
  void main() {
    const float C = ${LLUVIA.caja.toFixed(1)}, H = ${LLUVIA.alto.toFixed(1)};
    float vel = 8.0 + semilla.w * 2.5;
    vec3 viento = vec3(0.9, -vel, 0.35);
    vec3 p = vec3(semilla.x * C, semilla.y * H - uT * vel, semilla.z * C) + vec3(0.9, 0.0, 0.35) * uT;
    vec3 org = uCam - vec3(C, H, C) * 0.5;
    p = org + mod(p - org, vec3(C, H, C));
    vec3 dir = normalize(viento), ojo = p - uCam;
    float d = length(ojo);
    float ancho = max(0.0016, d * 0.00075), largo = vel * 0.022;
    vec3 lado = normalize(cross(dir, ojo));
    vec3 q = p + dir * (position.y * largo) + lado * position.x * ancho;
    vQ = position.xy;
    vA = step(semilla.w, uLluvia) * step(altura(p.xz), p.y) * smoothstep(0.35, 1.2, d) * smoothstep(C * 0.5, C * 0.3, d) * clamp(0.0016 / (d * 0.00075) + 0.35, 0.0, 1.0);
    gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(q, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const GOTAS_F = /* glsl */`
  uniform vec3 uColor; centroid varying vec2 vQ; varying float vA;
  void main() { gl_FragColor = vec4(uColor, vA * 0.34 * (1.0 - vQ.x * vQ.x) * smoothstep(1.0, 0.2, abs(vQ.y)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const ONDAS_V = /* glsl */`
  ${COMUN} varying vec2 vQ; varying float vF;
  void main() {
    float ciclo = uT * 2.6 + semilla.w * 9.0, n = floor(ciclo); vF = fract(ciclo);
    const float C = 13.0;
    vec2 s = fract(semilla.xz + n * vec2(0.618, 0.382)) * C;
    vec2 org = uCam.xz - C * 0.5, xz = org + mod(s - org, C);
    vec3 p = vec3(xz.x, altura(xz) + 0.012, xz.y);
    vQ = position.xy;
    float r = 0.012 + 0.035 * vF;
    vec3 ojo = normalize(vec3(p.x - uCam.x, 0.0, p.z - uCam.z)), lado = vec3(-ojo.z, 0.0, ojo.x);
    p += lado * position.x * r + vec3(0.0, 1.0, 0.0) * (position.y * 0.5 + 0.5) * 0.045 * sin(vF * 3.1416);
    gl_Position = semilla.y < uLluvia ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const ONDAS_F = /* glsl */`
  uniform vec3 uColor; varying vec2 vQ; varying float vF;
  void main() {
    float h = vQ.y * 0.5 + 0.5, borde = abs(abs(vQ.x) - mix(0.35, 0.9, h));
    float a = smoothstep(0.22, 0.0, borde) * (1.0 - h * 0.7) + smoothstep(0.25, 0.0, h) * smoothstep(1.0, 0.6, abs(vQ.x)) * 0.5;
    gl_FragColor = vec4(uColor * 1.2, a * (1.0 - vF) * 0.42);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Lluvia {
  constructor(game, Q, alturas) {
    this.u = { uT: { value: 0 }, uLluvia: { value: 0 }, uCam: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color(1, 1, 1) }, tAlturas: { value: alturas } };
    const capa = (n, vs, fs) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      const s = new Float32Array(n * 4).map(() => Math.random());
      g.setAttribute('semilla', new THREE.InstancedBufferAttribute(s, 4));
      g.instanceCount = n;
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 20; m.userData.dynamic = true;
      game.scene.add(m);
      return m;
    };
    this.capas = [capa(LLUVIA.gotas[Q.id] ?? 3500, GOTAS_V, GOTAS_F), capa(LLUVIA.ondas[Q.id] ?? 260, ONDAS_V, ONDAS_F)];
  }

  update(dt, lluvia, camara, color) {
    for (const c of this.capas) c.visible = lluvia > 0.02;
    this.u.uT.value += dt; this.u.uLluvia.value = lluvia;
    this.u.uCam.value.copy(camara); this.u.uColor.value.copy(color);
  }
}
