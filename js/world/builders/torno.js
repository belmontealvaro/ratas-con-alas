// Pieza de torno (tazas, columnas, remates). En gráficos realistas el perfil
// se redondea con una curva y lleva más caras; en clásico queda como siempre.
import * as THREE from 'three';
import { G } from '../../graficos/registro.js';

export function torno(puntos, caras) {
  const p = puntos.map(([r, y]) => new THREE.Vector2(r, y));
  if (!G.superficies) return new THREE.LatheGeometry(p, caras);
  const curva = new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(v.x, v.y, 0)), false, 'centripetal');
  const fino = curva.getPoints(p.length * 6).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
  return new THREE.LatheGeometry(fino, 48);
}
