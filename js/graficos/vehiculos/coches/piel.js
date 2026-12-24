// Piel de los coches: lunas, juntas de puerta, faros, pilotos, parrilla y polvo se
// dibujan en metros sobre cuatro vistas (lado, planta, frente y zaga) de un atlas.
// Tres lienzos: color · R pintura, G rugosidad, B metal · R relieve, G luz blanca, B luz roja.
import { seeded, lerp } from '../../../core/utils.js';
import { texturaCanvas } from '../paleta.js';
import { ARCO, EJE } from './datos.js';
import { alturaEn } from './forma.js';

const W = 5.12, H = 2.56;
const VISTAS = { lado: [1, -1, 2.1, 1.52, [0, 0, 4.19, 1.45]], planta: [1, 1, 2.1, 1.47, [0, 1.46, 4.19, 1.1]], frente: [1, -1, 4.2, 1.25, [4.195, 0, 0.93, 1.235]], zaga: [1, -1, 4.2, 2.69, [4.195, 1.24, 0.93, 1.32]] };

/** Coordenadas de textura de un punto de la carrocería según la vista. */
export function uvDe(vista, [x, y, z]) {
  const [, sy, ox, oy] = VISTAS[vista], a = vista === 'lado' || vista === 'planta' ? z : Math.abs(x), b = vista === 'planta' ? Math.abs(x) : y;
  return [(ox + a) / W, 1 - (oy + sy * b) / H];
}
export const UV_PINTURA = [(2.1 + 1.45) / W, 1 - (1.47 + 0.25) / H];

const VIDRIO = { c: '#10161a', m: 0, r: 0.04, metal: 0.1, h: 0.46 };
const GOMA = { c: '#0b0c0d', m: 0, r: 0.45, metal: 0, h: 0.4 };
const PLASTICO = { c: '#1f2123', m: 0, r: 0.72, metal: 0, h: 0.46 };
const JUNTA = { c: '#060606', m: 0, r: 0.9, metal: 0, h: 0.0 };
const CROMO = { c: '#cfd2d4', m: 0, r: 0.16, metal: 1, h: 0.62 };

export function pintarPiel(S, poli, ancho) {
  const lienzos = [1, 0.5, 1].map((k) => { const c = document.createElement('canvas'); c.width = ancho * k; c.height = ancho * k / 2; return c; });
  const gs = lienzos.map((c) => c.getContext('2d'));
  const estilo = (o) => [o.c, `rgb(${(o.m ?? 0) * 255 | 0},${o.r * 255 | 0},${o.metal * 255 | 0})`, `rgb(${o.h * 255 | 0},${(o.lf || 0) * 255 | 0},${(o.lt || 0) * 255 | 0})`];
  const T = {
    vista(n, fn) {
      const [sx, sy, ox, oy, r] = VISTAS[n];
      gs.forEach((g, i) => { const e = lienzos[i].width / W; g.save(); g.beginPath(); g.rect(r[0] * e, r[1] * e, r[2] * e, r[3] * e); g.clip(); g.setTransform(sx * e, 0, 0, sy * e, ox * e, oy * e); g.lineJoin = g.lineCap = 'round'; });
      fn(); gs.forEach((g) => g.restore());
    },
    llena(p, o, borde = 0) { const s = estilo(o); gs.forEach((g, i) => { g.fillStyle = g.strokeStyle = s[i]; g.fill(p); if (borde) { g.lineWidth = borde; g.stroke(p); } }); },
    traza(p, o, w) { const s = estilo(o); gs.forEach((g, i) => { g.strokeStyle = s[i]; g.lineWidth = w; g.stroke(p); }); },
    recorta(p, fn) { gs.forEach((g) => { g.save(); g.clip(p); }); fn(); gs.forEach((g) => g.restore()); },
    color: gs[0],
  };
  const base = estilo({ c: '#ffffff', m: 1, r: 0.4, metal: 0.25, h: 0.5 });
  gs.forEach((g, i) => { g.fillStyle = base[i]; g.fillRect(0, 0, g.canvas.width, g.canvas.height); });
  T.vista('lado', () => lado(T, S, poli));
  T.vista('planta', () => planta(T, S));
  T.vista('frente', () => frente(T, S));
  T.vista('zaga', () => zaga(T, S));
  polvo(gs, lienzos, S);
  return lienzos.map((c, i) => texturaCanvas(c, { srgb: i === 0, repetir: false, aniso: i ? 4 : 12 }));
}

const poligono = (pts) => { const p = new Path2D(); pts.forEach(([a, b], i) => (i ? p.lineTo(a, b) : p.moveTo(a, b))); p.closePath(); return p; };
const linea = (pts) => { const p = new Path2D(); pts.forEach(([a, b], i) => (i ? p.lineTo(a, b) : p.moveTo(a, b))); return p; };
const curva = (pts) => { const p = new Path2D(); p.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) p.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); p.lineTo(...pts.at(-1)); return p; };
const rect = (a, b, c, d) => poligono([[a, b], [c, b], [c, d], [a, d]]);
const elipse = (x, y, a, b = a) => { const p = new Path2D(); p.ellipse(x, y, a, b, 0, 0, 7); return p; };

function vidrio(T, p, degradado, dentro) {
  T.llena(p, GOMA, 0.028); T.llena(p, VIDRIO);
  T.recorta(p, () => {
    const g = T.color, [x0, y0, x1, y1] = degradado, d = g.createLinearGradient(x0, y0, x1, y1);
    d.addColorStop(0, 'rgba(70,88,96,.5)'); d.addColorStop(0.55, 'rgba(24,31,35,.4)'); d.addColorStop(1, 'rgba(4,6,8,.5)');
    g.fillStyle = d; g.fill(p);
    dentro?.(g);
  });
}

function lado(T, S, poli) {
  const cint = (z) => lerp(S.cintura[0], S.cintura[1], Math.max(0, Math.min(1, (1.1 - z) / 2.6))) + 0.03;
  // Bajos de plástico
  T.llena(rect(-2.1, 0, 2.1, S.plastico), PLASTICO); T.traza(linea([[-2.1, S.plastico], [2.1, S.plastico]]), JUNTA, 0.006);
  if (S.plastico > 0.35) for (const s of [-1, 1]) T.llena(elipse(s * EJE, 0.33, ARCO + 0.065), PLASTICO);
  // Ventanillas: siguen la línea del techo
  const [za, zb] = S.vent, arriba = [], N = 44;
  for (let i = 0; i <= N; i++) { const z = lerp(za, zb, i / N), y = Math.min(alturaEn(poli, z + 0.11) - 0.13, alturaEn(poli, z - 0.12) - 0.13, alturaEn(poli, z) - 0.115); if (y > cint(z) + 0.012) arriba.push([z, y]); }
  const abajo = arriba.map(([z]) => [z, cint(z)]).reverse(), hueco = poligono([...arriba, ...abajo]);
  vidrio(T, hueco, [0, 1.35, 0, 0.95], (g) => {
    g.fillStyle = 'rgba(8,10,11,.75)';
    for (const z of [0.28, -0.72]) {                                   // respaldos y reposacabezas, apenas visibles
      g.beginPath(); g.ellipse(z, 0.99, 0.13, 0.17, 0.2, 0, 7); g.fill();
      g.beginPath(); g.ellipse(z - 0.06, 1.2, 0.06, 0.065, 0.2, 0, 7); g.fill();
    }
    g.beginPath(); g.ellipse(0.78, 0.99, 0.02, 0.13, 0.5, 0, 7); g.fill();
  });
  T.recorta(hueco, () => { for (const z of S.montantes) T.llena(poligono([[z + 0.045, 0.9], [z - 0.05, 0.9], [z - 0.075, 1.5], [z + 0.0, 1.5]]), { ...GOMA, r: 0.12, h: 0.5 }); });
  T.traza(linea(abajo), S.cromado ? CROMO : { ...GOMA, h: 0.55 }, 0.013);
  // Juntas de puertas
  const [z1, ...otras] = S.puertas, bajo = S.plastico + 0.035, tope = (z) => Math.min(alturaEn(poli, z) - 0.07, 1.4);
  T.traza(curva([[z1 + 0.05, cint(z1) + 0.02], [z1 - 0.02, 0.75], [z1 - 0.1, 0.45], [z1 - 0.14, bajo + 0.02], [z1 - 0.22, bajo]]), JUNTA, 0.007);
  let ant = z1 - 0.2;
  otras.forEach((z, i) => {
    const ultima = i === otras.length - 1, atras = ultima && z < -0.6;
    const caida = atras ? [[z - 0.1, tope(z)], [z - 0.12, cint(z)], [z - 0.02, 0.78], [z + 0.12, 0.72], [z + 0.22, 0.52], [z + 0.24, bajo]] : [[z - 0.06, tope(z)], [z - 0.02, cint(z)], [z, 0.6], [z + 0.005, bajo]];
    T.traza(curva(caida), JUNTA, 0.007); T.traza(linea([[ant, bajo], [caida.at(-1)[0], bajo]]), JUNTA, 0.007); ant = z;
    // hueco del tirador
    T.llena(elipse(z + 0.17 - (atras ? 0.02 : 0), cint(z) - 0.115, 0.07, 0.022), { c: '#5a5a5a', m: 1, r: 0.4, metal: 0.2, h: 0.18 });
  });
  // Nervio del costado, aletas y tapa del depósito
  T.traza(linea([[1.62, 0.745], [-1.72, 0.8]]), { c: '#ffffff', m: 1, r: 0.4, metal: 0.25, h: 0.75 }, 0.012);
  T.traza(linea([[1.62, 0.733], [-1.72, 0.788]]), { c: '#b9b9b9', m: 1, r: 0.4, metal: 0.25, h: 0.3 }, 0.012);
  T.traza(curva([[1.6, 0.86], [1.63, 0.74], [1.68, 0.62], [1.67, 0.5]]), JUNTA, 0.006);
  T.traza(curva([[-1.68, 0.92], [-1.7, 0.78], [-1.66, 0.62], [-1.68, 0.5]]), JUNTA, 0.006);
  T.traza(rect(-1.42, 0.8, -1.56, 0.93), JUNTA, 0.005);
  T.llena(rect(1.03, 0.7, 1.09, 0.72), { c: '#d9761a', m: 0, r: 0.15, metal: 0, h: 0.6 });
  // Vueltas de faros y pilotos al costado
  if (S.faro !== 'redondo') faroPieza(T, poligono([[2.1, 0.64], [2.1, 0.78], [1.7, 0.8], [1.66, 0.77], [1.78, 0.68]]));
  pilotoPieza(T, poligono([[-2.1, 0.67], [-2.1, 0.95], [-1.78, 0.93], [-1.7, 0.86], [-1.8, 0.7]]));
  T.traza(elipse(EJE, 0.33, ARCO), GOMA, 0.02); T.traza(elipse(-EJE, 0.33, ARCO), GOMA, 0.02);
}

function planta(T, S) {
  // Capó, luna con su banda negra, techo
  const [zb, zt] = S.luna;
  T.traza(curva([[S.capo, 0], [S.capo - 0.01, 0.45], [S.capo - 0.06, 0.68], [S.capo + 0.05, 0.71], [1.6, 0.69], [1.78, 0.62], [1.86, 0.4], [1.88, 0]]), JUNTA, 0.007);
  T.traza(curva([[S.capo + 0.05, 0.42], [1.5, 0.46], [1.8, 0.4]]), { c: '#fff', m: 1, r: 0.4, metal: 0.25, h: 0.66 }, 0.02);
  T.llena(poligono([[zb - 0.02, 0], [zb - 0.05, 0.35], [zb - 0.12, 0.66], [zb + 0.06, 0.66], [S.capo, 0.4], [S.capo, 0]]), PLASTICO);
  const luna = new Path2D(); luna.moveTo(zb, -0.1); luna.lineTo(zb, 0); luna.quadraticCurveTo(zb - 0.01, 0.45, zb - 0.1, 0.655); luna.lineTo(zt - 0.06, 0.53); luna.quadraticCurveTo(zt, 0.3, zt, 0); luna.lineTo(zt, -0.1); luna.closePath();
  T.llena(luna, GOMA, 0.03);
  T.recorta(luna, () => {
    T.llena(luna, { ...VIDRIO, c: '#0a0c0d' });
    const g = T.color, d = g.createLinearGradient(zb, 0, zt, 0); d.addColorStop(0, '#0c1012'); d.addColorStop(0.18, '#1c2529'); d.addColorStop(0.75, '#141b1f'); d.addColorStop(1, '#07090a');
    g.fillStyle = d; g.fillRect(zt + 0.03, -0.1, zb - zt - 0.08, 0.66);
    g.fillStyle = 'rgba(5,6,7,.7)'; g.beginPath(); g.ellipse(zb - 0.2, 0.34, 0.05, 0.16, 0, 0, 7); g.fill();       // volante
    g.fillStyle = '#0a0a0b'; g.fillRect(zt + 0.02, -0.1, 0.1, 0.17);                                                // retrovisor
  });
  T.traza(linea([[zt - 0.12, 0.5], [-1.45, 0.47]]), JUNTA, 0.012);
  if (S.techoSolar) { const p = rect(zt - 0.2, -0.1, -0.75, 0.4); T.llena(p, GOMA, 0.02); T.llena(p, VIDRIO); }
  if (S.barras) T.traza(linea([[0.2, 0.555], [-1.4, 0.53]]), PLASTICO, 0.03);
}

function faroPieza(T, p, lentes = []) {
  T.llena(p, { ...GOMA, h: 0.35 }, 0.012);
  T.recorta(p, () => {
    T.llena(p, { c: '#4a4f54', m: 0, r: 0.08, metal: 0.4, h: 0.5 });
    const g = T.color; g.strokeStyle = 'rgba(190,200,205,.35)'; g.lineWidth = 0.004;
    for (let i = 0; i < 60; i++) { g.beginPath(); g.moveTo(-0.1 + i * 0.045, 0.5); g.lineTo(-0.06 + i * 0.045, 1); g.stroke(); }
    for (const [x, y, r] of lentes) {
      T.llena(elipse(x, y, r), { ...CROMO, h: 0.5 }); T.llena(elipse(x, y, r * 0.82), { c: '#15181b', m: 0, r: 0.06, metal: 0.3, h: 0.35 });
      T.llena(elipse(x, y, r * 0.6), { c: '#dfe8ee', m: 0, r: 0.05, metal: 0.2, h: 0.6, lf: 0.75 }); T.llena(elipse(x - r * 0.15, y + r * 0.15, r * 0.28), { c: '#ffffff', m: 0, r: 0.05, metal: 0, h: 0.7, lf: 1 });
    }
  });
}

function pilotoPieza(T, p) {
  T.llena(p, GOMA, 0.012);
  T.recorta(p, () => {
    T.llena(p, { c: '#7d0d0c', m: 0, r: 0.07, metal: 0, h: 0.52, lt: 0.55 });
    T.llena(rect(-2.2, 0.79, 2.2, 0.835), { c: '#c9c3bd', m: 0, r: 0.1, metal: 0.1, h: 0.45 });
    T.llena(rect(-2.2, 0.765, 2.2, 0.79), { c: '#c0641a', m: 0, r: 0.1, metal: 0, h: 0.45 });
    const g = T.color; g.strokeStyle = 'rgba(255,120,100,.25)'; g.lineWidth = 0.003;
    for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo(-2.2, 0.66 + i * 0.012); g.lineTo(2.2, 0.66 + i * 0.012); g.stroke(); }
    T.traza(p, { c: '#ff2a1e', m: 0, r: 0.1, metal: 0, h: 0.6, lt: 1 }, 0.03);
  });
}

function rejilla(T, p, y0, y1, paso) {
  T.llena(p, GOMA, 0.02);
  T.recorta(p, () => { T.llena(p, { ...JUNTA, h: 0.05 }); for (let y = y0; y < y1; y += paso) T.traza(linea([[-1, y], [1, y]]), { ...PLASTICO, h: 0.5 }, paso * 0.32); for (let x = 0; x < 0.9; x += paso * 2.4) T.traza(linea([[x, y0], [x, y1]]), { ...PLASTICO, h: 0.42 }, paso * 0.22); });
}

function frente(T, S) {
  const alto = S.faro === 'alto' ? 0.06 : 0;
  T.llena(rect(-0.1, 0, 0.95, S.plastico + 0.02), PLASTICO);
  T.traza(curva([[0, 0.79 + alto], [0.35, 0.79 + alto], [0.62, 0.83 + alto], [0.9, 0.86 + alto]]), JUNTA, 0.007);
  // toma de aire inferior y antinieblas
  rejilla(T, poligono([[-0.1, 0.3], [0.44, 0.3], [0.5, 0.36], [0.43, 0.47], [-0.1, 0.47]]), 0.3, 0.48, 0.026);
  T.llena(poligono([[0.55, 0.33], [0.73, 0.36], [0.72, 0.47], [0.58, 0.45]]), PLASTICO, 0.02);
  T.llena(elipse(0.645, 0.405, 0.037), { c: '#cfd8dc', m: 0, r: 0.08, metal: 0.3, h: 0.3, lf: 0.25 }); T.traza(elipse(0.645, 0.405, 0.04), CROMO, 0.006);
  if (S.faro === 'redondo') {
    rejilla(T, poligono([[-0.1, 0.64], [0.36, 0.64], [0.4, 0.69], [-0.1, 0.7]]), 0.64, 0.7, 0.02);
    faroPieza(T, elipse(0.585, 0.71, 0.135, 0.112), [[0.575, 0.71, 0.078]]);
    T.traza(elipse(0.585, 0.71, 0.12, 0.098), { c: '#f3f7f9', m: 0, r: 0.1, metal: 0, h: 0.6, lf: 1 }, 0.011);
  } else {
    const a = alto, y = 0.64 + a;
    rejilla(T, poligono(S.faro === 'alto' ? [[-0.1, 0.55], [0.37, 0.55], [0.44, 0.78], [-0.1, 0.8]] : [[-0.1, 0.63], [0.4, 0.63], [0.42, 0.7], [-0.1, 0.715]]), 0.54, 0.82, 0.03);
    if (S.cromado) T.traza(linea([[-0.1, 0.715], [0.42, 0.7]]), CROMO, 0.012);
    faroPieza(T, poligono([[0.45, y + 0.005], [0.95, y + 0.02], [0.95, y + 0.17], [0.72, y + 0.145], [0.43, y + 0.085]]), [[0.585, y + 0.065, 0.045], [0.7, y + 0.08, 0.045]]);
    T.traza(curva([[0.455, y + 0.022], [0.62, y + 0.012], [0.8, y + 0.03], [0.93, y + 0.05]]), { c: '#f3f7f9', m: 0, r: 0.1, metal: 0, h: 0.6, lf: 1 }, 0.013);
  }
  T.llena(rect(-0.1, 0.485, 0.29, 0.61), { ...PLASTICO, h: 0.52 });
}

function zaga(T, S) {
  const [b, a] = S.trasera;
  T.llena(rect(-0.1, 0, 0.95, 0.4), PLASTICO); T.traza(linea([[-0.1, 0.4], [0.95, 0.4]]), JUNTA, 0.008);
  T.llena(rect(0.52, 0.42, 0.72, 0.45), { c: '#8d1310', m: 0, r: 0.1, metal: 0, h: 0.55, lt: 0.15 });
  const luneta = poligono([[-0.1, b], [0.6, b + 0.01], [0.63, b + 0.05], [0.55, a - 0.03], [0.5, a], [-0.1, a + 0.01]]);
  vidrio(T, luneta, [0, a, 0, b], (g) => { g.strokeStyle = 'rgba(120,70,40,.35)'; g.lineWidth = 0.0025; for (let y = b + 0.05; y < a - 0.03; y += 0.028) { g.beginPath(); g.moveTo(-0.1, y); g.lineTo(0.55, y); g.stroke(); } g.fillStyle = 'rgba(4,5,6,.4)'; g.beginPath(); g.roundRect(0.27, b - 0.05, 0.2, 0.17, 0.05); g.fill(); });
  T.traza(curva([[0.0, 1.45], [0.58, 1.42], [0.7, 1.05], [0.62, 0.93], [0.6, 0.7], [0.57, 0.56], [0, 0.55]]), JUNTA, 0.008);
  pilotoPieza(T, poligono([[0.63, 0.67], [0.95, 0.66], [0.95, 0.96], [0.68, 0.95]]));
  T.llena(poligono([[-0.1, 0.68], [0.31, 0.68], [0.34, 0.82], [-0.1, 0.83]]), { c: '#d5d5d5', m: 1, r: 0.4, metal: 0.25, h: 0.3 }, 0.02);
  T.llena(rect(-0.1, 0.83, 0.3, 0.852), S.cromado ? CROMO : PLASTICO);
}

// Polvo y salpicaduras en los bajos, algo de velo general
function polvo(gs, lienzos, S) {
  const r = seeded(17), [gc, gm] = gs, e = lienzos[0].width / W, e2 = lienzos[1].width / W;
  for (const [x0, w, yb, yt] of [[0, 4.19, 1.45, 0.75], [4.2, 0.92, 1.2, 0.62], [4.2, 0.92, 2.56, 1.9]]) {
    for (const [g, k, col] of [[gc, e, '112,100,84'], [gm, e2, '90,190,0']]) {
      const d = g.createLinearGradient(0, yb * k, 0, yt * k); d.addColorStop(0, `rgba(${col},.55)`); d.addColorStop(0.35, `rgba(${col},.2)`); d.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = d; g.fillRect(x0 * k, yt * k, w * k, (yb - yt) * k);
    }
    for (let i = 0; i < 1500; i++) {
      const x = x0 + r() * w, y = yb - (r() ** 2.6) * (yb - yt), s = 0.0008 + r() ** 3 * 0.0034;
      gc.fillStyle = `rgba(96,84,70,${0.06 + r() * 0.22})`; gc.beginPath(); gc.ellipse(x * e, y * e, s * e, s * e * (1 + r() * 2), 0, 0, 7); gc.fill();
    }
  }
}
