// Azoteas y terraza: climatizadoras, conductos, placas solares, pérgolas y columpios.
// Lo que no se repite va como malla suelta: World lo fusiona por material.
import * as THREE from 'three';
import { mesh } from '../../core/utils.js';
import { pinta, unir } from './paleta.js';
import { matriz } from './instancias.js';
import { caja, cilindro, barra, torno, tubo, uvMetros } from './geometria.js';

const AIRE = { w: 2, h: 0.9, d: 1.5 };         // medidas del modelo; cada copia se escala

export function tiposAzotea(paleta) {
  return [['aire', { radio: 1.6, niveles: [{ hasta: 20, partes: [{ geo: aire(), mat: paleta }] }, { hasta: 200, partes: [{ geo: aire(true), mat: paleta }] }] }]];
}

function aire(lejos = false) {
  const { w, h, d } = AIRE, l = [], p = (g, c) => l.push(pinta(g, c));
  if (lejos) { p(new THREE.BoxGeometry(w - 0.06, h - 0.1, d - 0.06).translate(0, h / 2 + 0.03, 0), 'chapaBlanca'); p(new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2).translate(0, h + 0.005, 0), 'hueco'); return unir(l); }
  // armazón: base, montantes, tapa con agujero para el ventilador
  for (const z of [-0.5, 0.5]) p(caja(w, 0.08, 0.1, 0, 0.04, z), 'galvanizado');
  for (const x of [-1, 1]) for (const z of [-1, 1]) p(caja(0.08, h - 0.1, 0.08, x * (w / 2 - 0.045), h / 2 + 0.02, z * (d / 2 - 0.045)), 'chapaBlanca');
  p(caja(w - 0.12, 0.05, d - 0.12, 0, 0.12, 0), 'chapa'); p(caja(w - 0.2, h - 0.24, d - 0.2, 0, h / 2, 0), 'hueco');
  const tapa = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector2(a * (w / 2 - 0.005), b * (d / 2 - 0.005)))), ag = new THREE.Path(); ag.absarc(0, 0, 0.53, 0, Math.PI * 2, true); tapa.holes.push(ag);
  p(new THREE.ExtrudeGeometry(tapa, { depth: 0.045, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 20 }).rotateX(-Math.PI / 2).translate(0, h - 0.095, 0), 'chapaBlanca');
  // lamas de los costados y panel de registro
  for (let i = 0; i < 13; i++) { const y = 0.19 + i * 0.05; for (const s of [-1, 1]) { p(new THREE.BoxGeometry(w - 0.17, 0.006, 0.06).rotateX(s * 0.6).translate(0, y, s * (d / 2 - 0.045)), 'chapa'); if (s > 0) p(new THREE.BoxGeometry(0.06, 0.006, d - 0.17).rotateZ(-0.6).translate(w / 2 - 0.045, y, 0), 'chapa'); } }
  p(caja(0.02, h - 0.24, d - 0.18, -w / 2 + 0.03, h / 2, 0, 0.006), 'chapaBlanca'); p(caja(0.02, 0.1, 0.03, -w / 2 + 0.015, 0.5, 0.45, 0.006), 'negro');
  // boca, aspas y rejilla
  p(new THREE.CylinderGeometry(0.54, 0.53, 0.09, 36, 1, true).translate(0, h - 0.045, 0), 'chapaBlanca');
  p(new THREE.CircleGeometry(0.52, 28).rotateX(-Math.PI / 2).translate(0, h - 0.17, 0), 'hueco');
  for (let i = 0; i < 5; i++) p(new THREE.PlaneGeometry(0.4, 0.24, 3, 1).rotateX(-Math.PI / 2 + 0.45).translate(0.3, h - 0.1, 0).rotateY(i / 5 * Math.PI * 2), 'rejilla');
  p(cilindro(0.11, 0.1, 0.06, 0, h - 0.055, 0, 18), 'rejilla');
  for (let i = 1; i <= 7; i++) p(new THREE.TorusGeometry(0.075 * i, 0.0045, 4, 14 + i * 4).rotateX(Math.PI / 2).translate(0, h - 0.004 - 0.003 * i, 0), 'rejilla');
  for (let i = 0; i < 4; i++) p(new THREE.BoxGeometry(1.06, 0.007, 0.01).translate(0, h - 0.014, 0).rotateY(i * Math.PI / 4), 'rejilla');
  for (const z of [0.2, 0.3]) p(tubo([[-w / 2 + 0.02, 0.35, z], [-w / 2 - 0.12, 0.34, z], [-w / 2 - 0.14, 0.1, z], [-w / 2 - 0.3, 0.035, z]], 0.018, 14, 6), z > 0.25 ? 'cobre' : 'negro');
  return unir(l);
}

export const FabricaAzotea = (gestor, { paleta, madera, solar, tela }) => {
  const pon = (ctx, l, mat, sitio = {}) => ctx.add(mesh(unir(l), mat, sitio));
  const lonaPergola = tela.clone(); lonaPergola.color.set(0xd2b48c); lonaPergola.onBeforeCompile = tela.onBeforeCompile; lonaPergola.customProgramCacheKey = tela.customProgramCacheKey;
  return {
    aire: (x, y, z, w, d) => gestor.poner('aire', matriz(x, y, z, 0, w / AIRE.w, 1, d / AIRE.d)),

    /** Armario de chapa con puertas y tornillería. */
    armario(ctx, x, y, z, w, h, d) {
      const l = [pinta(caja(w, h - 0.08, d, 0, h / 2 + 0.04, 0, 0.02), 'galvanizado'), pinta(caja(w - 0.1, 0.08, d - 0.1, 0, 0.04, 0), 'hierroViejo'), pinta(caja(w + 0.06, 0.04, d + 0.06, 0, h - 0.02, 0), 'galvanizado')];
      const n = Math.round(w / 0.7);
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = -w / 2 + (i + 0.5) * w / n; l.push(pinta(caja(w / n - 0.04, h - 0.26, 0.018, a, h / 2 + 0.03, s * (d / 2 + 0.006), 0.006), i % 3 === 1 ? 'chapa' : 'galvanizado'), pinta(caja(0.02, 0.1, 0.025, a + w / n * 0.38, h / 2, s * (d / 2 + 0.022), 0.006), 'negro')); if (i % 2) for (let k = 0; k < 5; k++) l.push(pinta(caja(w / n - 0.2, 0.012, 0.02, a, h * 0.68 + k * 0.035, s * (d / 2 + 0.018), 0.004), 'rejilla')); }
      pon(ctx, l, paleta, { x, y, z });
    },

    /** Conducto de ventilación con bridas. eje 'x' o 'z'. */
    conducto(ctx, x, y, z, largo, eje, w, h) {
      const l = [caja(largo, h, w, 0, 0, 0, 0.004)], n = Math.max(1, Math.round(largo / 1.2));
      for (let i = 0; i <= n; i++) l.push(caja(0.035, h + 0.05, w + 0.05, -largo / 2 + i * largo / n, 0, 0, 0.004));
      for (let i = 0; i < n; i++) l.push(caja(0.012, h + 0.008, w + 0.008, -largo / 2 + (i + 0.5) * largo / n, 0, 0, 0.003));
      const g = pinta(unir(l), 'galvanizado'); if (eje === 'z') g.rotateY(Math.PI / 2);
      const pies = []; for (const s of [-0.38, 0.38]) for (const t of [-1, 1]) pies.push(eje === 'x' ? cilindro(0.015, 0.015, 0.5, s * largo, -h / 2 - 0.2, t * w * 0.52, 6) : cilindro(0.015, 0.015, 0.5, t * w * 0.52, -h / 2 - 0.2, s * largo, 6));
      pon(ctx, [g, pinta(unir(pies), 'hierroViejo')], paleta, { x, y, z });
    },

    /** Fila de n placas a partir de x0 sobre la azotea. */
    placas(ctx, x0, n, z, H) {
      const cristal = [], marco = [];
      for (let i = 0; i < n; i++) {
        const x = x0 + (i + 0.5) * 1.1, gira = (g) => g.rotateX(0.35).translate(x, H + 0.555, z);
        cristal.push(gira(new THREE.PlaneGeometry(1.0, 1.84).rotateX(-Math.PI / 2).translate(0, 0.012, 0)));
        for (const s of [-1, 1]) marco.push(gira(caja(0.035, 0.04, 1.92, s * 0.515, 0, 0, 0.004)), gira(caja(1.0, 0.04, 0.035, 0, 0, s * 0.94, 0.004)));
        marco.push(gira(new THREE.PlaneGeometry(1, 1.86).rotateX(Math.PI / 2).translate(0, -0.01, 0)));
      }
      const L = n * 1.1, c = x0 + L / 2;
      for (const s of [-0.55, 0.55]) marco.push(caja(L, 0.04, 0.04, c, H + 0.52 - s * 0.36, z + s, 0.004));
      for (let i = 0; i <= n; i += 2) { const x = x0 + i * 1.1; marco.push(barra([x, H, z - 0.62], [x, H + 0.75, z - 0.62], 0.018, 6), barra([x, H, z + 0.62], [x, H + 0.32, z + 0.62], 0.018, 6), barra([x, H + 0.03, z - 0.8], [x, H + 0.03, z + 0.8], 0.02, 6)); }
      pon(ctx, cristal, solar); pon(ctx, [pinta(unir(marco), 'aluminio')], paleta);
    },

    pergola(ctx, p) {
      const w = p.x1 - p.x0, d = p.z1 - p.z0, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, l = [], h = [];
      for (const x of [p.x0, p.x1]) {
        for (const z of [p.z0, p.z1]) {
          l.push(uvMetros(caja(0.16, 2.64, 0.16, x, 1.35, z, 0.012), 1.4, 'y'));
          h.push(caja(0.2, 0.12, 0.2, x, 0.06, z, 0.008)); for (const s of [-1, 1]) h.push(cilindro(0.012, 0.012, 0.02, x + s * 0.06, 0.13, z + 0.085, 6));
          const e = z === p.z0 ? 1 : -1; l.push(uvMetros(caja(0.08, 0.62, 0.08, 0, 0, 0, 0.008).rotateX(e * Math.PI / 4).translate(x, 2.42, z + e * 0.25), 1.4, 'z'));
        }
        l.push(uvMetros(caja(0.12, 0.2, d + 0.7, x, 2.73, cz, 0.012), 1.4, 'z'));
      }
      const n = Math.round(d / 0.95);
      for (let i = 0; i <= n; i++) l.push(uvMetros(caja(w + 0.6, 0.13, 0.06, cx, 2.85, p.z0 + i * d / n, 0.01), 1.4, 'x'));
      pon(ctx, l, madera); pon(ctx, [pinta(unir(h), 'hierro')], paleta);
      // la lona cuelga en ondas entre las vigas
      const geo = new THREE.PlaneGeometry(w - 0.16, d, 14, n * 12).rotateX(-Math.PI / 2), v = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < v.count; i++) {
        const u = (v.getZ(i) / d + 0.5) * n, f = u - Math.floor(u), borde = Math.abs(v.getX(i) / w) * 2;
        v.setY(i, -4 * f * (1 - f) * (0.21 + 0.03 * Math.sin(Math.floor(u) * 2.4)) + 0.012 * Math.sin(v.getX(i) * 5 + u * 4) - 0.02 * borde * borde * Math.sin(u * 9));
        uv.setXY(i, v.getX(i) * 0.7, v.getZ(i) * 0.7);
      }
      geo.computeVertexNormals();
      ctx.add(mesh(geo, lonaPergola, { x: cx, y: 2.93, z: cz }));
    },

    columpios(ctx, x, z, tx, tz) {
      const l = [], p = (g, c) => l.push(pinta(g, c));
      for (const s of [-1.65, 1.65]) {
        for (const e of [-1, 1]) { p(barra([x + s, 0, z + e * 0.92], [x + s, 2.36, z + e * 0.03], 0.04, 14), 'rojo'); p(cilindro(0.075, 0.075, 0.03, x + s, 0.015, z + e * 0.92, 14), 'hierroViejo'); }
        p(barra([x + s, 0.75, z - 0.63], [x + s, 0.75, z + 0.63], 0.025, 10), 'rojo'); p(new THREE.SphereGeometry(0.062, 14, 10).translate(x + s, 2.35, z), 'amarillo');
      }
      p(barra([x - 1.7, 2.35, z], [x + 1.7, 2.35, z], 0.045, 16), 'rojo');
      const eslabon = new THREE.TorusGeometry(0.0135, 0.0036, 3, 7).scale(1, 1.8, 1), cadena = [];
      for (const o of [-0.7, 0.7]) {
        const s = caja(0.5, 0.035, 0.2, 0, 0, 0, 0.014, 2), q = s.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + (q.getX(i) * 2) ** 2 * 0.05); s.computeVertexNormals();
        p(s.translate(x + o, 0.5, z), 'azul');
        for (const c of [-0.24, 0.24]) { for (let y = 0.57, k = 0; y < 2.29; y += 0.04, k++) cadena.push(eslabon.clone().rotateY(k % 2 ? Math.PI / 2 : 0).translate(x + o + c, y, z)); p(cilindro(0.03, 0.03, 0.05, x + o + c, 2.3, z, 10), 'hierroViejo'); }
      }
      p(unir(cadena), 'galvanizado');
      // tobogán: torre, escalera, tejadillo y rampa con bordes
      for (const a of [-0.55, 0.55]) for (const b of [-0.55, 0.55]) p(cilindro(0.045, 0.045, 2.9, tx + a, 1.45, tz + b, 14), 'rojo');
      p(caja(1.2, 0.07, 1.2, tx, 1.665, tz, 0.02), 'caucho');
      for (const s of [-1, 1]) { p(caja(0.03, 0.62, 1.0, tx + s * 0.55, 2.08, tz, 0.012), 'azul'); for (const b of [-0.3, 0, 0.3]) p(cilindro(0.09, 0.09, 0.04, 0, 0, 0, 20).rotateZ(Math.PI / 2).translate(tx + s * 0.55, 2.1, tz + b), 'amarillo'); p(caja(1.0, 1.5, 0.03, tx, 0.86, tz + s * 0.55, 0.012), s > 0 ? 'azul' : 'amarillo'); p(caja(0.03, 1.5, 1.0, tx + s * 0.55, 0.86, tz, 0.012), 'azul'); }
      for (const s of [-1, 1]) p(caja(0.82, 0.04, 1.5, 0, 0, 0, 0.015).rotateZ(s * 0.62).translate(tx - s * 0.36, 3.02, tz), 'verde');
      for (const s of [-0.25, 0.25]) p(barra([tx + s, 0, tz - 1.05], [tx + s, 1.95, tz - 0.58], 0.022, 10), 'galvanizado');
      for (let i = 1; i < 6; i++) p(barra([tx - 0.25, i * 0.29, tz - 1.05 + i * 0.07], [tx + 0.25, i * 0.29, tz - 1.05 + i * 0.07], 0.018, 8), 'galvanizado');
      const perfil = [[0.55, 1.71], [0.75, 1.68], [1.1, 1.45], [2.4, 0.55], [2.85, 0.3], [3.2, 0.21], [3.55, 0.2]].map(([a, y]) => new THREE.Vector3(tx, y, tz + a)), eje = new THREE.CatmullRomCurve3(perfil), N = 30, sec = [[-0.33, 0.17], [-0.3, 0.17], [-0.28, 0.03], [-0.2, 0], [0.2, 0], [0.28, 0.03], [0.3, 0.17], [0.33, 0.17]], pos = [], ix = [];
      for (let i = 0; i <= N; i++) { const c = eje.getPoint(i / N); for (const [a, b] of sec) pos.push(c.x + a, c.y + b, c.z); }
      for (let i = 0; i < N; i++) for (let k = 0; k < sec.length - 1; k++) { const a = i * sec.length + k, b = a + sec.length; ix.push(a, b, a + 1, a + 1, b, b + 1, a, a + 1, b, a + 1, b + 1, b); }
      const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); r.setIndex(ix);
      const rr = r.toNonIndexed(); rr.computeVertexNormals(); p(rr, 'amarillo');
      p(barra([tx, 0, tz + 2.0], [tx, 0.8, tz + 2.0], 0.03, 10), 'galvanizado');
      pon(ctx, l, paleta);
    },
  };
};
