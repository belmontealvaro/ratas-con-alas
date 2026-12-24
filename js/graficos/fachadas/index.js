// Fachadas realistas: muros de estuco fotográfico, ventanas con relieve y
// habitación falsa, balcones, rótulos con volumen y detalles de calle.
// Los builders llaman a cara(), estuco(), rotulo()…; World llama a terminar().
import * as THREE from 'three';
import { cargarTexturas } from './texturas.js';
import { hacerMuro } from './muro.js';
import { crearCristal } from './cristal.js';
import { crearPersiana } from './persiana.js';
import { crearPiezas } from './ventanas.js';
import { Obra } from './obra.js';
import { levantar } from './estilos.js';
import { fachadaLejana } from './lejana.js';
import { viviendas, bajos, medianeras } from './plaza.js';
import { cajones, rotuloEdificio } from './rotulos.js';

const GIRO = { s: 0, n: Math.PI, e: Math.PI / 2, o: -Math.PI / 2 };

function simple(opts) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...opts });
  m.userData.realista = true;
  return m;
}

export async function preparar(Q) {
  const tex = await cargarTexturas(Math.min(2048, Q.texturas || 1024)), ultra = Q.modelos > 1;
  const lisos = new Map(), muros = new Map();
  const mats = {
    cristal: crearCristal(), persiana: crearPersiana(),
    carpinteria: simple({ roughness: 0.42 }), forja: simple({ roughness: 0.55, metalness: 0.25 }), detalle: simple({ roughness: 0.6 }),
    muro(base) {
      if (!muros.has(base)) muros.set(base, hacerMuro(simple({ roughness: 1, shadowSide: THREE.DoubleSide }), tex, { base, vanos: true, desconcha: ultra }));
      return muros.get(base);
    },
  };
  const obra = new Obra(crearPiezas(), mats);
  let luces = null;      // anchors.windowMats del mundo
  const noche = (ctx, m) => { luces = ctx.anchors.windowMats ||= []; if (!luces.includes(m)) luces.push(m); };

  /** Matriz de una cara: origen abajo a la izquierda vista desde fuera, +z hacia fuera. */
  const base = (lado, p, a0, a1, y0) => {
    const a = lado === 's' || lado === 'o' ? a0 : a1, x = lado === 's' || lado === 'n';
    return new THREE.Matrix4().makeRotationY(GIRO[lado]).setPosition(x ? a : p, y0, x ? p : a);
  };

  return {
    /** Muro liso de un color, para cajas y pretiles normales (los fusiona World). */
    estuco(color, tipo = 'estuco', opts = {}) {
      const c = new THREE.Color(color), k = c.getHexString() + tipo + JSON.stringify(opts);
      if (!lisos.has(k)) lisos.set(k, hacerMuro(new THREE.MeshStandardMaterial({ color: c, roughness: 1, ...opts }), tex, { base: tipo }));
      return lisos.get(k);
    },
    /** Lo que devuelve fachada(): cercana si trae estilo, lejana si no. */
    fachada(ctx, o) {
      if (o.estilo) { noche(ctx, mats.cristal); return { isMaterial: true, userData: { estilo: o.estilo, zona: o.zona } }; }
      const m = fachadaLejana(tex, o.lejos);
      noche(ctx, m);
      return m;
    },
    cara(lado, p, a0, a1, y0, y1, { estilo, zona = estilo }) {
      obra.zona(zona);
      levantar(obra, base(lado, p, a0, a1, y0), estilo, a1 - a0, y1 - y0, y0);
    },
    /** Remate de piedra sobre un pretil; y: cara superior. */
    albardilla(r, y, g, lados) {
      obra.zona('general');
      const I = new THREE.Matrix4(), v = 0.03, m = obra.muro(), pon = (x0, x1, z0, z1) => m.caja(I, x1 - x0 + 2 * v, 0.05, z1 - z0 + 2 * v, (x0 + x1) / 2, y - 0.02, (z0 + z1) / 2, '#cfc8ba', 'eoabfd');
      if (lados.includes('n')) pon(r.x0, r.x1, r.z0, r.z0 + g);
      if (lados.includes('s')) pon(r.x0, r.x1, r.z1 - g, r.z1);
      if (lados.includes('o')) pon(r.x0, r.x0 + g, r.z0, r.z1);
      if (lados.includes('e')) pon(r.x1 - g, r.x1, r.z0, r.z1);
    },
    /** Muro cortina pegado a una cara (escaleras y entradas acristaladas). */
    acristalar(ctx, lado, p, a0, a1, y0, y1, nx, ny, color, opts) {
      noche(ctx, mats.cristal); obra.zona('general');
      obra.acristalar(base(lado, p, a0, a1, y0), 0, 0, a1 - a0, y1 - y0, nx, ny, color, { z: 0.02, clase: 2, ...opts });
    },
    puerta(lado, p, a, y, w, h, color, opts) { obra.zona('general'); obra.puerta(base(lado, p, a, a, y), 0, 0, w, h, color, opts); },
    detalle(fn) { obra.zona('general'); fn(obra, new THREE.Matrix4(), base); },
    rotulo(ctx, texto, lado, x, y, z, w, h, op) {
      obra.zona('general');
      const M = new THREE.Matrix4().makeRotationY(GIRO[lado]).setPosition(x, y, z), r = rotuloEdificio(obra, M, texto, w, h, op);
      noche(ctx, r.frente);
      for (const m of r.mallas) ctx.add(m);
    },
    lejana(ctx, o) { const m = fachadaLejana(tex, o); noche(ctx, m); return m; },
    /** Edificio de la plaza (solo lo visual; las colisiones las pone buildings.js). */
    edificioPlaza(ctx, parent, d) {
      noche(ctx, mats.cristal);
      parent.updateWorldMatrix(true, false);
      obra.zona('plaza' + Math.round(parent.rotation.y * 10));
      medianeras(obra, parent, d); viviendas(obra, parent, d); bajos(obra, parent, d);
    },
    /** World lo llama al final de build(), antes de fusionar. */
    terminar(world) {
      if (luces) cajones(obra, world.root, luces);
      obra.terminar(world.root);
    },
  };
}
