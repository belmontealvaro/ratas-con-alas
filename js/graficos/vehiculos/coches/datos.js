// Las tres siluetas de coche. Solo datos. Metros, frente = +z, eje central x = 0.
//   perfil    línea de techo de lado [z, y], del morro (abajo) a la zaga (abajo)
//   cintura   altura del borde inferior de las ventanillas: [delante, detrás]
//   puertas   z de los cortes de puerta · montantes: z de los pilares oscuros
//   luna      z de la base y de lo alto del parabrisas · trasera: y de abajo y arriba de la luneta
export const EJE = 1.3, RUEDA = 0.33, ARCO = 0.385;

export const SILUETAS = {
  compacto: {
    perfil: [[1.88, 0.2], [1.965, 0.3], [2.0, 0.47], [1.965, 0.63], [1.86, 0.745], [1.55, 0.84], [1.18, 0.925], [0.86, 1.15], [0.55, 1.345], [0.25, 1.425], [-0.25, 1.45], [-0.85, 1.43], [-1.32, 1.37], [-1.52, 1.3], [-1.7, 1.12], [-1.86, 0.93], [-1.92, 0.76], [-1.99, 0.6], [-1.985, 0.36], [-1.88, 0.2]],
    cintura: [0.9, 0.965], puertas: [0.98, 0.02, -0.98], montantes: [0.0, -0.98], vent: [1.02, -1.46],
    luna: [1.14, 0.5], trasera: [0.96, 1.29], capo: 1.2, plastico: 0.27, faro: 'fino', techoSolar: false, llanta: 5, cromado: true,
  },
  utilitario: {
    perfil: [[1.86, 0.2], [1.95, 0.32], [1.985, 0.48], [1.95, 0.66], [1.86, 0.8], [1.62, 0.9], [1.32, 0.98], [1.02, 1.2], [0.74, 1.365], [0.42, 1.435], [-0.3, 1.45], [-1.0, 1.44], [-1.52, 1.395], [-1.7, 1.31], [-1.81, 1.1], [-1.9, 0.92], [-1.93, 0.76], [-1.985, 0.6], [-1.975, 0.36], [-1.88, 0.2]],
    cintura: [0.93, 0.97], puertas: [1.08, 0.14, -0.86], montantes: [0.12, -0.9], vent: [1.14, -1.58],
    luna: [1.28, 0.7], trasera: [0.98, 1.3], capo: 1.34, plastico: 0.25, faro: 'redondo', techoSolar: true, llanta: 7, cromado: false,
  },
  familiar: {
    perfil: [[1.84, 0.25], [1.94, 0.36], [1.985, 0.52], [1.97, 0.74], [1.88, 0.88], [1.6, 0.965], [1.24, 1.02], [0.98, 1.2], [0.7, 1.36], [0.4, 1.43], [-0.3, 1.45], [-1.1, 1.44], [-1.62, 1.4], [-1.78, 1.3], [-1.87, 1.08], [-1.92, 0.94], [-1.94, 0.78], [-1.99, 0.62], [-1.98, 0.42], [-1.86, 0.25]],
    cintura: [0.97, 1.0], puertas: [1.02, 0.08, -0.9], montantes: [0.06, -0.92], vent: [1.06, -1.66],
    luna: [1.2, 0.68], trasera: [1.0, 1.31], capo: 1.26, plastico: 0.4, faro: 'alto', techoSolar: false, llanta: 6, cromado: false, barras: true,
  },
};

// Pinturas: sobrias, como en una calle de verdad (con algún color vivo)
export const PINTURAS = [0xdfe1e0, 0xdfe1e0, 0x8f959a, 0x5a6066, 0x1a1c1f, 0x1a1c1f, 0x7d1a17, 0x1c365e, 0x2f4a55, 0xb8b2a3];
