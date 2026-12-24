// Residencia de mayores: bloque gris en L de 5 plantas con placas solares
// y la terraza con pérgolas, macetas y mesas pegada al patio.
import * as THREE from 'three';
import { mat, mesh, box } from '../../../core/utils.js';
import { roofTexture } from '../../textures.js';
import { LAYOUT } from '../../layout.js';
import { cafeTable } from '../cafe.js';
import { G } from '../../../graficos/registro.js';
import { bloque, caja, cara, pretil, fachada, rotulo, maceta, aire, pared } from './piezas.js';
import { rampa } from '../solidos.js';
import { ventana } from './residencia.js';

export function construirMayores(ctx) {
  const E = LAYOUT.edificios.mayores, H = E.alto, N = E.norte, S = E.este;
  const muro = fachada(ctx, {
    color: '#d5d6d6', ancho: 2.9, alto: 3.2, cols: 4, filas: 3, semilla: 61, estilo: 'mayores',
    dibujar(g, x, y, w, h, rnd) {
      // columnas de ventanas agrupadas de dos en dos por un marco más claro
      const par = Math.floor(x / w + 0.5) % 2;
      g.fillStyle = '#eceded'; g.fillRect(par ? x : x + w * 0.12, y, w * 0.88, h);
      g.fillStyle = '#aeb1b3'; g.fillRect(par ? x + w * 0.86 : x + w * 0.1, y, 4, h);
      return ventana(g, x, y, w, h, rnd, { aw: 0.52, ah: 0.52, marco: '#fafafa' });
    },
  });
  const liso = pared(G.fachadas ? 0xb9bcbd : 0xd5d6d6), zocalo = pared(0xb58f6c);
  const azotea = new THREE.MeshStandardMaterial({ map: roofTexture(), color: 0xb9babb, roughness: 0.95, userData: { superficie: 'grava' } });
  bloque(ctx, N, 0, H, { n: muro, s: muro, e: muro, o: liso }, azotea);
  bloque(ctx, S, 0, H, { s: liso, e: muro, o: muro }, azotea);
  cara(ctx, 'o', N.x0 - 0.03, N.z0, N.z1, 0, 3.4, zocalo);
  // Caja de escalera acristalada en el testero que da al aparcamiento
  if (G.fachadas) G.fachadas.acristalar(ctx, 'o', N.x0 - 0.05, -46, -42, 3.4, H - 1.2, 4, 7, '#e8eaea');
  else cara(ctx, 'o', N.x0 - 0.05, -46, -42, 3.4, H - 1.2, mat(0x58656e, { metalness: 0.5, roughness: 0.2 }));
  if (!G.fachadas) for (let y = 5; y < H - 1; y += 1.6) ctx.add(box(0.1, 0.1, 4, mat(0xf2f2f2), { x: N.x0 - 0.06, y, z: -44 }));

  const claro = pared(G.fachadas ? 0xc6c9ca : 0xe3e4e4);
  pretil(ctx, N, H, claro, { alto: 0.5, lados: 'no' });
  pretil(ctx, { ...N, x0: S.x0 }, H, claro, { alto: 0.5, lados: 'e' });
  pretil(ctx, { ...N, x1: S.x0 }, H, claro, { alto: 0.5, lados: 's' });
  pretil(ctx, S, H, claro, { alto: 0.5, lados: 'soe' });
  rotulo(ctx, 'RESIDENCIA DE MAYORES', 'e', N.x1 + 0.04, H - 0.9, -44, 9, 0.8, { color: '#44505a' });
  rotulo(ctx, 'RESIDENCIA DE MAYORES', 'n', 20, H - 0.9, N.z0 - 0.04, 9, 0.8, { color: '#44505a' });

  // Azotea: cuarto de máquinas, aires y placas solares
  caja(ctx, { x0: 6, x1: 13, z0: -47, z1: -41 }, H, H + 2.6, claro, 'roof');
  aire(ctx, 8, H + 2.6, -44, 1.8, 1.8); aire(ctx, 11, H + 2.6, -44, 1.8, 1.8);
  for (const [x0, x1, z] of [[-17, -8, -47.6], [-17, -8, -44.8], [-7, 4, -47.6], [-7, 4, -44.8], [-12, 0, -40.6], [16, 25, -46.5], [16, 25, -43.8], [15.5, 25.5, -32], [15.5, 25.5, -29], [15.5, 25.5, -25]]) placas(ctx, x0, x1, z, H);

  terraza(ctx);
}

function placas(ctx, x0, x1, z, H) {
  const panel = mat(0x1c2a4c, { metalness: 0.5, roughness: 0.25 }), marco = mat(0xc9ced4, { metalness: 0.6, roughness: 0.4 });
  const n = Math.floor((x1 - x0) / 1.1);
  if (G.vehiculos) G.vehiculos.iniciar(ctx.game).placas(ctx, x0, n, z, H);
  else for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * 1.1;
    ctx.add(box(1.06, 0.04, 1.9, marco, { x, y: H + 0.55, z, rx: 0.35 }));
    ctx.add(box(1.0, 0.04, 1.84, panel, { x, y: H + 0.562, z, rx: 0.35 }));
  }
  rampa(ctx.physics, { x0, x1: x0 + n * 1.1, z0: z - 0.9, z1: z + 0.9 }, H + 0.9, H + 0.25, 5, 'solar-panel', { base: H });
}

function terraza(ctx) {
  const T = LAYOUT.terraza;
  const madera = mat(0x6e3a26, { superficie: 'madera' }), lona = mat(0xcdb18c, { side: THREE.DoubleSide });
  const V = G.vehiculos?.iniciar(ctx.game);
  for (const p of LAYOUT.pergolas) {
    if (V) V.pergola(ctx, p);
    for (const x of [p.x0, p.x1]) for (const z of [p.z0, p.z1]) {
      if (!V) ctx.add(box(0.16, 2.7, 0.16, madera, { x, y: 1.35, z }));
      ctx.physics.addBoxAt(x, 0, z, 0.16, 2.7, 0.16, 'post');
    }
    ctx.physics.addBox(p.x0, 2.68, p.z0, p.x1, 2.8, p.z1, 'pergola');
    if (V) continue;
    for (const x of [p.x0, p.x1]) ctx.add(box(0.14, 0.18, p.z1 - p.z0 + 0.5, madera, { x, y: 2.72, z: (p.z0 + p.z1) / 2 }));
    // lona recogida en ondas
    const w = p.x1 - p.x0, d = p.z1 - p.z0, geo = new THREE.PlaneGeometry(w, d, 1, 48).rotateX(-Math.PI / 2), v = geo.attributes.position;
    for (let i = 0; i < v.count; i++) v.setY(i, Math.abs(Math.sin((v.getZ(i) / d) * Math.PI * 7)) * -0.22);
    geo.computeVertexNormals();
    ctx.add(mesh(geo, lona, { x: (p.x0 + p.x1) / 2, y: 2.9, z: (p.z0 + p.z1) / 2 }));
  }

  const TONOS = [0xf1e9d8, 0xcbbdd6, 0xf1e9d8, 0xcbbdd6];
  LAYOUT.mesasTerraza.forEach((t, i) => cafeTable(ctx, { ...t, model: { granny: true } }, i, { sombrilla: TONOS[i % TONOS.length] }));

  // Macetas por los bordes
  const tipos = ['arbusto', 'palma', 'arbusto', 'bola'];
  let k = 0;
  for (let x = T.x0 + 2; x < T.x1 - 1; x += 2.6) maceta(ctx, x, T.z0 + 0.8, tipos[k++ % 4], 1.1);
  for (let x = -11; x < T.x1 - 1; x += 3.1) maceta(ctx, x, T.z1 - 0.9, tipos[k++ % 4], 1);
  for (let z = -33; z < -20; z += 3) maceta(ctx, T.x1 - 0.8, z, tipos[k++ % 4], 1.1);
}
