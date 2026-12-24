// Director del cielo realista: de la hora y el tiempo saca sol, luna, colores,
// niebla, reflejos, farolas y exposición. DayCycle le cede el mando.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { MAPA } from '../../world/layout.js';
import { clamp, damp, lerp } from '../../core/utils.js';
import { LUZ, EXPOSICION, NIEBLA, NUBES, ENTORNO, FAROLAS } from './ajustes.js';
import { Atmosfera } from './atmosfera.js';
import { CUPULA_VERT, CUPULA_FRAG, ENTORNO_FRAG } from './glslCielo.js';
import { DATOS } from './parches.js';
import { Alturas } from './alturas.js';
import { Sol } from './sombras.js';
import { Farolas } from './farolas.js';
import { Lluvia } from './lluvia.js';

const V = (a) => new THREE.Vector3().fromArray(a);
const col = (a) => new THREE.Color().fromArray(a);
const media = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
const suave = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export class Cielo {
  constructor(game, Q, nubes) {
    this.game = game; this.mojado = 0; this.exposicion = 1; this.techo = 1;
    this.atm = new Atmosfera();
    this.dirSol = V([0, 1, 0]); this.dirLuna = V([0.5, 0.7, -0.5]).normalize();
    this.sol = new Sol(game, Q);
    this.farolas = new Farolas(game, Q);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0);   // solo para materiales no PBR
    game.scene.add(this.hemi);
    this.alturas = new Alturas(game);

    this.u = {
      tRay: { value: this.atm.ray }, tMie: { value: this.atm.mie }, tNubes: { value: nubes },
      uSol: { value: this.dirSol }, uLuna: { value: this.dirLuna }, uLuzSol: { value: new THREE.Color() }, uAmbNube: { value: new THREE.Color() },
      uCenitNoche: { value: col(LUZ.nocheCenit) }, uHorizNoche: { value: col(LUZ.nocheHorizonte) }, uTiempo: { value: new THREE.Vector4() },
      uProyInv: { value: new THREE.Matrix4() }, uCamRot: { value: new THREE.Matrix3() }, uRebote: { value: new THREE.Color() }, cieloU: { value: DATOS },
    };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.cupula = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: CUPULA_VERT, fragmentShader: CUPULA_FRAG, depthWrite: false }));
    this.cupula.frustumCulled = false; this.cupula.renderOrder = 1000;   // al final: solo pinta lo que queda libre
    this.cupula.onBeforeRender = (r, s, cam) => {
      this.u.uProyInv.value.copy(cam.projectionMatrixInverse); this.u.uCamRot.value.setFromMatrix4(cam.matrixWorld);
    };
    game.scene.add(this.cupula);

    this.pano = new THREE.WebGLRenderTarget(ENTORNO.ancho, ENTORNO.ancho / 2, { type: THREE.HalfFloatType, depthBuffer: false });
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.u, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: ENTORNO_FRAG }));
    this.pmrem = new THREE.PMREMGenerator(game.renderer);
    // Al recuperar un contexto WebGL perdido, lo pintado en la tarjeta ya no está: se rehace
    game.canvas.addEventListener('webglcontextrestored', () => { this.alturas.cpu = null; this._h = undefined; });
    this._c = Array.from({ length: 6 }, () => new THREE.Color());
    this._d = new THREE.Vector3();
  }

  _direcciones(h) {
    // de día el mismo arco que siempre; de noche completa la vuelta bajo el horizonte
    const a = h >= 6 && h <= 21 ? (h - 6) / 15 * Math.PI : Math.PI + (((h - 21 + 24) % 24) / 9) * Math.PI;
    this.dirSol.set(Math.cos(a) * 0.9, Math.sin(a), 0.35).normalize();
    const b = ((h + 24 - 19) % 24) / 12 * Math.PI;
    this.dirLuna.set(Math.cos(b) * 0.8, 0.35 + 0.6 * Math.max(0, Math.sin(b)), -0.55).normalize();
  }

  // fase 1 pinta el panorama y 2 lo desenfoca por rugosidad; sin fase, todo a la vez
  _reflejos(fase) {
    const r = this.game.renderer, rt = r.getRenderTarget();
    if (fase !== 2) { r.setRenderTarget(this.pano); this.quad.render(r); r.setRenderTarget(rt); }
    if (fase === 1) return;
    this.env = this.pmrem.fromEquirectangular(this.pano.texture, this.env || null);
    this.game.scene.environment = this.env.texture; this.game.scene.environmentIntensity = LUZ.entorno;
  }

  update(dt, h) {
    const g = this.game, w = g.weather, nublado = w?.cloud || 0, lluvia = w?.rain || 0;
    if (!this.alturas.cpu) {
      this.alturas.hacer(); this.sol.ponerAlturas(this.alturas.rt);
      this.lluvia ||= new Lluvia(g, g.nivel, this.alturas.rt.texture);
    }
    const camSalto = !this._cam || this._cam.distanceToSquared(g.camera.position) > 25;
    (this._cam ||= new THREE.Vector3()).copy(g.camera.position);
    const dh = Math.abs(h - this._h);   // a medianoche pasa de 24 a 0 sin que sea un salto
    const salto = this._h === undefined || Math.min(dh, 24 - dh) > 0.05 || Math.abs(nublado - this._nub) > 0.1;
    this._h = h; this._nub = nublado;
    this._direcciones(h);
    const [luz, cHor, cSolHor, amb, tmp, reb] = this._c;
    if (salto || Math.abs(h - this._hAtm) > 0.02) {
      this._hAtm = h;
      this.atm.actualizar(this.dirSol, salto);
      const d = this._d, s = this.dirSol, n = Math.hypot(s.x, s.z), hx = s.x / n, hz = s.z / n;
      this.cHor = this.atm.color(d.set(-hx, 0.035, -hz).normalize(), new THREE.Color()).lerp(this.atm.color(d.set(-hz, 0.035, hx).normalize(), tmp), 0.5);
      this.cSolHor = this.atm.color(d.set(hx, 0.05, hz).normalize(), new THREE.Color()).lerp(this.cHor, 0.25);
      this.cAlto = this.atm.color(d.set(-hx * 0.6, 0.8, -hz * 0.6).normalize(), new THREE.Color());
    }
    this.atm.avanzar();
    const noche = suave(-this.dirSol.y, -0.02, 0.16);
    this.noche = noche;

    // --- luz directa: sol o luna, tapados por las nubes
    const paso = 1 - 0.965 * suave(nublado, 0.15, 1);
    const conSol = this.dirSol.y > -0.03;
    if (conSol) luz.copy(this.atm.luzSol).multiplyScalar(paso * suave(this.dirSol.y, -0.03, 0.03));
    else luz.fromArray(LUZ.colorLuna).multiplyScalar(LUZ.luna * paso * suave(-this.dirSol.y, 0.05, 0.2));
    this.sol.update(dt, conSol ? this.dirSol : this.dirLuna, luz, salto || camSalto || conSol !== this._conSol);
    this._conSol = conSol;

    // --- luz del cielo (irradiancia aproximada) y rebote de suelos y fachadas
    amb.copy(this.cAlto).multiplyScalar(0.6).add(tmp.copy(this.cHor).multiplyScalar(0.4));
    const E = this.atm.luzSol, alturaSol = Math.max(0, this.dirSol.y);
    this.u.uLuzSol.value.copy(E).multiplyScalar(conSol ? 1 : 0);
    this.u.uAmbNube.value.copy(amb).multiplyScalar(0.9).add(tmp.copy(E).multiplyScalar(0.05 * alturaSol)).add(tmp.fromArray(LUZ.nocheHorizonte).multiplyScalar(noche * 0.6));
    const gris = media(E) * alturaSol * 0.13 + media(amb) * 0.8;    // cielo cubierto: luz difusa y neutra
    amb.lerp(tmp.setRGB(gris * 0.95, gris, gris * 1.06), suave(nublado, 0.2, 1) * 0.9);
    amb.add(tmp.fromArray(LUZ.nocheCenit).multiplyScalar(noche * 2));
    reb.copy(luz).multiplyScalar(Math.max(0.12, (conSol ? this.dirSol : this.dirLuna).y) / Math.PI * 0.75).add(amb).multiply(tmp.fromArray(LUZ.suelo));
    const farola = noche > 0.35 ? Math.min(1, (noche - 0.35) * 4) : 0;
    this.u.uRebote.value.copy(reb).add(tmp.setRGB(0.034, 0.024, 0.015).multiplyScalar(farola));   // la calle encendida también alumbra
    this.u.uTiempo.value.set(nublado, lluvia, noche, NUBES.giro);
    NUBES.giro += dt * NUBES.deriva;
    this.hemi.color.copy(amb); this.hemi.groundColor.copy(reb); this.hemi.intensity = Math.PI;

    // --- niebla: el color del propio cielo en el horizonte
    const cub = suave(nublado, 0.2, 0.9);
    cHor.copy(this.cHor); cSolHor.copy(this.cSolHor);
    tmp.setRGB(gris * 0.95, gris, gris * 1.05).multiplyScalar(lerp(1.05, 0.62, lluvia));
    cHor.lerp(tmp, cub * 0.85).add(luz.clone().fromArray(LUZ.nocheHorizonte).multiplyScalar(noche));
    cSolHor.lerp(tmp, cub * 0.85).add(new THREE.Color().fromArray(LUZ.nocheHorizonte).multiplyScalar(noche));
    this.mojado = clamp(damp(this.mojado, lluvia > 0.25 ? 1 : 0, lluvia > 0.25 ? 0.35 : 0.035, dt), 0, 1);
    if (salto && lluvia > 0.9) this.mojado = 1;
    const dens = lerp(lerp(NIEBLA.despejado, NIEBLA.cubierto, cub), NIEBLA.lluvia, lluvia);
    DATOS.set([this.dirSol.x, this.dirSol.y, this.dirSol.z, dens, cHor.r, cHor.g, cHor.b, this.mojado, cSolHor.r, cSolHor.g, cSolHor.b, g.time % 1000]);
    const k = LUZ.rebote * Math.PI / 0.3;
    DATOS.set([reb.r * k + 0.05 * farola, reb.g * k + 0.031 * farola, reb.b * k + 0.015 * farola, lluvia], 12);
    const N = MAPA.niebla || { near: 40, far: 140 }, borde = Math.max(N.far, 210) * 1.18;
    g.scene.fog.color.copy(cHor); g.scene.fog.far = borde; g.scene.fog.near = borde * NIEBLA.borde;

    // --- reflejos: se rehacen cuando la hora o las nubes ya han cambiado algo
    const firma = Math.abs(h - (this._hEnv ?? 99)) + Math.abs(nublado - (this._nEnv ?? 9)) * 1.5;
    if (this._aMedias) { this._aMedias = false; this._reflejos(2); }
    if (salto || firma > ENTORNO.cadaHoras) { this._hEnv = h; this._nEnv = nublado; this._aMedias = !salto; this._reflejos(salto ? 0 : 1); }

    // --- farolas y ventanas
    const A = g.world.anchors;
    this.farolas.update(dt, farola, salto || camSalto);
    if (A.lampGlass) A.lampGlass.emissiveIntensity = farola * FAROLAS.vidrio;
    const wi = noche * FAROLAS.ventanas;
    if (Math.abs(wi - (this._wi ?? -1)) > 0.01) {
      this._wi = wi;
      for (const m of A.windowMats || []) m.emissiveIntensity = wi;
      for (const m of A.shopMats || []) m.emissiveIntensity = wi * 0.08;
    }

    // --- exposición: sigue a la luz total, y se abre bajo techo
    const total = media(luz) * Math.max(0.15, alturaSol) + media(amb) * Math.PI + 0.12 * farola;
    const cielo = this.alturas.visible(g.camera.position);
    const instante = salto || camSalto;
    this.techo = instante ? cielo : damp(this.techo, cielo, EXPOSICION.velocidad, dt);
    const meta = Math.min(EXPOSICION.max, EXPOSICION.base * (4.6 / Math.max(total, 1e-3)) ** EXPOSICION.curva) * (1 + EXPOSICION.techo * (1 - this.techo) * (1 - noche * 0.7)) * (1 - 0.18 * lluvia * (1 - noche));
    this.exposicion = instante ? meta : damp(this.exposicion, meta, EXPOSICION.velocidad, dt);
    g.renderer.toneMappingExposure = this.exposicion;
    const [vx, vz] = LUZ.nubeViento;
    DATOS[16] = lerp(1, LUZ.propia, noche) / Math.max(1, this.exposicion);
    DATOS[17] = conSol ? LUZ.nubeSombra * suave(this.dirSol.y, 0.1, 0.35) * (1 - suave(nublado, 0.15, 0.7)) : 0;
    DATOS[18] += vx * dt; DATOS[19] += vz * dt;

    this.lluvia.update(dt, lluvia, g.camera.position, tmp.copy(amb).multiplyScalar(1.5).addScalar(0.03 * farola));
  }
}
