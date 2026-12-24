// Cinemática inversa de dos huesos. Todas las extremidades en reposo cuelgan hacia -Y con giro identidad.
import * as THREE from 'three';

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), M = new THREE.Matrix4();

/** Orienta el hueso superior para que el extremo llegue a `d` (relativo a su raíz, en el espacio del padre).
 *  polo: hacia dónde apunta la articulación · sentido: +1 rodilla, -1 codo. Devuelve el giro X del hueso inferior. */
export function dosHuesos(d, polo, l1, l2, sentido, giro) {
  const largo = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.9995);
  Y.copy(d).normalize();
  P.copy(polo).addScaledVector(Y, -polo.dot(Y)).normalize();
  const a = Math.acos(THREE.MathUtils.clamp((l1 * l1 + largo * largo - l2 * l2) / (2 * l1 * largo), -1, 1));
  Y.multiplyScalar(Math.cos(a)).addScaledVector(P, Math.sin(a)).negate();
  P.addScaledVector(Y, -P.dot(Y)).normalize();
  X.crossVectors(Y, P).multiplyScalar(sentido);
  Z.crossVectors(X, Y);
  giro.setFromRotationMatrix(M.makeBasis(X, Y, Z));
  const dentro = Math.acos(THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - largo * largo) / (2 * l1 * l2), -1, 1));
  return sentido * (Math.PI - dentro);
}
