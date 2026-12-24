// Reparto del color por el cuerpo de la paloma según la variante (s = anillo, ang = 0 lomo … π vientre).
export const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const memo = new Map();
export function rgb(hex) {
  if (!memo.has(hex)) { const n = parseInt(hex.slice(1), 16); memo.set(hex, [n >> 16, (n >> 8) & 255, n & 255]); }
  return memo.get(hex);
}
export const mez = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const luz = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const css = (c, a = 1) => `rgba(${c.map((x) => Math.max(0, Math.min(255, Math.round(x)))).join(',')},${a})`;
export function azar(semilla) {
  let s = semilla >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Ruido suave barato para manchas grandes. */
export const ruido = (x, y) => Math.sin(x * 1.7 + Math.sin(y * 2.3) * 1.3) * 0.5 + Math.sin(y * 3.1 + x * 0.9 + 1.7) * 0.5;

export function colorCuerpo(P, s, ang, r) {
  const lomo = 1 - suave(0.7, 1.6, ang);                            // 1 en el lomo, 0 en el costado bajo
  let c = mez(rgb(P.vientre), rgb(P.pecho), suave(4.2, 6.8, s));
  c = mez(c, rgb(P.dorso), lomo * (1 - suave(7.2, 8.6, s)));
  c = mez(c, rgb(P.rabadilla), (1 - suave(1.7, 2.7, s)) * (1 - suave(1.3, 1.9, ang)) * suave(0.2, 0.9, s));
  c = mez(c, rgb(P.cola), 1 - suave(0.1, 0.8, s));
  c = mez(c, rgb(P.cuello), suave(7.4, 9.0, s));
  c = mez(c, rgb(P.cabeza), suave(11.4, 13.0, s));
  if (P.dibujo === 'pio' && s < 17) {
    const n = ruido(s * 0.42 + 0.6, ang * 0.9) + (r - 0.5) * 0.16;
    if (n > 0.32) c = mez(rgb('#5f6873'), c, 0.12);
    else if (s > 8 && s < 12 && n < -0.25) c = rgb('#e6e5e0');
  }
  return c;
}
/** Fuerza de la iridiscencia: cuello entero y algo del alto del pecho. */
export const irisCuerpo = (s) => suave(7.6, 9.4, s) * (1 - suave(11.6, 13.0, s));
