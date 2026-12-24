// Cómo se reparte cada fachada cercana. ancho/alto: módulo en metros; paño(obra, M, d)
// construye un módulo; remate(obra, M, d) lo que recorre toda la cara.
// d: { c, f, cols, filas, x, y, A, L, W, H, y0 } (y0: altura de la base de la cara).
const PERSIANAS = ['#ebe8df', '#ebe8df', '#e2dcca', '#d9d6cf', '#c9b48c'];
const elige = (r, l) => l[Math.floor(r() * l.length)];
const bajada = (r, p = 0.65) => (r() < p ? 0.12 + r() * r() * 0.88 : 0);

function conVentana(o, M, d, { tipo, w, h, cx = d.A / 2, alf, color, x0 = 0, x1 = d.A, aire = 0, base, ...op }) {
  const cy = d.y + alf + h / 2, X = d.x + cx;
  o.celda(M, d.x + x0, d.y, d.x + x1, d.y + d.L, color, { cx: X, cy, w, h }, base);
  o.ventana(M, tipo, X, cy, { suelo: alf + h / 2, persiana: bajada(o.rnd), color: elige(o.rnd, PERSIANAS), ...op });
  if (o.rnd() < aire) o.aire(M, X + 0.15, d.y + alf - 0.42);
}

export const ESTILOS = {
  // Residencia de estudiantes, a la calle: amarilla con paños grises
  calle: {
    ancho: 3, alto: 3.3,
    pano(o, M, d) {
      const am = '#eac987', gris = '#c9c4bb', impar = d.c % 2 === 1, x1 = impar ? d.A * 0.8 : d.A;
      conVentana(o, M, d, { tipo: 'calle', w: 1.24, h: 1.62, cx: impar ? d.A * 0.4 : d.A * 0.48, alf: 1, color: am, x1, aire: d.f ? 0.1 : 0, reja: d.y0 + d.y < 0.6 });
      if (impar) o.celda(M, d.x + x1, d.y, d.x + d.A, d.y + d.L, gris);
    },
    remate(o, M, d) {
      for (let f = 1; f <= d.filas; f++) if (d.y + f * d.L < d.H - 0.5) o.fino.moldura(M, 0, d.W, [[0, d.y + f * d.L - 0.09], [0.03, d.y + f * d.L - 0.08], [0.035, d.y + f * d.L + 0.03], [0, d.y + f * d.L + 0.05]], '#dcbd7e');
      if (d.y0 === 0) o.fino.moldura(M, 0, d.W, [[0, 0], [0.03, 0], [0.03, 0.5], [0.012, 0.53], [0, 0.53]], '#b3aca0');
      if (d.W > 7) { o.bajante(M, d.W - 0.3, 0, d.H, '#d8bb80'); if (d.y0 === 0) o.cable(M, 0.1, d.W - 0.1, 3.05); }
    },
  },
  // Al patio: crema con franja azulada
  patio: {
    ancho: 3.3, alto: 3.1,
    pano(o, M, d) { conVentana(o, M, d, { tipo: 'patio', w: 1.2, h: 1.74, alf: 0.72, color: '#f3d596' }); },
    remate(o, M, d) {
      const y = d.y + d.L;
      if (d.filas > 1) o.fino.moldura(M, 0, d.W, [[0, y - 0.02], [0.03, y - 0.01], [0.03, y + 0.44], [0, y + 0.47]], '#b9c4cd');
      o.fino.moldura(M, 0, d.W, [[0, d.H - 0.3], [0.05, d.H - 0.24], [0.06, d.H - 0.12], [0.11, d.H - 0.05], [0.11, d.H], [0, d.H]], '#efe3c2');
      o.bajante(M, 0.25, 0, d.H, '#e0c790'); o.cable(M, 0.3, d.W - 0.1, d.y + 2.72);
    },
  },
  // Galería de la planta baja: puertas de aula y ventanas
  galeria: {
    ancho: 3.3, alto: 3.7,
    pano(o, M, d) {
      const c = '#e2ddd0';
      if (d.L < 2.5) return o.celda(M, d.x, d.y, d.x + d.A, d.y + d.L, c);
      const X = d.x + d.A / 2;
      if (d.c % 2) {
        o.celda(M, d.x, d.y, d.x + d.A, d.y + d.L, c, { cx: X, cy: d.y + 1.06, w: 0.98, h: 2.12 });
        return o.puerta(M, X, d.y, 0.98, 2.12, '#7a4f31');
      }
      conVentana(o, M, d, { tipo: 'galeria', w: 1.7, h: 1.3, alf: 0.88, color: c });
    },
    remate(o, M, d) {
      if (d.H < 2.5) return;
      const h = 0.14, m = o.fino, t = [];      // rodapié cortado en las puertas
      let x = 0;
      for (let c = 1; c < d.cols; c += 2) { t.push([x, (c + 0.5) * d.A - 0.5]); x = (c + 0.5) * d.A + 0.5; }
      t.push([x, d.W]);
      for (const [a, b] of t) m.moldura(M, a, b, [[0, 0], [0.015, 0], [0.015, h], [0, h + 0.01]], '#a4694a');
    },
  },
  // Residencia de mayores: gris claro, ventanas agrupadas de dos en dos
  mayores: {
    ancho: 2.9, alto: 3.2,
    pano(o, M, d) {
      const par = d.c % 2, b = '#b4b7b9', cl = '#c9cccd', a0 = par ? 0 : d.A * 0.12, a1 = par ? d.A * 0.88 : d.A;
      conVentana(o, M, d, { tipo: 'mayores', w: 1.5, h: 1.66, cx: (a0 + a1) / 2, alf: 0.88, color: cl, x0: a0, x1: a1, aire: d.f > 1 ? 0.06 : 0, reja: false });
      if (par) o.celda(M, d.x + a1, d.y, d.x + d.A, d.y + d.L, b); else o.celda(M, d.x, d.y, d.x + a0, d.y + d.L, b);
    },
    remate(o, M, d) {
      const m = o.muro();
      for (let c = 0; c <= d.cols; c += 2) {      // pilastras entre parejas
        const x = Math.min(d.W - 0.07, Math.max(0.07, c * d.A));
        m.caja(M, 0.14, d.H, 0.05, x, d.H / 2, 0.025, '#94989b', 'eof');
      }
      for (let f = 1; f < d.filas; f++) o.fino.moldura(M, 0, d.W, [[0, d.y + f * d.L - 0.07], [0.025, d.y + f * d.L - 0.05], [0.03, d.y + f * d.L + 0.04], [0, d.y + f * d.L + 0.07]], '#b2b5b7');
      if (d.y0 === 0) o.fino.moldura(M, 0, d.W, [[0, 0], [0.055, 0], [0.055, 0.7], [0.03, 0.73], [0, 0.73]], '#8f8f8d');
      if (d.W > 8) o.bajante(M, d.W - 0.3, 0, d.H, '#c4c6c6');
    },
  },
  // Torres del hospital: solo la franja acristalada entre cornisas blancas
  torre: {
    ancho: 1.7, alto: 3.3, desde: 2.05, fijo: true,
    pano(o, M, d) {
      if (d.f > 7) return;
      const y = d.y, X = d.x + d.A / 2, c = '#2b313b';
      o.celda(M, d.x, y - 0.02, d.x + d.A, y + 1.77, c, { cx: X, cy: y + 0.875, w: 1.62, h: 1.74 }, 'panel');
      o.ventana(M, 'torre', X, y + 0.875, { clase: 2, suelo: 1.6, techo: 1.15, ancho: 1.6, encendidas: 0.42 });
    },
    remate(o, M, d) {
      o.celda(M, 0, 0, d.W, 0.55, '#2b313b', null, 'panel');
      o.celda(M, 0, d.y + 8 * d.L - 1.6, d.W, d.H, '#2b313b', null, 'panel');
    },
  },
  // Zócalo del hospital: paneles blancos con ventana corrida
  cinta: {
    ancho: 3.4, alto: 3.5,
    pano(o, M, d) {
      const b = '#eef0f2', X = d.x + d.A / 2;
      if (d.A < 3.2) return o.celda(M, d.x, d.y, d.x + d.A, d.y + d.L, b, null, 'panel');
      o.celda(M, d.x, d.y, d.x + d.A, d.y + d.L, b, { cx: X, cy: d.y + 1.75, w: 3, h: 1.4 }, 'panel');
      o.ventana(M, 'cinta', X, d.y + 1.75, { clase: 2, suelo: 1.75, ancho: 1.65 });
      o.detalle.caja(M, 0.014, d.L, 0.004, d.x + 0.007, d.y + d.L / 2, 0.002, '#7d8388', 'f');
      for (const k of [0.35, 0.7]) o.detalle.caja(M, d.A, 0.012, 0.004, X, d.y + d.L * (k === 0.35 ? 0.28 : 0.72), 0.002, '#8d9398', 'f');
    },
    remate(o, M, d) { if (d.y0 === 0) o.muro('panel').moldura(M, 0, d.W, [[0, 0], [0.05, 0], [0.05, 0.6], [0.02, 0.63], [0, 0.63]], '#8b9094'); },
  },
};

/** Construye una cara entera de w × h según su estilo. */
export function levantar(o, M, estilo, W, H, y0 = 0) {
  const E = ESTILOS[estilo], cols = Math.max(1, Math.round(W / E.ancho)), A = W / cols;
  const filas = E.fijo ? Math.floor((H - E.desde) / E.alto) : Math.max(1, Math.round(H / E.alto));
  const L = E.fijo ? E.alto : Math.min(E.alto, H / filas), base = E.fijo ? E.desde : H - filas * L;
  const d = { cols, filas, A, L, W, H, y0, y: base };
  if (base > 0.01 && !E.fijo) o.celda(M, 0, 0, W, base, '#eac987');
  for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) E.pano(o, M, { ...d, c, f, x: c * A, y: base + f * L });
  E.remate?.(o, M, d);
}
