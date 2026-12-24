// Utilidades para describir mapas: grafos de caminos y zonas rectangulares.

/** Crea un grafo { nodes, edges, adj } a partir de { id: [x, z, etiqueta] } y pares de ids. */
export function crearGrafo(puntos, enlaces) {
  const ids = Object.keys(puntos);
  const nodes = ids.map((id) => ({ x: puntos[id][0], z: puntos[id][1], tag: puntos[id][2] || '' }));
  const adj = nodes.map(() => []);
  const edges = enlaces.map(([a, b]) => {
    const i = ids.indexOf(a), j = ids.indexOf(b);
    if (i < 0 || j < 0) throw new Error(`Camino con un punto que no existe: ${a} - ${b}`);
    adj[i].push(j); adj[j].push(i);
    return [i, j];
  });
  return { nodes, edges, adj };
}

/** ¿Está (x, z) dentro del rectángulo { x0, x1, z0, z1 }, ampliado en margen? */
export const enRect = (r, x, z, margen = 0) =>
  x > r.x0 - margen && x < r.x1 + margen && z > r.z0 - margen && z < r.z1 + margen;

/** Punto al azar dentro de un rectángulo. */
export const puntoEnRect = (r) => ({
  x: r.x0 + Math.random() * (r.x1 - r.x0),
  z: r.z0 + Math.random() * (r.z1 - r.z0),
});
