// Ciclo día/noche: sol, cielo degradado, niebla, farolas y estrellas.
import { MAPA } from '../world/layout.js';
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { clamp, lerp, rand } from '../core/utils.js';
import { cloudTexture } from '../world/textures.js';
import { G } from '../graficos/registro.js';

// Paleta del cielo por hora: [hora, cénit, horizonte, luzSol, intensidadSol, ambiente]
const KEYS = [
  [0,  0x0b1530, 0x1b2a4a, 0x6070a0, 0.05, 0.18],
  [5,  0x14203f, 0x3a3c5c, 0x8080b0, 0.08, 0.22],
  [6.5, 0x3a5a8a, 0xf2a46a, 0xffb070, 0.9, 0.45],
  [8,  0x3a7cc4, 0xb5d2e6, 0xfff0d8, 2.4, 0.75],
  [13, 0x2c6fc6, 0xaecde8, 0xffffff, 3.0, 0.85],
  [18, 0x3a6cb2, 0xe2c29a, 0xffe0b0, 2.2, 0.7],
  [20, 0x34467a, 0xd99a7a, 0xffa070, 0.8, 0.45],
  [21.5, 0x101a38, 0x2a2a4a, 0x7080b0, 0.08, 0.22],
  [24, 0x0b1530, 0x1b2a4a, 0x6070a0, 0.05, 0.18],
];

export class DayCycle {
  constructor(game) {
    this.game = game;
    this.hours = CONFIG.day.startHour;
    this.speed = 24 / CONFIG.day.lengthSeconds; // horas por segundo
    if (G.cielo) { this.real = G.cielo.crear(game); return; }   // gráficos realistas: manda G.cielo
    const scene = game.scene;

    this.hemi = new THREE.HemisphereLight(0xcfe6ff, 0x8a7a60, 0.8);
    scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    const S = this.sun.shadow;
    S.mapSize.set(CONFIG.render.shadowMapSize, CONFIG.render.shadowMapSize);
    S.camera.left = -40; S.camera.right = 40; S.camera.top = 40; S.camera.bottom = -40;
    S.camera.near = 1; S.camera.far = 220;
    S.bias = -0.0004; S.normalBias = 0.03;
    scene.add(this.sun, this.sun.target);

    // Cúpula de cielo con degradado
    this.skyUniforms = {
      top: { value: new THREE.Color(0x3f86d6) },
      bottom: { value: new THREE.Color(0xcfe3f0) },
    };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(300, 24, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: this.skyUniforms,
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
        fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.05,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, pow(h,0.5)),1.0); \n#include <colorspace_fragment>\n} ',
      }),
    );
    sky.renderOrder = -10;
    this.sky = sky;
    scene.add(sky);

    // Estrellas
    const n = 600, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * Math.PI * 2, v = Math.random() * 0.45 + 0.08;
      pos[i * 3] = Math.cos(u) * Math.cos(v) * 280;
      pos[i * 3 + 1] = Math.sin(v) * 280;
      pos[i * 3 + 2] = Math.sin(u) * Math.cos(v) * 280;
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    scene.add(this.stars);

    // Sol visible
    this.sunDisc = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff4d0, fog: false }));
    scene.add(this.sunDisc);

    // Luces cálidas de farolas (unas pocas, por rendimiento)
    this.lampLights = [];
    const lp = game.world.anchors.lampPositions || [];
    for (let i = 0; i < lp.length; i += 2) {
      const l = new THREE.PointLight(0xffc070, 0, 12, 1.6);
      l.position.set(lp[i].x, lp[i].y - 0.1, lp[i].z);
      scene.add(l);
      this.lampLights.push(l);
    }
    // Mapa de entorno: reflejos suaves del cielo en agua, cristales, coches y bronce
    try {
      const envScene = new THREE.Scene();
      envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
        fragmentShader: 'varying vec3 vP; void main(){ float h = vP.y; vec3 sky = mix(vec3(0.85,0.9,0.95), vec3(0.35,0.55,0.85), clamp(h*1.5,0.0,1.0)); vec3 gnd = vec3(0.45,0.42,0.38); vec3 c = h > 0.0 ? sky : mix(vec3(0.7,0.7,0.68), gnd, clamp(-h*3.0,0.0,1.0)); gl_FragColor = vec4(c*1.2,1.0);} ',
      })));
      const pm = new THREE.PMREMGenerator(game.renderer);
      game.envMap = pm.fromScene(envScene, 0.02).texture;   // se aplica a materiales brillantes (ver Game.applyEnvMap)
      pm.dispose();
    } catch (e) { console.warn('Sin mapa de entorno', e); }

    // Nubes: planos suaves que derivan despacio a gran altura
    const ctex = cloudTexture();
    this.clouds = [];
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5),
        new THREE.MeshBasicMaterial({ map: ctex, transparent: true, depthWrite: false, fog: false, opacity: 0.8 }));
      const a = rand(0, Math.PI * 2), d = rand(60, 200);
      m.position.set(Math.cos(a) * d, rand(70, 110), Math.sin(a) * d);
      const s = rand(60, 120);
      m.scale.set(s, s, 1);
      m.renderOrder = -5;
      scene.add(m);
      this.clouds.push(m);
    }

    // Iluminación ornamental: fuente (azulada) y estatua (foco cálido)
    this.fountainLight = new THREE.PointLight(0x7fc4ff, 0, 9, 1.5);
    const fo = game.world.anchors.fountain || { x: 0, z: 0 };
    this.fountainLight.position.set(fo.x, 0.9, fo.z);
    // (en los mapas sin estatua, el foco ilumina lo que diga anchors.foco)
    const st = game.world.anchors.statue || game.world.anchors.foco;
    this.statueLight = new THREE.SpotLight(0xffe0b0, 0, 14, 0.45, 0.5, 1.2);
    this.statueLight.position.set(st.x + 3.5, 0.3, st.z + 3.5);
    this.statueLight.target.position.set(st.x, 4.5, st.z);
    scene.add(this.fountainLight, this.statueLight, this.statueLight.target);
    this._c = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
  }

  get isNight() { return this.hours < 6.5 || this.hours > 20.5; }

  setHour(h) { this.hours = ((h % 24) + 24) % 24; }

  update(dt) {
    if (this.game.started) this.setHour(this.hours + dt * this.speed);   // en el menú el reloj espera: si no, se podía empezar ya de noche
    const h = this.hours;
    if (this.real) { this.real.update(dt, h); return; }
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
    const [cTop, cBot, cSun] = this._c;
    cTop.setHex(a[1]).lerp(new THREE.Color(b[1]), t);
    cBot.setHex(a[2]).lerp(new THREE.Color(b[2]), t);
    cSun.setHex(a[3]).lerp(new THREE.Color(b[3]), t);
    // Nubes y lluvia: cielo gris, menos sol, niebla más cerca
    const cloud = this.game.weather?.cloud || 0, rain = this.game.weather?.rain || 0;
    if (cloud > 0.01) {
      const grey = new THREE.Color(0x8a939c).multiplyScalar(0.25 + 0.75 * Math.max(0.1, lerp(a[4], b[4], t) / 3));
      cTop.lerp(grey, cloud * 0.75);
      cBot.lerp(grey, cloud * 0.6);
    }
    this.skyUniforms.top.value.copy(cTop);
    this.skyUniforms.bottom.value.copy(cBot);
    this.game.scene.fog.color.copy(cBot);
    this.game.scene.fog.far = lerp(MAPA.niebla?.far ?? CONFIG.render.fogFar, 75, rain);
    this.game.scene.fog.near = lerp(MAPA.niebla?.near ?? CONFIG.render.fogNear, 15, rain);

    this.sun.color.copy(cSun);
    this.sun.intensity = lerp(a[4], b[4], t) * (1 - cloud * 0.72);
    this.hemi.intensity = lerp(a[5], b[5], t) * (1 - cloud * 0.15);
    this.hemi.color.copy(cTop).lerp(new THREE.Color(0xffffff), 0.5);

    // Dirección del sol: arco este -> oeste (de noche, "luna" suave)
    const dayT = (h - 6) / 15;           // 0 al amanecer, 1 al anochecer
    const ang = clamp(dayT, -0.1, 1.1) * Math.PI;
    const elev = Math.max(0.12, Math.sin(ang));
    const dir = new THREE.Vector3(Math.cos(ang) * 0.9, elev, 0.35).normalize();
    const p = this.game.player?.pos || new THREE.Vector3();
    const center = new THREE.Vector3(Math.round(p.x), 0, Math.round(p.z));
    this.sun.target.position.copy(center);
    this.sun.position.copy(center).addScaledVector(dir, 90);
    this.sunDisc.position.copy(this.game.camera.position).addScaledVector(dir, 250);
    this.sunDisc.visible = dayT > -0.05 && dayT < 1.05 && (this.game.weather?.cloud || 0) < 0.5;
    this.sky.position.copy(this.game.camera.position);
    // nubes: siempre de cara a la cámara, derivan con el viento y toman el color de la hora
    const cam = this.game.camera.position;
    const cloudCol = new THREE.Color(0xffffff).lerp(cBot, 0.35).multiplyScalar(0.35 + 0.65 * Math.min(1, lerp(a[4], b[4], t) / 2.4));
    if (cloud > 0.01) cloudCol.lerp(new THREE.Color(0x8a9098).multiplyScalar(Math.min(1, 0.3 + lerp(a[4], b[4], t) / 3)), cloud * 0.6);
    for (const c of this.clouds) {
      c.position.x += dt * 1.5;
      if (c.position.x > 220) c.position.x = -220;
      c.lookAt(cam);
      c.material.color.copy(cloudCol);
      c.material.opacity = 0.55 + cloud * 0.4;
    }
    this.envLevel = 0.03 + 0.6 * Math.min(1, lerp(a[4], b[4], t) / 2.4) * (1 - cloud * 0.4);
    for (const m of this.game.envMats || []) m.envMapIntensity = this.envLevel * (m.userData.envBase ?? 1);
    this.stars.position.copy(this.game.camera.position);

    const night = clamp(this.isNight ? 1 : 0, 0, 1);
    const twilight = h > 19.5 && h < 21.5 ? (h - 19.5) / 2 : h > 5 && h < 7 ? 1 - (h - 5) / 2 : (this.isNight ? 1 : 0);
    this.stars.material.opacity = Math.max(0, twilight) * 0.9;
    const lampOn = twilight > 0.3 || night;
    const glass = this.game.world.anchors.lampGlass;
    if (glass) glass.emissiveIntensity = lampOn ? 2.2 : 0;
    const wi = Math.max(0, twilight) * 0.9;
    if (Math.abs(wi - (this._wi ?? -1)) > 0.01) {
      this._wi = wi;
      for (const m of this.game.world.anchors.windowMats || []) m.emissiveIntensity = wi;
      for (const m of this.game.world.anchors.shopMats || []) m.emissiveIntensity = wi * 0.08;
    }
    for (const l of this.lampLights) l.intensity = lampOn ? 6 : 0;
    this.fountainLight.intensity = lampOn ? 3.2 + Math.sin(performance.now() * 0.003) * 0.4 : 0;
    this.statueLight.intensity = lampOn ? 40 : 0;
    this.game.renderer.toneMappingExposure = lerp(1.05, 1.35, Math.max(0, twilight));
  }
}
