// Perfil anatómico: anillos [zArriba,yArriba, zAbajo,yAbajo, semiancho, centro] desde
// la rabadilla hasta la frente. La silueta dorsal y ventral se dan por separado, y
// de ahí sale una única superficie continua (Catmull-Rom entre anillos).
export const CUERPO = [
  [-0.200, 0.1385, -0.200, 0.1335, 0.016, 0.5],
  [-0.176, 0.1535, -0.182, 0.1215, 0.028, 0.5],
  [-0.140, 0.177, -0.150, 0.106, 0.040, 0.5],
  [-0.098, 0.201, -0.108, 0.093, 0.053, 0.5],
  [-0.050, 0.225, -0.058, 0.083, 0.064, 0.5],
  [-0.004, 0.244, -0.006, 0.079, 0.0705, 0.5],
  [0.034, 0.259, 0.046, 0.086, 0.0715, 0.52],
  [0.056, 0.2725, 0.089, 0.109, 0.067, 0.55],
  [0.067, 0.287, 0.113, 0.144, 0.057, 0.56],
  [0.0735, 0.302, 0.1195, 0.181, 0.0455, 0.56],
  [0.078, 0.317, 0.1175, 0.216, 0.0355, 0.54],
  [0.0815, 0.331, 0.1135, 0.247, 0.0282, 0.52],
  [0.0855, 0.3445, 0.1115, 0.272, 0.0236, 0.5],
  [0.0915, 0.3565, 0.1135, 0.2905, 0.0215, 0.47],
  [0.1005, 0.3655, 0.1205, 0.3035, 0.0212, 0.45],
  [0.1125, 0.3705, 0.1305, 0.3110, 0.0215, 0.45],
  [0.1260, 0.3700, 0.1405, 0.3160, 0.0202, 0.46],
  [0.1385, 0.3640, 0.1490, 0.3200, 0.0168, 0.48],
  [0.1480, 0.3550, 0.1550, 0.3245, 0.0122, 0.5],
  [0.1545, 0.3470, 0.1585, 0.3290, 0.0080, 0.5],
];
// Vaina del ala plegada: envuelve el cuerpo y sigue hasta la punta de las primarias
export const VAINA = [
  [-0.292, 0.112, -0.296, 0.090, 0.010, 0.5],
  [-0.240, 0.136, -0.248, 0.098, 0.024, 0.5],
  [-0.188, 0.155, -0.200, 0.102, 0.040, 0.5],
  [-0.134, 0.184, -0.148, 0.097, 0.0545, 0.5],
  [-0.082, 0.211, -0.094, 0.089, 0.0655, 0.5],
  [-0.030, 0.2345, -0.038, 0.081, 0.0735, 0.5],
  [0.018, 0.2535, 0.018, 0.083, 0.0765, 0.51],
  [0.050, 0.271, 0.072, 0.101, 0.0735, 0.54],
  [0.064, 0.285, 0.104, 0.134, 0.0640, 0.56],
  [0.071, 0.299, 0.118, 0.172, 0.0500, 0.56],
];

/** Anillo interpolado en la posición s (índice con decimales). */
export function seccion(anillos, s) {
  const n = anillos.length - 1, i = Math.max(0, Math.min(n - 1, Math.floor(s))), t = Math.max(0, Math.min(n, s)) - i;
  const a = anillos[Math.max(0, i - 1)], b = anillos[i], c = anillos[i + 1], d = anillos[Math.min(n, i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
}
/** Punto [x,y,z] de la piel: ang 0 = lomo, π = vientre; sep separa hacia fuera. */
export function puntoEn(sec, ang, sep = 0) {
  const [tz, ty, bz, by, w, f] = sec, cz = tz + (bz - tz) * f, cy = ty + (by - ty) * f;
  const c = Math.cos(ang), arriba = c >= 0, dz = arriba ? tz - cz : bz - cz, dy = arriba ? ty - cy : by - cy;
  const L = Math.hypot(dz, dy) || 1e-6, k = Math.abs(c) * (1 + sep / L);
  return [Math.sin(ang) * (w + sep), cy + dy * k, cz + dz * k];
}
/** Medio perímetro del anillo (de lomo a vientre). */
export function medioPerimetro(sec) {
  let l = 0, a = puntoEn(sec, 0);
  for (let i = 1; i <= 12; i++) { const b = puntoEn(sec, (Math.PI * i) / 12); l += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); a = b; }
  return l;
}
// Tabla de longitud de arco: convierte s <-> v (0 rabadilla, 1 frente) sin estirar la textura
const TABLA = [0];
{
  const paso = 0.1, n = Math.round((CUERPO.length - 1) / paso);
  const medio = (s) => { const q = seccion(CUERPO, s); return [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]; };
  for (let i = 1; i <= n; i++) { const a = medio((i - 1) * paso), b = medio(i * paso); TABLA.push(TABLA[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1])); }
}
export const LARGO = TABLA[TABLA.length - 1];
export const vDeS = (s) => { const x = Math.min(TABLA.length - 1.001, Math.max(0, s * 10)), i = Math.floor(x); return (TABLA[i] + (TABLA[i + 1] - TABLA[i]) * (x - i)) / LARGO; };
export function sDeV(v) {
  const d = v * LARGO; let i = 1;
  while (i < TABLA.length - 1 && TABLA[i] < d) i++;
  return (i - 1 + (d - TABLA[i - 1]) / (TABLA[i] - TABLA[i - 1])) / 10;
}
