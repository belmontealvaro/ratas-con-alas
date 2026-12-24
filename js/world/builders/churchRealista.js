// Portada de la iglesia para los gráficos realistas: arquivoltas, hojas de
// madera con clavos, rosetón con tracería, zócalo y pilastras. Solo adorno:
// las colisiones siguen siendo las de church.js.
import * as THREE from 'three';
import { mat, mesh, box } from '../../core/utils.js';
import { torno } from './torno.js';

const PUERTA = { ancho: 3, alto: 4.6 }, REBAJE = 0.72, ARCOS = [[1.6, 0.13, 0.1], [1.84, 0.14, 0.2], [2.1, 0.16, 0.3]];   // radio, grueso, vuelo

export function portada(ctx, C, front, { trim, darkWood }) {
  const cx = C.x - 1.5, hierro = mat(0x26231f, { metalness: 0.6, roughness: 0.5, superficie: 'hierro' });
  const g = new THREE.Group(); g.position.set(cx, 0, front);
  ctx.add(g);

  // Tímpano de piedra y arquivoltas sobre columnillas
  const media = new THREE.Shape(); media.absellipse(0, 0, 1.55, 1.55 * REBAJE, 0, Math.PI, false);
  g.add(mesh(new THREE.ShapeGeometry(media, 32), trim, { y: PUERTA.alto, z: 0.03 }));
  for (const [r, t, z] of ARCOS) {
    g.add(mesh(new THREE.TorusGeometry(r, t, 10, 36, Math.PI).scale(1, REBAJE, 1), trim, { y: PUERTA.alto, z: z - 0.05 }));
    for (const s of [-1, 1]) {
      g.add(mesh(torno([[t * 1.5, 0], [t * 1.5, 0.16], [t, 0.26], [t * 0.92, 2.2], [t * 0.85, 4.15], [t * 1.15, 4.22], [t * 1.6, 4.5], [t * 1.6, 4.6]], 12), trim, { x: s * r, z: z - 0.05 }));
    }
  }
  // Hojas: tablones, travesaños y clavos
  const n = 8, w = PUERTA.ancho / n;
  for (let i = 0; i < n; i++) g.add(box(w - 0.02, PUERTA.alto - 0.04, 0.08, darkWood, { x: (i + 0.5) * w - PUERTA.ancho / 2, y: PUERTA.alto / 2, z: 0.22 + (i % 2) * 0.012 }));
  const clavo = new THREE.SphereGeometry(0.045, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
  for (const y of [0.5, 1.5, 2.5, 3.5, 4.3]) {
    for (const s of [-1, 1]) g.add(box(1.36, 0.1, 0.03, hierro, { x: s * 0.75, y, z: 0.28 }));
    for (let i = 0; i < n; i++) g.add(mesh(clavo, hierro, { x: (i + 0.5) * w - PUERTA.ancho / 2, y, z: 0.29 }));
  }
  for (const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 16), hierro, { x: s * 0.2, y: 1.95, z: 0.32 }));

  // Rosetón: radios, anillo de arquillos y óculo central
  const R = 1.8, y = 10.5;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.05, R - 0.45, 8), trim, { x: -Math.sin(a) * (R + 0.45) / 2, y: y + Math.cos(a) * (R + 0.45) / 2, z: 0.19, rz: a }));
    const b = a + Math.PI / 12;
    g.add(mesh(new THREE.TorusGeometry(0.3, 0.04, 6, 18), trim, { x: Math.cos(b) * 1.42, y: y + Math.sin(b) * 1.42, z: 0.18 }));
  }
  g.add(mesh(new THREE.TorusGeometry(0.42, 0.07, 8, 28), trim, { y, z: 0.19 }));
  g.add(mesh(new THREE.TorusGeometry(2.05, 0.1, 8, 48), trim, { y, z: 0.06 }));

  // Zócalo, pilastras de las esquinas e imposta a la altura del alero
  const x0 = C.x - C.w / 2 - cx, x1 = C.x + C.w / 2 - cx, torre = C.x + C.towerX - C.towerW / 2 - cx;
  for (const [a, b] of [[x0, -2.4], [2.4, x1]]) g.add(box(b - a, 0.9, 0.16, trim, { x: (a + b) / 2, y: 0.45, z: 0.06 }));
  g.add(box(0.9, C.h, 0.18, trim, { x: x0 + 0.45, y: C.h / 2, z: 0.05 }));
  g.add(box(Math.min(x1, torre) - x0, 0.3, 0.22, trim, { x: (x0 + Math.min(x1, torre)) / 2, y: C.h, z: 0.08 }));
}
