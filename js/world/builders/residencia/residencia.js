// Edificio de la residencia de estudiantes: fachadas amarillas a la calle,
// azotea con claraboya y casetones de teja, zaguán y puerta con timbre.
import * as THREE from 'three';
import { mat, mesh, box } from '../../../core/utils.js';
import { roofTexture } from '../../textures.js';
import { LAYOUT } from '../../layout.js';
import { G as GR } from '../../../graficos/registro.js';
import { tejado } from '../solidos.js';
import { bloque, caja, cara, pretil, fachada, rotulo, aire, pared } from './piezas.js';

const AMARILLO = '#eac987';

// Ventana blanca con persiana a medio bajar
export function ventana(g, x, y, w, h, rnd, { aw = 0.42, ah = 0.5, marco = '#f4f1ea' } = {}) {
  const vw = w * aw, vh = h * ah, vx = x + (w - vw) / 2, vy = y + h * 0.2;
  g.fillStyle = marco; g.fillRect(vx - 4, vy - 4, vw + 8, vh + 8);
  g.fillStyle = '#34404c'; g.fillRect(vx, vy, vw, vh);
  g.fillStyle = 'rgba(165,195,225,.35)'; g.fillRect(vx + 3, vy + 3, vw / 2 - 5, vh - 6);
  g.fillStyle = marco; g.fillRect(vx + vw / 2 - 1.5, vy, 3, vh);
  const p = rnd() < 0.65 ? vh * (0.15 + rnd() * 0.6) : 0;
  g.fillStyle = '#ece8de'; g.fillRect(vx, vy, vw, p);
  g.fillStyle = 'rgba(0,0,0,.1)'; for (let k = 4; k < p; k += 5) g.fillRect(vx, vy + k, vw, 1);
  g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(vx - 5, vy + vh + 4, vw + 10, 3);
  return [vx, vy + p, vw, vh - p];
}

export function construirResidencia(ctx) {
  const R = LAYOUT.edificios.residencia, m = LAYOUT.edificios.patio.muro, H = R.alto, G = R.galeria;
  const calle = fachada(ctx, {
    color: AMARILLO, ancho: 3, alto: 3.3, semilla: 41, estilo: 'calle',
    dibujar(g, x, y, w, h, rnd) {
      if (Math.floor(x / w + 0.5) % 2) { g.fillStyle = '#c9c4bb'; g.fillRect(x + w * 0.8, y, w * 0.2, h); }   // paños grises
      g.fillStyle = 'rgba(150,110,50,.25)'; g.fillRect(x, y + h - 5, w, 4);
      return ventana(g, x, y, w * 0.96, h, rnd);
    },
  });
  // Al patio: crema con franja azulada, como la de verdad
  const alPatio = fachada(ctx, {
    color: '#f3d596', ancho: 3.3, alto: 3.1, filas: 2, semilla: 42, estilo: 'patio',
    dibujar(g, x, y, w, h, rnd) {
      const v = ventana(g, x, y, w, h, rnd, { aw: 0.36, ah: 0.56 });
      if (y > 10) return v;
      g.fillStyle = '#b9c4cd'; g.fillRect(x, y + h - 30, w, 26);
      return v;
    },
  });
  const gris = GR.fachadas ? fachada(ctx, { estilo: 'galeria' }) : mat(0xe2ddd0, { emissive: 0x4a463c, superficie: 'revoco' }), azotea = new THREE.MeshStandardMaterial({ map: roofTexture(), roughness: 0.95, userData: { superficie: 'grava' } });
  azotea.color.set(0xd9d7d2);

  // Cuatro cuerpos alrededor del patio. Las caras interiores se parten en la galería.
  const cuerpos = [
    [{ x0: R.x0, x1: -m, z0: R.z0, z1: R.z1 }, { n: calle, s: calle, o: calle }],
    [{ x0: R.xAla, x1: R.x1, z0: R.z0, z1: R.zAla }, { s: calle, e: calle, n: calle }],
    [{ x0: -m, x1: m, z0: R.z0, z1: -m }, { n: calle }],
  ];
  for (const [r, muros] of cuerpos) bloque(ctx, r, 0, H, muros, azotea);
  // Cuerpo sur, atravesado por el zaguán
  const sur = { x0: -m, x1: m, z0: m, z1: R.z1 }, q = R.zaguan, hz = 3.1;
  bloque(ctx, sur, hz, H, { s: calle }, azotea);
  const hondo = GR.fachadas ? 0.2 : 0.02;      // en realista, sitio para el hueco de las ventanas
  for (const r of [{ ...sur, x1: -q }, { ...sur, x0: q }]) {
    caja(ctx, { ...r, z1: sur.z1 - hondo }, 0, hz, pared(0xeac987));
    ctx.physics.addBox(r.x0, 0, r.z0, r.x1, hz, sur.z1 - 0.02, 'wall');
    if (GR.fachadas) {
      cara(ctx, 's', sur.z1, r.x0, r.x1, 0, hz, calle);
      const x = Math.sign(r.x0 + r.x1) * q;      // canto del muro en el zaguán
      ctx.add(box(0.02, hz, hondo, pared(0xeac987), { x: x * 1.0077, y: hz / 2, z: sur.z1 - hondo / 2 - 0.001 }));
    }
  }
  cara(ctx, 'o', R.xAla, R.z1, R.zAla, 0, H, calle);

  cara(ctx, 'e', -m, -m, m, 0, G, gris); cara(ctx, 'e', -m, -m, m, G, H, alPatio);
  cara(ctx, 'o', m, -m, m, 0, G, gris); cara(ctx, 'o', m, -m, m, G, H, alPatio);
  cara(ctx, 's', -m, -m, m, 0, G, gris); cara(ctx, 's', -m, -m, m, G, H, alPatio);
  cara(ctx, 'n', m, -m, m, hz, G, gris); cara(ctx, 'n', m, -m, m, G, H, alPatio);

  // Pretil: borde de la calle y borde del patio
  const claro = pared(0xe6d3a8);
  pretil(ctx, { x0: R.x0, x1: R.xAla, z0: R.z0, z1: R.z1 }, H, claro, { alto: 0.35, lados: 'nso' });
  pretil(ctx, { x0: R.xAla, x1: R.x1, z0: R.z0, z1: R.zAla }, H, claro, { alto: 0.35 });
  pretil(ctx, { x0: -m - 0.25, x1: m, z0: -m - 0.25, z1: m + 0.25 }, H, claro, { alto: 0.35, lados: 'nso' });

  azoteaResidencia(ctx, H);
  entrada(ctx, R, q);
}

function azoteaResidencia(ctx, H) {
  // Claraboya larga del ala este
  const vidrio = mat(0x8fa3ad, { metalness: 0.5, roughness: 0.25 }), hierro = mat(0x9a9c9c, { superficie: 'hierro' });
  const z0 = -11, z1 = 13, x = 18.5;
  const prisma = new THREE.CylinderGeometry(1.15, 1.15, z1 - z0, 3, 1).rotateX(Math.PI / 2);
  ctx.add(mesh(prisma, vidrio, { x, y: H + 0.55, z: (z0 + z1) / 2, rz: Math.PI }));
  for (let z = z0; z <= z1; z += 1.2) ctx.add(mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.07, 3).rotateX(Math.PI / 2), hierro, { x, y: H + 0.55, z, rz: Math.PI }));
  tejado(ctx.physics, { x, z: (z0 + z1) / 2, w: 2, d: z1 - z0 }, H, 1.7, 8, 'roof-edge', { cierra: 'x', resto: 'skylight' });

  // Casetones de escalera, con cubierta de teja
  const teja = mat(0xc4714f, { flatShading: true, superficie: 'teja' }), muro = pared(0xeac987);
  for (const [cx, cz, w, d] of [[-6.3, 14.4, 4.6, 3.6], [15.6, -13.4, 4, 2.6], [-10, -5.5, 2.6, 2.6]]) {
    const r = { x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 };
    caja(ctx, r, H, H + 2.4, muro, 'roof');
    ctx.add(mesh(new THREE.ConeGeometry(0.7072, 0.7, 4).rotateY(Math.PI / 4).scale(w + 0.5, 1, d + 0.5), teja, { x: cx, y: H + 2.75, z: cz }));
    tejado(ctx.physics, { x: cx, z: cz, w: w + 0.5, d: d + 0.5 }, H + 2.4, 0.7, 5, 'roof', { resto: 'teja' });
  }
  for (const [x2, z2] of [[12, -8], [12, -5.8], [12, 6], [12, 8.2]]) aire(ctx, x2, H, z2, 1.6, 1.4);
  // Tubos de ventilación
  for (const [x2, z2] of [[-15, -11], [-13, 2], [-15.5, 9], [-4, -12], [3, -13], [4, 12], [23, -8], [23.5, 3], [22, 15], [15, 18]]) {
    ctx.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.8, 8), mat(0x6b5a50, { superficie: 'arcilla' }), { x: x2, y: H + 0.4, z: z2 }));
    ctx.add(mesh(new THREE.ConeGeometry(0.26, 0.2, 8), mat(0x6b5a50, { superficie: 'arcilla' }), { x: x2, y: H + 0.88, z: z2 }));
    ctx.physics.addCyl(x2, z2, 0.2, H, H + 0.9, 'chimney');
  }
}

function entrada(ctx, R, q) {
  const z = R.z1;
  // Marquesina, rótulo y hojas de cristal abiertas
  caja(ctx, { x0: -2.6, x1: 2.6, z0: z, z1: z + 1.3 }, 3.15, 3.35, mat(0xf4f1ea, { superficie: 'estuco' }), 'awning');
  rotulo(ctx, 'RESIDENCIA DE ESTUDIANTES', 's', 0, 3.75, z + 0.04, 6, 0.55, { fondo: '#2b3440' });
  const vidrio = mat(0xbfd6e0, { transparent: true, opacity: 0.35, roughness: 0.1 });
  for (const s of [-1, 1]) ctx.add(box(0.05, 2.5, 1, vidrio, { x: s * (q - 0.04), y: 1.25, z: z - 0.6 }));
  // Timbre
  ctx.add(box(0.34, 0.5, 0.08, mat(0x8f9498, { metalness: 0.7, roughness: 0.3 }), { x: q + 0.6, y: 1.25, z: z + 0.04 }));
  ctx.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), mat(0xd8452e, { emissive: 0x801808 }), { x: q + 0.6, y: 1.25, z: z + 0.1 }));
  caja(ctx, { x0: q + 0.35, x1: q + 0.85, z0: z, z1: z + 0.35 }, 0.78, 0.86, mat(0xb8b2a6, { superficie: 'piedra' }), 'ledge');
  ctx.interactable({
    id: 'timbre', label: 'Llamar al timbre', pos: { x: q + 0.6, y: 0.9, z: z + 0.3 }, radius: 1.3, next: 0,
    action(game) {
      if (game.time < this.next) return;
      this.next = game.time + 6;
      game.audio?.timbre?.(this.pos);
      game.events.emit('timbre', { pos: this.pos });
    },
  });
}
