// Dispersión atmosférica (Rayleigh + aerosoles + ozono) calculada en CPU en
// una tabla pequeña y suave; el sombreador añade las fases y las nubes.
import * as THREE from 'three';
import { LUZ } from './ajustes.js';

const RT = 6360, RA = 6460;                       // km
const RAY = [5.802e-3, 13.558e-3, 33.1e-3], OZO = [0.65e-3, 1.881e-3, 0.085e-3];
const MIE = 3.996e-3 * LUZ.turbidez, MIE_EXT = 4.44e-3 * LUZ.turbidez;
const TINTE = [1.02, 0.86, 0.94];   // la bruma del horizonte tira a blanco, no a turquesa
export const TABLA = { az: 20, el: 36 };
const PASOS = 15, NH = 48, NM = 96, AZ = TABLA.az, EL = TABLA.el, FILAS = 4;

const densRay = (h) => Math.exp(-h / 8), densMie = (h) => Math.exp(-h / 1.2);
const densOzo = (h) => Math.max(0, 1 - Math.abs(h - 25) / 15);

// Profundidad óptica hacia el sol según altura y coseno cenital
const optica = new Float32Array(NH * NM * 3);
for (let i = 0; i < NH; i++) for (let j = 0; j < NM; j++) {
  const r = RT + (i / (NH - 1)) ** 2 * (RA - RT), mu = (j / (NM - 1)) * 1.3 - 0.3, o = (i * NM + j) * 3;
  const b = r * mu, dis = b * b - r * r + RT * RT;
  if (mu < 0 && dis > 0) { optica[o] = 1e4; optica[o + 1] = 1e4; optica[o + 2] = 1e4; continue; }
  const L = -b + Math.sqrt(b * b - r * r + RA * RA), n = 40;
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n * L, h = Math.sqrt(r * r + t * t + 2 * t * b) - RT;
    optica[o] += densRay(h) * L / n; optica[o + 1] += densMie(h) * L / n; optica[o + 2] += densOzo(h) * L / n;
  }
}
// Se guarda ya como transmitancia: interpolarla deja suave la sombra de la Tierra
const paso = new Float32Array(NH * NM * 3);
for (let o = 0; o < paso.length; o += 3) for (let c = 0; c < 3; c++) paso[o + c] = Math.exp(-(RAY[c] * optica[o] + MIE_EXT * optica[o + 1] + OZO[c] * optica[o + 2]));
const _T = new Float32Array(3);
/** Transmitancia RGB hacia el sol desde la altura h (km). */
function transmitancia(h, mu) {
  const x = Math.sqrt(Math.max(0, h) / (RA - RT)) * (NH - 1), y = Math.min(NM - 1.001, Math.max(0, (mu + 0.3) / 1.3 * (NM - 1)));
  const i = Math.min(NH - 2, x | 0), j = y | 0, fx = x - i, fy = y - j, o = (i * NM + j) * 3, q = o + NM * 3;
  for (let c = 0; c < 3; c++) {
    _T[c] = (paso[o + c] * (1 - fy) + paso[o + 3 + c] * fy) * (1 - fx) + (paso[q + c] * (1 - fy) + paso[q + 3 + c] * fy) * fx;
  }
  return _T;
}

export class Atmosfera {
  constructor() {
    const tex = () => {
      const t = new THREE.DataTexture(new Uint16Array(AZ * EL * 4), AZ, EL, THREE.RGBAFormat, THREE.HalfFloatType);
      t.magFilter = t.minFilter = THREE.LinearFilter;
      return t;
    };
    this.ray = tex(); this.mie = tex();
    this.sol = new THREE.Vector3(0, 1, 0);
    this.luzSol = new THREE.Color();
  }

  /** Radiancia sin fase: r = Rayleigh + dispersión múltiple, m = aerosoles. */
  _marcha(d, r, m) {
    const s = this.sol, r0 = RT + 0.05, b = r0 * d.y;
    const L = -b + Math.sqrt(b * b - r0 * r0 + RA * RA);
    let oR = 0, oM = 0, oO = 0, prev = 0;
    r[0] = r[1] = r[2] = m[0] = m[1] = m[2] = 0;
    for (let k = 0; k < PASOS; k++) {
      const t1 = ((k + 1) / PASOS) ** 2 * L, dt = t1 - prev, t = prev + dt * 0.5; prev = t1;
      const px = d.x * t, py = r0 + d.y * t, pz = d.z * t, R = Math.hypot(px, py, pz), h = R - RT;
      const dR = densRay(h) * dt, dM = densMie(h) * dt;
      oR += dR * 0.5; oM += dM * 0.5; oO += densOzo(h) * dt * 0.5;
      const mu = (px * s.x + py * s.y + pz * s.z) / R, T = transmitancia(h, mu);
      const multi = 0.055 * Math.min(1, Math.max(0, (mu + 0.16) / 0.42)) ** 1.6;
      for (let c = 0; c < 3; c++) {
        const Tv = Math.exp(-(RAY[c] * oR + MIE_EXT * oM + OZO[c] * oO));
        r[c] += Tv * RAY[c] * dR * T[c];
        m[c] += Tv * MIE * dM * T[c];
        // rebotes múltiples: isótropos, guardados ya divididos por la fase media
        r[c] += Tv * (RAY[c] * dR + MIE * dM) * multi * 4 * Math.PI * TINTE[c];
      }
      oR += dR * 0.5; oM += dM * 0.5; oO += densOzo(h) * dt * 0.5;
    }
  }

  /** Empieza a recalcular para un sol nuevo; con todo = true lo acaba ya. */
  actualizar(sol, todo = true) {
    this.sol.copy(sol); this.fila = 0;
    const T = transmitancia(0, sol.y), oro = 1 - Math.min(1, Math.max(0, sol.y) / 0.5);   // más cálido cuanto más bajo
    this.luzSol.setRGB(T[0], T[1] * (1 - 0.1 * oro), T[2] * (1 - 0.3 * oro)).multiplyScalar(LUZ.sol);
    if (todo) while (this.fila >= 0) this.avanzar();
  }

  /** Calcula unas pocas filas por fotograma: sin tirones. */
  avanzar() {
    if (!(this.fila >= 0)) return;
    const E = LUZ.sol * LUZ.cielo, H = THREE.DataUtils.toHalfFloat, r = [0, 0, 0], m = [0, 0, 0];
    const az0 = Math.atan2(this.sol.z, this.sol.x), d = new THREE.Vector3(), R = this.ray.image.data, M = this.mie.image.data;
    for (let j = this.fila; j < Math.min(EL, this.fila + FILAS); j++) {
      const e = (j / (EL - 1)) ** 2 * Math.PI / 2;
      for (let i = 0; i < AZ; i++) {
        const a = az0 + i / (AZ - 1) * Math.PI, o = (j * AZ + i) * 4;
        this._marcha(d.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)), r, m);
        for (let c = 0; c < 3; c++) { R[o + c] = H(r[c] * E); M[o + c] = H(m[c] * E); }
        R[o + 3] = M[o + 3] = H(1);
      }
    }
    this.fila += FILAS;
    if (this.fila >= EL) { this.fila = -1; this.ray.needsUpdate = this.mie.needsUpdate = true; }
  }

  /** Color del cielo en una dirección (lo mismo que dibuja el sombreador, sin nubes). */
  color(dir, out) {
    const r = [0, 0, 0], m = [0, 0, 0], c = dir.dot(this.sol), E = LUZ.sol * LUZ.cielo;
    this._marcha(dir, r, m);
    const fr = 0.0596831 * (1 + c * c), g = 0.78, fm = 0.1193662 * ((1 - g * g) * (1 + c * c)) / ((2 + g * g) * (1 + g * g - 2 * g * c) ** 1.5);
    return out.setRGB(r[0] * fr + m[0] * fm, r[1] * fr + m[1] * fm, r[2] * fr + m[2] * fm).multiplyScalar(E);
  }
}
