// Acumulador de geometría con esqueleto: junta rejillas (cuerpo, plumas, patas…) en
// una sola BufferGeometry. Cada vértice puede traer además su sitio con el ala
// plegada, que se guarda como «morph» (influencia 1 = plegada).
import * as THREE from 'three';

const v3 = () => new THREE.Vector3();
const a = v3(), b = v3(), n = v3(), q = v3();

export class Malla {
  constructor() { this.p = []; this.n = []; this.uv = []; this.bi = []; this.bw = []; this.mp = []; this.mn = []; this.ex = []; this.idx = []; }

  /** fn(i,j) → { p:[x,y,z], uv:[u,v], h:[[hueso,peso]…], f?:[x,y,z] plegada en espacio del cuerpo }
   *  opcionales: pelo (largo del pelo; con «capa» 0..1 separa la piel) y ex [4 números libres]
   *  plegado: Matrix4 del hueso cuando el ala está plegada · cierra: une la última columna con la primera */
  rejilla(nu, nv, fn, { plegado, invertir = false, cierra = false, espejo = false, dh = 0, capa = 0 } = {}) {
    const base = this.p.length / 3, V = [], inv = plegado && plegado.clone().invert();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const o = fn(i, j);
      if (o.f) o.f = q.set(...o.f).applyMatrix4(inv).toArray();
      V.push(o);
    }
    const en = (i, j) => V[j * (nu + 1) + i], signo = invertir ? -1 : 1, m = espejo ? -1 : 1;
    const normal = (i, j, k) => {
      const i0 = cierra ? (i - 1 + nu) % nu : Math.max(0, i - 1), i1 = cierra ? (i + 1) % nu : Math.min(nu, i + 1);
      a.fromArray(en(i1, j)[k]).sub(q.fromArray(en(i0, j)[k]));
      b.fromArray(en(i, Math.min(nv, j + 1))[k]).sub(q.fromArray(en(i, Math.max(0, j - 1))[k]));
      n.crossVectors(a, b).multiplyScalar(signo);
      if (n.lengthSq() < 1e-16) n.set(0, 1, 0);
      return n.normalize();
    };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const o = en(i, j), nn = (o.n ? n.fromArray(o.n) : normal(i, j, 'p')).toArray();
      if (o.pelo && capa) { const L = o.pelo * capa; o.p = [o.p[0] + nn[0] * L, o.p[1] + nn[1] * L - L * capa * 0.25, o.p[2] + nn[2] * L]; }
      if (o.ex) this.ex.push(...o.ex);
      this.p.push(o.p[0] * m, o.p[1], o.p[2]); this.n.push(nn[0] * m, nn[1], nn[2]); this.uv.push(...o.uv);
      for (let k = 0; k < 4; k++) { this.bi.push(o.h[k] ? o.h[k][0] + dh : 0); this.bw.push(o.h[k] ? o.h[k][1] : 0); }
      if (o.f) {
        const nf = normal(i, j, 'f');
        this.mp.push((o.f[0] - o.p[0]) * m, o.f[1] - o.p[1], o.f[2] - o.p[2]);
        this.mn.push((nf.x - nn[0]) * m, nf.y - nn[1], nf.z - nn[2]);
      } else { this.mp.push(0, 0, 0); this.mn.push(0, 0, 0); }
    }
    const giro = invertir !== espejo;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = base + j * (nu + 1) + i, l = k + nu + 1;
      if (giro) this.idx.push(k, l, k + 1, k + 1, l, l + 1); else this.idx.push(k, k + 1, l, k + 1, l + 1, l);
    }
  }

  /** Tubo de sección redonda por una lista de puntos [x,y,z,radio]. */
  tubo(puntos, nr, hueso, uvDe, opts = {}) {
    const m = puntos.length - 1;
    this.rejilla(nr, m, (i, j) => {
      const c = puntos[j], d0 = puntos[Math.max(0, j - 1)], d1 = puntos[Math.min(m, j + 1)];
      a.set(d1[0] - d0[0], d1[1] - d0[1], d1[2] - d0[2]).normalize();
      const lado = Math.abs(a.x) > 0.9 ? b.set(0, 1, 0) : b.set(1, 0, 0);
      const s = lado.clone().addScaledVector(a, -lado.dot(a)).normalize(), t = a.clone().cross(s), g = (i / nr) * Math.PI * 2;
      const cs = Math.cos(g) * c[3] * (c[4] || 1), sn = Math.sin(g) * c[3];
      return { p: [c[0] + s.x * cs + t.x * sn, c[1] + s.y * cs + t.y * sn, c[2] + s.z * cs + t.z * sn], uv: uvDe(i / nr, j / m), h: typeof hueso === 'function' ? hueso(j / m) : [[hueso, 1]], ...opts.extra?.(i / nr, j / m, c) };
    }, { cierra: true, ...opts });
  }

  geometria(conMorph = true) {
    const g = new THREE.BufferGeometry(), f = (x, k) => new THREE.Float32BufferAttribute(x, k);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.bi, 4)); g.setAttribute('skinWeight', f(this.bw, 4));
    if (conMorph) { g.morphAttributes.position = [f(this.mp, 3)]; g.morphAttributes.normal = [f(this.mn, 3)]; g.morphTargetsRelative = true; }
    if (this.ex.length) g.setAttribute('extra', f(this.ex, 4));
    g.setIndex(this.idx);
    return g;
  }
}
