// Colisionadores de formas que no son cajas rectas. Physics solo sabe de cajas
// alineadas, cilindros y anillos: aquí se aproximan con varias cajas finas para
// que la paloma pise lo que se ve. Las piezas auxiliares llevan ia: false (no
// son un posadero más para la IA: ya cuenta el objeto entero).

/** Tramo [desde, hasta] de un rectángulo girado a la altura z0 (null si no la toca). */
function corte(x, z, ry, w, d, z0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2 * c + b * d / 2 * s, z - a * w / 2 * s + b * d / 2 * c]);
  let desde = Infinity, hasta = -Infinity;
  for (let i = 0; i < 4; i++) {
    const [ax, az] = e[i], [bx, bz] = e[(i + 1) % 4];
    if ((az - z0) * (bz - z0) > 0 || az === bz) continue;
    const px = ax + (bx - ax) * (z0 - az) / (bz - az);
    desde = Math.min(desde, px); hasta = Math.max(hasta, px);
  }
  return desde < hasta ? [desde, hasta] : null;
}

/** Caja girada cualquier ángulo: rebanadas de `paso` metros. La central lleva la etiqueta; las demás, `resto`. */
export function cajaGirada(physics, { x, z, ry, w, d }, y0, y1, tag, { resto = tag, paso = 0.2, ...opts } = {}) {
  if (Math.abs(Math.sin(2 * ry)) < 0.01) { physics.addOrientedBox(x, z, ry, w, d, y0, y1, tag, opts); return; }
  const alto = (Math.abs(Math.sin(ry)) * w + Math.abs(Math.cos(ry)) * d), n = Math.max(1, Math.round(alto / paso)) | 1, h = alto / n;
  for (let i = 0; i < n; i++) {
    const za = z - alto / 2 + i * h, t = corte(x, z, ry, w, d, za + h / 2);
    if (!t) continue;
    const centro = i === (n - 1) / 2;
    physics.addBox(t[0], y0, za, t[1], y1, za + h, centro ? tag : resto, centro ? opts : { ...opts, ia: false });
  }
}

const CANTO = 0.25;      // radio de los cilindros que alisan una pared girada

/** Mueble o pedestal girado: caja maciza y, en el borde, cilindros para resbalar por la pared sin engancharse en las rebanadas. */
export function muebleGirado(physics, { x, z, ry, w, d }, y0, y1, tag, resto) {
  const hueco = CANTO * 0.6;
  cajaGirada(physics, { x, z, ry, w: w - 2 * hueco, d: d - 2 * hueco }, y0, y1, tag, { resto });
  const c = Math.cos(ry), s = Math.sin(ry), W = w / 2 - CANTO, D = d / 2 - CANTO;
  const pon = (a, b) => physics.addCyl(x + a * c + b * s, z - a * s + b * c, CANTO, y0, y1, resto, { ia: false });
  const nx = Math.ceil(2 * W / 0.3), nz = Math.ceil(2 * D / 0.3);
  for (let i = 0; i <= nx; i++) for (const l of [-D, D]) pon(-W + 2 * W * i / nx, l);
  for (let i = 1; i < nz; i++) for (const l of [-W, W]) pon(l, -D + 2 * D * i / nz);
}

/** Tejado a cuatro aguas (o a dos, con cierra = 'x' o 'z'): cajas cada vez más estrechas. El remate lleva la etiqueta. */
export function tejado(physics, { x, z, ry = 0, w, d }, y0, alto, escalones, tag, { resto = tag, cierra = 'xz', ...opts } = {}) {
  for (let i = 0; i < escalones; i++) {
    const k = i ? 1 - (i + 0.5) / escalones : 1, remate = i === escalones - 1;
    const base = { x, z, ry, w: cierra.includes('x') ? w * k : w, d: cierra.includes('z') ? d * k : d };
    cajaGirada(physics, base, y0, y0 + alto * (i + 1) / escalones, remate ? tag : resto, remate ? opts : { ...opts, ia: false });
  }
}

/** Plancha inclinada a lo largo de Z: la cara de arriba va de yA (en z0) a yB (en z1). base: altura fija de la cara de abajo (si no, `grueso`). */
export function rampa(physics, { x0, x1, z0, z1 }, yA, yB, tramos, tag, { base = null, grueso = 0.1, resto = tag, ...opts } = {}) {
  const h = (z1 - z0) / tramos;
  for (let i = 0; i < tramos; i++) {
    const y = yA + (yB - yA) * (i + 0.5) / tramos, centro = i === tramos >> 1;
    physics.addBox(x0, base ?? y - grueso, z0 + i * h, x1, y, z0 + (i + 1) * h, centro ? tag : resto, centro ? opts : { ...opts, ia: false });
  }
}

/** Sombrilla: anillos que siguen la lona, de la punta (y = cima) al borde. Se atraviesa andando por debajo. */
export function lona(physics, x, z, radio, cima, caida, tag, resto) {
  const n = 4;
  for (let i = 0; i < n; i++) {
    const r = radio * (i + 1) / n, y = cima - caida * (i + 0.5) / n;
    physics.addCyl(x, z, r, y - 0.05, y, i ? resto : tag, { solid: false, ia: i === 0 });
  }
}
