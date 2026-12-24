// Gestor de instancias: reúne todo lo repetido (coches, bancos, farolas, comida…)
// en unas pocas llamadas de dibujo, con detalle según la distancia y sin dibujar
// lo que queda fuera de la vista. Cada copia es una matriz fija o un Object3D vivo.
import * as THREE from 'three';

const MARGEN = 6;          // m extra alrededor de la vista, para que no salten las sombras
const SIEMPRE = 18;        // m: lo que está más cerca nunca se descarta
const _p = new THREE.Vector3(), _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _e = new THREE.Sphere();

export class Instancias extends THREE.Group {
  constructor(game) {
    super();
    this.name = 'instancias';
    this.game = game;
    this.userData.dynamic = true;
    this.tipos = new Map();
    this._antes = new THREE.Matrix4(); this._sucio = true; this._vivos = 0;
  }

  /** niveles: [{ hasta, partes: [{ geo, mat, sombra }] }] de más a menos detalle. */
  registrar(nombre, { niveles, radio = 1, color = false }) {
    const t = { copias: [], radio, color, niveles: niveles.map(({ hasta = Infinity, partes }) => ({ hasta, n: 0, mallas: partes.map((p) => this._malla(nombre, p, color)) })) };
    this.tipos.set(nombre, t);
  }

  _malla(nombre, { geo, mat, sombra = true, recibe = true }, color) {
    const m = new THREE.InstancedMesh(geo, mat, 8);
    if (color) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(24).fill(1), 3);
    m.name = nombre; m.count = 0; m.visible = false; m.frustumCulled = false;
    m.castShadow = sombra; m.receiveShadow = recibe; m.userData.dynamic = true;
    this.add(m);
    return m;
  }

  /** donde: Matrix4 (fija) u Object3D (se sigue cada fotograma). Devuelve la copia. */
  poner(nombre, donde, color = null) {
    const c = { matriz: donde.isMatrix4 ? donde : donde.matrixWorld, vivo: donde.isObject3D ? donde : null, color };
    this.tipos.get(nombre).copias.push(c);
    if (c.vivo) this._vivos++;
    this._sucio = true;
    return c;
  }

  /** Sombra de contacto fija bajo un mueble, a la altura del suelo que pisa. */
  huella(x, z, w, l, ry = 0) {
    const y = this.game.world?.physics.groundAt(x, z, 0.4, 0.05).y ?? 0;
    return this.poner('contacto', matriz(x, y + 0.008, z, ry, w, 1, l));
  }

  quitar(nombre, copia) {
    const l = this.tipos.get(nombre).copias, i = l.indexOf(copia);
    if (i < 0) return;
    l.splice(i, 1); if (copia.vivo) this._vivos--;
    this._sucio = true;
  }

  updateMatrixWorld(force) { super.updateMatrixWorld(force); this.repartir(); }

  repartir() {
    const cam = this.game.camera;
    cam.updateMatrixWorld();
    _m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (!this._vivos && !this._sucio && _m.equals(this._antes)) return;
    this._antes.copy(_m); this._sucio = false;
    _f.setFromProjectionMatrix(_m);
    for (const t of this.tipos.values()) {
      for (const n of t.niveles) n.n = 0;
      for (const c of t.copias) {
        if (c.vivo) {
          c.vivo.updateWorldMatrix(true, false);
          if (!c.vivo.visible || (c.cuando && !c.cuando())) continue;
        }
        _p.setFromMatrixPosition(c.matriz);
        const d = _p.distanceTo(cam.position);
        _e.center.copy(_p); _e.radius = t.radio;
        let visto = true;
        if (!_f.intersectsSphere(_e)) { visto = false; _e.radius += MARGEN; if (d > SIEMPRE + t.radio && !_f.intersectsSphere(_e)) continue; }
        // lo que no sale en pantalla solo aporta su sombra: le basta la versión ligera
        const n = visto ? t.niveles.find((x) => d < x.hasta) : t.niveles.at(-1);
        if (!n) continue;
        this._cabe(n, t.color);
        for (const m of n.mallas) {
          c.matriz.toArray(m.instanceMatrix.array, n.n * 16);
          if (t.color && c.color) c.color.toArray(m.instanceColor.array, n.n * 3);
        }
        n.n++;
      }
      for (const n of t.niveles) for (const m of n.mallas) {
        m.count = n.n; m.visible = n.n > 0;
        if (n.n) { m.instanceMatrix.needsUpdate = true; if (t.color) m.instanceColor.needsUpdate = true; }
      }
    }
  }

  _cabe(nivel, color) {
    const cap = nivel.mallas[0].instanceMatrix.count;
    if (nivel.n < cap) return;
    for (const m of nivel.mallas) {
      const crece = (a) => { const v = new Float32Array(a.array.length * 2); v.set(a.array); return new THREE.InstancedBufferAttribute(v, a.itemSize); };
      const im = crece(m.instanceMatrix), ic = color ? crece(m.instanceColor) : null;
      m.dispose();
      m.instanceMatrix = im; if (ic) m.instanceColor = ic;
    }
  }
}

/** Matriz de posición + giro en Y + escala. */
export function matriz(x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(sx, sy, sz)).setPosition(x, y, z);
}

/** Tipo «contacto»: mancha oscura de borde suave que asienta las cosas en el suelo. */
export function tipoContacto() {
  const L = 64, c = document.createElement('canvas'); c.width = c.height = L;
  const g = c.getContext('2d'), im = g.createImageData(L, L);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const borde = (t) => { const d = Math.min(1, Math.max(0, (1 - Math.abs(t / (L - 1) * 2 - 1)) / 0.55)); return d * d * (3 - 2 * d); };
    im.data[(y * L + x) * 4 + 3] = 255 * borde(x) * borde(y);
  }
  g.putImageData(im, 0, 0);
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -40 });
  mat.userData.realista = true;
  return ['contacto', { radio: 2.5, niveles: [{ hasta: 60, partes: [{ geo: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, sombra: false, recibe: false }] }] }];
}
