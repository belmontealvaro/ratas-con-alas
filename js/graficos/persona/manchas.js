// Anclas para las manchas de caca: cuando el juego les cuelga un decal, lo llevan a la superficie y lo curvan.
import * as THREE from 'three';

const DELANTE = new THREE.Vector3(0, 0, 1), n = new THREE.Vector3();
const discos = new Map();

// Disco curvado hacia atrás para que abrace la cabeza o el hombro (compartido por curvatura)
function disco(caida) {
  const k = caida.toFixed(2);
  if (!discos.has(k)) {
    const g = new THREE.RingGeometry(0.0001, 0.5, 14, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -caida * (p.getX(i) ** 2 + p.getY(i) ** 2));
    g.computeVertexNormals();
    discos.set(k, g);
  }
  return discos.get(k);
}

/** Objeto colgado de `hueso`; centro y radios definen el elipsoide que hace de piel. */
export function ancla(hueso, centro, radios) {
  const o = new THREE.Object3D();
  o.position.copy(centro);
  o.add = (m) => {
    n.copy(m.position).divide(radios);
    if (n.lengthSq() < 1e-6) n.set(0, 1, 0);
    n.normalize();
    m.position.copy(n).multiply(radios);
    n.divide(radios).normalize();                 // normal del elipsoide
    m.quaternion.setFromUnitVectors(DELANTE, n);
    m.rotateZ(Math.random() * 6.28);
    m.position.addScaledVector(n, 0.006);
    m.geometry = disco(Math.min(0.9, m.scale.x * 0.5 / radios.x));
    return THREE.Object3D.prototype.add.call(o, m);
  };
  hueso.add(o);
  return o;
}
