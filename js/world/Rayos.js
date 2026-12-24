// Intersección de un rayo (origen o, dirección unitaria d) con las formas de Physics.
// Devuelven la distancia al primer impacto, 0 si el origen está dentro, o null.
export function rayBox(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
  let tmin = -Infinity, tmax = Infinity;
  const o = [ox, oy, oz], d = [dx, dy, dz], mn = [x0, y0, z0], mx = [x1, y1, z1];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-8) {
      if (o[i] < mn[i] || o[i] > mx[i]) return null;
    } else {
      let t1 = (mn[i] - o[i]) / d[i], t2 = (mx[i] - o[i]) / d[i];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  if (tmax < 0) return null;
  return tmin >= 0 ? tmin : 0;
}

export function rayCyl(ox, oy, oz, dx, dy, dz, cx, cz, r, y0, y1) {
  // Lado
  const px = ox - cx, pz = oz - cz;
  const a = dx * dx + dz * dz;
  let best = null;
  if (a > 1e-8) {
    const b = 2 * (px * dx + pz * dz);
    const c = px * px + pz * pz - r * r;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const s = Math.sqrt(disc);
      for (const t of [(-b - s) / (2 * a), (-b + s) / (2 * a)]) {
        if (t < 0) continue;
        const y = oy + dy * t;
        if (y >= y0 && y <= y1) { best = best === null ? t : Math.min(best, t); break; }
      }
    }
  }
  // Tapas
  if (Math.abs(dy) > 1e-8) {
    for (const yy of [y0, y1]) {
      const t = (yy - oy) / dy;
      if (t < 0) continue;
      const x = px + dx * t, z = pz + dz * t;
      if (x * x + z * z <= r * r) best = best === null ? t : Math.min(best, t);
    }
  }
  if (px * px + pz * pz <= r * r && oy >= y0 && oy <= y1) return 0;
  return best;
}

// Anillo: el hueco central está vacío (una fuente no es un bloque macizo)
export function rayRing(ox, oy, oz, dx, dy, dz, cx, cz, rIn, rOut, y0, y1) {
  const px = ox - cx, pz = oz - cz, d0 = px * px + pz * pz;
  if (d0 >= rIn * rIn && d0 <= rOut * rOut && oy >= y0 && oy <= y1) return 0;
  const cand = [];
  const a = dx * dx + dz * dz;
  if (a > 1e-8) for (const r of [rIn, rOut]) {
    const b = px * dx + pz * dz, disc = b * b - a * (d0 - r * r);
    if (disc < 0) continue;
    const s = Math.sqrt(disc);
    for (const t of [(-b - s) / a, (-b + s) / a]) { const y = oy + dy * t; if (y >= y0 && y <= y1) cand.push(t); }
  }
  if (Math.abs(dy) > 1e-8) for (const yy of [y0, y1]) {
    const t = (yy - oy) / dy, q = (px + dx * t) ** 2 + (pz + dz * t) ** 2;
    if (q >= rIn * rIn && q <= rOut * rOut) cand.push(t);
  }
  const t = Math.min(...cand.filter((v) => v >= 0));
  return t === Infinity ? null : t;
}
