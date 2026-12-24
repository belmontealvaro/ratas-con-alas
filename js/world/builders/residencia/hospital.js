// El hospital: torre de bandas blancas y cristal oscuro (cada banda es una
// cornisa donde posarse), cuerpo bajo lleno de máquinas y entrada.
// La azotea hace el papel del campanario: ahí va el nido.
import * as THREE from 'three';
import { mat, mesh, box } from '../../../core/utils.js';
import { roofTexture } from '../../textures.js';
import { LAYOUT } from '../../layout.js';
import { G } from '../../../graficos/registro.js';
import { bloque, caja, pretil, fachada, rotulo, aire, pared } from './piezas.js';

const VUELO = 0.32;     // lo que sobresale cada banda
const BANDA = 1.55;     // alto de cada banda blanca

export function construirHospital(ctx) {
  const E = LAYOUT.edificios.hospital;
  const blanco = pared(0xeef0f2, { roughness: 0.7 }, 'panel'), oscuro = pared(0x2a303b, { roughness: 0.6 }, 'panel');
  const cristal = fachada(ctx, {
    color: '#252b35', ancho: 1.7, alto: E.planta, semilla: 71, estilo: 'torre', rugoso: 0.35,
    dibujar(g, x, y, w, h, rnd) {
      g.fillStyle = rnd() < 0.3 ? '#c9d0d6' : '#3d4958'; g.fillRect(x + 4, y + 4, w - 8, h - 8);
      g.fillStyle = 'rgba(170,200,225,.25)'; g.fillRect(x + 8, y + 8, w * 0.35, h - 16);
      return [x + 4, y + 4, w - 8, h - 8];
    },
  });
  const cinta = fachada(ctx, {
    color: '#eef0f2', ancho: 3.4, alto: 3.5, semilla: 72, estilo: 'cinta',
    dibujar(g, x, y, w, h) {
      g.fillStyle = '#2f3945'; g.fillRect(x + w * 0.06, y + h * 0.3, w * 0.88, h * 0.4);
      g.fillStyle = '#eef0f2'; g.fillRect(x + w * 0.49, y + h * 0.3, 4, h * 0.4);
      return [x + w * 0.06, y + h * 0.3, w * 0.88, h * 0.4];
    },
  });
  const gris = new THREE.MeshStandardMaterial({ map: roofTexture(), color: 0xcfcfcb, roughness: 0.95, userData: { superficie: 'grava' } });
  const rojo = new THREE.MeshStandardMaterial({ map: roofTexture(), color: 0xe08a70, roughness: 0.95, userData: { superficie: 'grava' } });

  // Zócalo y cuerpo bajo
  for (const r of [E.zocalo, E.bajo]) { bloque(ctx, r, 0, r.alto, cinta, gris); }
  pretil(ctx, E.zocalo, E.zocalo.alto, blanco, { alto: 0.8, lados: 'noe' });
  pretil(ctx, E.bajo, E.bajo.alto, blanco, { alto: 0.8, lados: 'soe' });

  // Torres
  const base = E.zocalo.alto, plantas = Math.floor((E.alto - base - 2.6) / E.planta);
  for (const t of E.torres) {
    bloque(ctx, t, base, E.alto, cristal, rojo);
    const v = { x0: t.x0 - VUELO, x1: t.x1 + VUELO, z0: t.z0 - VUELO, z1: t.z1 + VUELO };
    for (let p = 0; p < plantas; p++) {
      const y = base + 0.5 + p * E.planta;
      caja(ctx, v, y, y + BANDA, blanco, null);
      cornisa(ctx, t, v, y, y + BANDA);
    }
    // corona oscura y barandilla
    caja(ctx, { x0: t.x0 - 0.1, x1: t.x1 + 0.1, z0: t.z0 - 0.1, z1: t.z1 + 0.1 }, E.alto - 2.6, E.alto - 0.02, oscuro, null);
    pretil(ctx, t, E.alto, oscuro, { alto: 0.6 });
  }
  // Franja oscura vertical de los testeros
  const [, t2] = E.torres, zc = (t2.z0 + t2.z1) / 2;
  caja(ctx, { x0: t2.x1 + 0.1, x1: t2.x1 + VUELO + 0.12, z0: zc - 1.7, z1: zc + 1.7 }, base, E.alto - 2.6, oscuro, null);

  rotulo(ctx, 'HOSPITAL', 's', (t2.x0 + t2.x1) / 2, E.alto - 1.3, t2.z1 + 0.16, 11, 1.7);
  rotulo(ctx, 'HOSPITAL', 'e', t2.x1 + 0.16, E.alto - 1.3, zc, 10, 1.6);
  rotulo(ctx, 'URGENCIAS', 'n', -56, 5.6, E.zocalo.z0 - 0.05, 7, 0.9, { fondo: '#c0302b' });
  rotulo(ctx, 'HOSPITAL', 's', -56, 6.4, E.bajo.z1 + 0.05, 7, 0.8, { color: '#2a303b' });

  entrada(ctx, E, blanco);
  maquinas(ctx, E);
  azotea(ctx, E, oscuro);
}

// Solo el vuelo: el resto de la banda está dentro de la torre y ahí no se posa nadie
function cornisa(ctx, t, v, y0, y1) {
  const caja = (x0, z0, x1, z1) => ctx.physics.addBox(x0, y0, z0, x1, y1, z1, 'ledge');
  caja(v.x0, v.z0, v.x1, t.z0); caja(v.x0, t.z1, v.x1, v.z1);
  caja(v.x0, t.z0, t.x0, t.z1); caja(t.x1, t.z0, v.x1, t.z1);
}

function entrada(ctx, E, blanco) {
  const x = E.bajo.x1;
  caja(ctx, { x0: x, x1: x + 3.6, z0: -6, z1: 9 }, 3.3, 3.75, blanco, 'canopy');
  for (const z of [-5.5, 1.5, 8.5]) { ctx.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.3, 10), blanco, { x: x + 3.2, y: 1.65, z })); ctx.physics.addCyl(x + 3.2, z, 0.15, 0, 3.3, 'post'); }
  rotulo(ctx, 'ENTRADA PRINCIPAL', 'e', x + 3.63, 3.53, 1.5, 6, 0.4, { color: '#2a303b' });
  if (G.fachadas) G.fachadas.acristalar(ctx, 'e', x + 0.05, -0.5, 3.5, 0, 2.7, 4, 1, '#6d747b', { suelo: 1.35, encendidas: 1, semilla: 0.31, cortina: 0, tiradores: true });
  else ctx.add(box(0.06, 2.7, 4, mat(0x7f98a6, { metalness: 0.5, roughness: 0.15 }), { x: x + 0.05, y: 1.35, z: 1.5 }));
}

// El laberinto de conductos y climatizadoras de la azotea baja
function maquinas(ctx, E) {
  const b = E.bajo, H = b.alto, chapa = mat(0xc3c7c8, { metalness: 0.5, roughness: 0.45, superficie: 'hierro' }), tubo = mat(0xdadcdc, { metalness: 0.4, roughness: 0.5, superficie: 'hierro' });
  const V = G.vehiculos?.iniciar(ctx.game);
  for (let x = b.x0 + 3; x < b.x1 - 3; x += 4.2) for (let z = b.z0 + 3; z < b.z1 - 2; z += 3.6) {
    const r = ctx.rng();
    if (r < 0.4) aire(ctx, x, H, z, 2, 1.5);
    else if (r < 0.75 && V) { V.armario(ctx, x, H, z, 2.8, 1.1 + r, 1.6); ctx.physics.addBox(x - 1.4, H, z - 0.8, x + 1.4, H + 1.1 + r, z + 0.8, 'ac-unit'); }
    else if (r < 0.75) caja(ctx, { x0: x - 1.4, x1: x + 1.4, z0: z - 0.8, z1: z + 0.8 }, H, H + 1.1 + r, chapa, 'ac-unit');
    if (r > 0.3) { if (V) V.conducto(ctx, x + 1, H + 0.5, z + 1.5, 4.2, 'x', 0.4, 0.35); else ctx.add(box(4.2, 0.35, 0.4, tubo, { x: x + 1, y: H + 0.5, z: z + 1.5 })); ctx.physics.addBoxAt(x + 1, H, z + 1.5, 4.2, 0.68, 0.4, 'ac-unit'); }
  }
  for (const x of [-70, -60, -52]) { if (V) V.conducto(ctx, x, H + 0.95, 1.5, 20, 'z', 0.5, 0.45); else ctx.add(box(0.5, 0.45, 20, tubo, { x, y: H + 0.95, z: 1.5 })); ctx.physics.addBoxAt(x, H + 0.72, 1.5, 0.5, 0.46, 20, 'ac-unit'); }
}

function azotea(ctx, E, oscuro) {
  const H = E.alto, gris = mat(0x8a8782, { superficie: 'revoco' }), [t1, t2] = E.torres;
  caja(ctx, { x0: -74, x1: -66, z0: -31, z1: -23 }, H, H + 3, gris, 'roof');
  caja(ctx, { x0: -58, x1: -48, z0: -24, z1: -18 }, H, H + 3, gris, 'roof');
  aire(ctx, -56, H, -14, 2, 1.6); aire(ctx, -52, H, -14, 2, 1.6); aire(ctx, t1.x0 + 3, H, t1.z1 - 3, 2, 2);
  // Antena: el punto más alto del barrio
  const ax = -53, az = -21, top = H + 3 + 6;
  ctx.add(mesh(new THREE.CylinderGeometry(0.05, 0.09, 6, 7), oscuro, { x: ax, y: H + 6, z: az }));
  ctx.physics.addCyl(ax, az, 0.07, H + 3, top - 0.2, 'antenna-top');
  for (const [y, w] of [[top - 0.2, 1.3], [top - 1.2, 1.9], [top - 2.2, 1.3]]) {
    ctx.add(box(w, 0.06, 0.06, oscuro, { x: ax, y, z: az }));
    ctx.physics.addBoxAt(ax, y - 0.05, az, w, 0.08, 0.16, 'antenna-top', { solid: false });
  }
  ctx.add(mesh(new THREE.SphereGeometry(0.12, 10, 8), mat(0xff3b30, { emissive: 0xff2a1a, emissiveIntensity: 1.5 }), { x: ax, y: top + 0.1, z: az }));
  ctx.anchors.highestPoint = { x: ax, y: top, z: az };
  ctx.anchors.belfry = { x: t2.x1 - 3, y: H, z: t2.z1 - 4 };     // el nido va al lado (ver Nest.js)
}
