// Utilidades de geometría: acumulador de triángulos con color por vértice
// y cajas a las que se les pueden quitar las caras que no se ven.
import * as THREE from 'three';

const CARAS = {
  e: [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]],
  o: [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
  a: [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]],
  b: [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
  f: [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
  d: [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
};
const v = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color();

export class Malla {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.muro = []; }

  /** Cuatro esquinas en sentido antihorario; muro: 4 valores [x,y,z,w] por vértice (opcional). */
  quad(M, pts, n, color, muro = null) {
    col.set(color); nm.getNormalMatrix(M);
    const N = v.set(...n).applyMatrix3(nm).normalize().toArray();
    const P = pts.map((p) => v.set(...p).applyMatrix4(M).toArray());
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(...P[i]); this.nor.push(...N); this.col.push(col.r, col.g, col.b);
      this.muro.push(...(muro ? muro[i] : [100, 100, 0, 0]));
    }
  }

  /** Caja centrada en x,y,z. caras: letras de las que se dibujan (e o a b f d = +x -x +y -y +z -z). */
  caja(M, w, h, d, x, y, z, color, caras = 'eoabf') {
    for (const c of caras) {
      const [n, e] = CARAS[c];
      this.quad(M, e.map(([a, b, k]) => [x + a * w / 2, y + b * h / 2, z + k * d / 2]), n, color);
    }
  }

  /** Cualquier BufferGeometry, transformada. */
  geo(M, g, color) {
    if (g.index) g = g.toNonIndexed();
    col.set(color); nm.getNormalMatrix(M);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      this.pos.push(...v.fromBufferAttribute(p, i).applyMatrix4(M).toArray());
      this.nor.push(...v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray());
      this.col.push(col.r, col.g, col.b); this.muro.push(100, 100, 0, 0);
    }
  }

  /** Perfil [z, y] extruido de x0 a x1 (cornisas, impostas). */
  moldura(M, x0, x1, perfil, color) {
    for (let i = 0; i < perfil.length - 1; i++) {
      const [z0, y0] = perfil[i], [z1, y1] = perfil[i + 1];
      this.quad(M, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]], [0, z0 - z1, y1 - y0], color);
    }
    const cz = perfil.reduce((s, p) => s + p[0], 0) / perfil.length, cy = perfil.reduce((s, p) => s + p[1], 0) / perfil.length;
    for (let i = 0; i < perfil.length; i++) {      // tapas
      const [z0, y0] = perfil[i], [z1, y1] = perfil[(i + 1) % perfil.length];
      this.quad(M, [[x1, cy, cz], [x1, y0, z0], [x1, y1, z1], [x1, cy, cz]].reverse(), [1, 0, 0], color);
      this.quad(M, [[x0, cy, cz], [x0, y0, z0], [x0, y1, z1], [x0, cy, cz]], [-1, 0, 0], color);
    }
  }

  /** Tubo por una lista de puntos (cables, bajantes). */
  tubo(M, puntos, r, color, lados = 5) {
    const c = new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
    this.geo(M, new THREE.TubeGeometry(c, Math.max(1, (puntos.length - 1) * 3), r, lados), color);
  }

  get vacia() { return !this.pos.length; }

  aGeometria(conMuro = false) {
    const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', F(this.pos, 3)); g.setAttribute('normal', F(this.nor, 3)); g.setAttribute('color', F(this.col, 3));
    if (conMuro) g.setAttribute('aMuro', F(this.muro, 4));
    return g;
  }
}
