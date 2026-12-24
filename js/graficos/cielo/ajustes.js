// Números ajustables del cielo realista: luz, niebla, sombras y acabado de imagen.
export const LUZ = {
  sol: 4.6,            // iluminancia del sol fuera de la atmósfera
  cielo: 1.3,          // refuerzo del cielo frente al físico (sombras legibles)
  entorno: 0.85,       // luz ambiente que llega del panorama
  turbidez: 2.2,       // bruma marina: multiplica los aerosoles
  luna: 0.10,         // luz de la luna llena
  colorLuna: [0.62, 0.76, 1.0],
  nocheCenit: [0.0050, 0.0075, 0.0145],
  nocheHorizonte: [0.0150, 0.0118, 0.0100],   // resplandor de la ciudad
  suelo: [0.34, 0.31, 0.27],                  // color medio de suelos y fachadas (rebotes)
  rebote: 0.42,        // luz que entra rebotada bajo techo (0 = negro)
  propia: 0.6,         // brillo de noche de mira, corazones y partículas (1 = como de día)
  nubeSombra: 0.4, nubeMetros: 34, nubeViento: [0.9, 0.35],   // sombra de nubes: fuerza, tamaño (m) y deriva (m/s)
  reflejoTecho: 0.28,  // reflejos del cielo que quedan bajo techo
};
export const EXPOSICION = {
  base: 0.92, curva: 0.52, max: 6.5,  // sube al caer la luz, como el ojo
  techo: 0.65,                        // aumento extra con la cámara bajo techo
  velocidad: 1.6,
};
export const NIEBLA = { despejado: 0.0016, cubierto: 0.0032, lluvia: 0.0058, borde: 0.7 };
export const SOMBRAS = {
  cerca: 13, lejos: 72,        // medio lado de cada cascada (m)
  paso: 0.25,                  // segundos entre movimientos del sol
  lejosCada: 0.5,              // segundos entre refrescos de la cascada lejana
};
export const FAROLAS = { color: 0xffb673, candelas: 8, alcance: 15, luces: { alto: 5, ultra: 8 }, vidrio: 3, ventanas: 0.26 };
export const NUBES = { giro: -0.29, deriva: 0.00012 };   // vueltas; vueltas por segundo
export const ENTORNO = { ancho: 512, cadaHoras: 0.15 };
export const IMAGEN = {
  brillo: { dia: 0.03, noche: 0.07 }, vineta: 0.2,
  contraste: 1.5, saturacion: 1.14,          // sobre AgX, que de por sí es plano
  ao: { radio: 0.55, fuerza: 1.25, muestras: 12 },
  // resolución interna que se adapta: baja si no llega a `fps` durante `bajar` s y sube tras `subir` s holgados
  resolucion: { min: 0.62, fps: { alto: 52, ultra: 32 }, techoFps: 57, bajar: 2.5, subir: 12, subirMax: 240, mejora: 1.03, descanso: 300 },
};
export const LLUVIA = { gotas: { alto: 3500, ultra: 6000 }, ondas: { alto: 260, ultra: 500 }, caja: 22, alto: 16 };
