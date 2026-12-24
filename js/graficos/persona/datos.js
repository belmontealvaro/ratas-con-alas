// Reparto: qué avatar puede hacer de quién y de qué colores puede llevar la prenda de arriba.
//   lum    luminancia media (lineal) de la prenda en la textura; la escribe la conversión
//   tintes colores alternativos de la prenda (null = el original)
export const AVATARES = {
  ana: { papeles: ['calle'], lum: 0.373, tintes: [null, 0x8fa9bf, 0xc9b48a, 0x7d8f6d] },
  eva: { papeles: ['calle'], lum: 0.197, tintes: [null, 0x6d2f35, 0x2f4a5c, 0xa8854f] },
  sol: { papeles: ['calle', 'turista'], lum: 0.253, tintes: [null, 0xc4553f, 0xd8d2c4, 0x4a6b95] },
  leo: { papeles: ['calle', 'turista'], lum: 0.375, tintes: [null, 0x86a6c4, 0xc98a6a] },
  tomas: { papeles: ['calle', 'mayor'], lum: 0.063, tintes: [null, 0x3d4a5e, 0x6b5138] },
  hugo: { papeles: ['calle'], lum: 0.038, tintes: [null, 0x5a4632, 0x2b3a52, 0x4c5a3e] },
  omar: { papeles: ['calle'], lum: 0.052, tintes: [null, 0x5b5b58, 0x6e5a3c] },
  musico: { papeles: ['musico', 'calle'], lum: 0.057, tintes: [null, 0x3b5b80, 0x4c6b45] },
  abuela: { papeles: ['abuela', 'mayor'], lum: 0.026, tintes: [null, 0x27344a, 0x3f4a30, 0x5a4054, 0x6a5c46] },
  director: { papeles: ['director'], tintes: [null] },
  nina: { papeles: ['peque'], tintes: [null] },
  nino: { papeles: ['peque'], tintes: [null] },
};

export const ANIMACION = {
  lodCerca: 8,             // m: más allá, malla ligera (~1900 triángulos)
  ritmo: [[14, 1], [28, 2], [Infinity, 4]],  // hasta X m, se anima 1 de cada N fotogramas
  ritmoFuera: 6,           // las que no salen en pantalla
  apoyoAndar: 0.62, apoyoCorrer: 0.28,       // parte del ciclo con el pie en el suelo
  asiento: 0.575,          // altura de la cadera sentada (m)
};
