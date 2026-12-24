// =============================================================
//  Niveles de gráficos — solo datos. «Clásico» es el aspecto original
//  del juego y no carga nada de js/graficos ni de assets.
//   realista   activa js/graficos (materiales, cielo, modelos…)
//   texturas   resolución de las texturas PBR (px)
//   sombras    tamaño del mapa de sombras · ao: oclusión ambiental
//   modelos    1 = detalle medio, 2 = máximo detalle
//   ventanas3d ventanas con relieve en los edificios cercanos
// =============================================================
export const NIVELES = {
  __proto__: null,   // que «?graficos=toString» no encuentre nada
  clasico: { nombre: 'Clásico', realista: false },
  alto: { nombre: 'Alto', realista: true, texturas: 1024, sombras: 2048, ao: false, modelos: 1, ventanas3d: true, follaje: 0.6, pixel: 1.25 },
  ultra: { nombre: 'Ultra', realista: true, texturas: 2048, sombras: 4096, ao: true, modelos: 2, ventanas3d: true, follaje: 1, pixel: 1.75 },
};
export const NIVEL_INICIAL = 'clasico';
