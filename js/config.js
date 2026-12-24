// =============================================================
//  CONFIG — todos los números ajustables del juego en un sitio.
//  Cambia valores aquí sin tocar la lógica.
// =============================================================

export const CONFIG = {
  debug: false,

  render: {
    shadows: true,
    shadowMapSize: 2048,
    maxPixelRatio: 1.75,
    textureScale: 2,     // resolución de las texturas (1 = básica, 2 = alta, 3 = muy alta)
    fogNear: 40,
    fogFar: 140,
  },

  camera: {
    fov: 62,
    distanceWalk: 2.2,
    distanceFly: 3.3,
    minDistance: 1.0,
    maxDistance: 9,
    heightOffset: 0.35,
    sensitivity: 0.0024,
    minPitch: -1.2,
    maxPitch: 1.35,
    followLerp: 10,
    zoomStep: 1.12,          // factor por muesca de la rueda
    zoomMin: 0.45,
    zoomMax: 3,
    wallMargin: 0.2,         // separación entre la cámara y la pared que la frena
    targetMargin: 0.07,      // lo mismo para el punto al que mira
    minRoom: 0.9,            // con menos sitio que esto detrás, la cámara se levanta
    liftStep: 0.25,          // de cuánto en cuánto prueba (rad)
    liftLerp: 7,
    hideDistance: 0.45,      // más cerca que esto, la paloma no se dibuja (taparía toda la vista)
    floorMargin: 0.08,       // altura mínima de la cámara sobre el suelo que tiene debajo
  },

  pigeon: {
    radius: 0.18,
    height: 0.32,
    walkSpeed: 1.1,
    runSpeed: 2.6,
    turnSpeed: 10,
    stepHeight: 0.22,
    gravity: 14,
    // Vuelo
    takeoffImpulse: 4.2,
    flySpeed: 8,
    flyBoostSpeed: 14,
    flyHoverSpeed: 1.6,
    climbSpeed: 3.4,
    diveSpeed: 6,
    glideSink: 0.9,
    flyAccel: 3.2,
    maxAltitude: 60,
    platformJump: 3,         // si una cabeza o un coche salta más que esto en un fotograma, no arrastra a la paloma
    bonkSpeed: 9,            // a partir de esta velocidad, chocar contra una pared aturde…
    bonkFrontal: 6,          // …si se va contra ella y no solo rozándola (m/s hacia la pared)
    bonkBounce: 0.25,        // rebote: parte de la velocidad del golpe que se devuelve
    // Recursos
    staminaMax: 100,
    staminaFlapCost: 9,      // por segundo subiendo
    staminaBoostCost: 14,    // por segundo con turbo
    staminaRegenGround: 18,
    staminaRegenGlide: 2,
    bellyMax: 10,
    bellyStart: 4,
    poopCooldown: 0.35,
    infinitePoop: false,
    interactRadius: 0.75,
  },

  poop: {
    gravity: 11,
    radius: 0.05,
    splatSize: 0.28,
    maxSplats: 160,      // manchas en el escenario
    maxPegadas: 40,      // manchas pegadas a gente, coches…
    lifetime: 6,
  },

  npcPigeons: {
    count: 22,
    fleeRadiusHuman: 1.1,
    fleeRadiusKid: 3.5,
    foodSightRadius: 9,
    followCooRadius: 9,
    followDuration: 25,
    followFlySpeed: 13,     // tope al volar detrás del jugador
    separacion: 0.24,       // hueco mínimo entre dos palomas en el suelo
  },

  humans: {
    walkers: 9,
    kids: 2,
    tourists: 2,
    walkSpeed: [1.0, 1.5],
    kidRunSpeed: 3.2,
    angryTime: 3.2,
    feederThrowEvery: [3, 6],
    reponerComida: 30,      // s que tarda el camarero en traer otra ración
    limpiarse: [7, 1.8],    // s que tarda en empezar a limpiarse la caca y lo que dura
    globoNuevo: 60,         // s hasta que le compran otro globo
    hueco: 0.55,            // m que se apartan de quien o de lo que tienen delante
    mirarDelante: 1.6,      // m a los que empiezan a apartarse
    // Turistas: van de monumento en monumento y en cada uno tiran una ráfaga
    fotos: { rafaga: 3, preparar: 1.4, entreFotos: 1.7, guardar: 0.8, alcance: 14, minimo: 3, descanso: [9, 16], destello: 0.16 },
  },

  cats: {
    count: 1,
    sight: 10,        // a qué distancia ve palomas
    pounceDist: 1.4,  // desde dónde salta
    pounceUp: 2.6,    // velocidad hacia arriba del salto
    gravity: 14,
  },

  cars: {
    count: 4,
    speed: 7,
    pararAnte: 4.6,   // m por delante a los que se para del todo si tiene una paloma
  },

  world: {
    plazaHalf: 25,       // la plaza peatonal va de -25 a 25
    roadOuter: 32,       // la calzada de 25 a 32
    sidewalkOuter: 35,   // acera exterior
    buildingDepth: 12,
  },

  weather: {
    minSpell: 90,       // segundos mínimos entre cambios de tiempo
    maxSpell: 220,
    rainChance: 0.25,   // probabilidad de lluvia en cada cambio
  },

  day: {
    lengthSeconds: 480,  // duración de un día completo
    startHour: 10,
  },

  audio: {
    master: 0.7,
  },
};

// Tipos de objeto del mundo. Añade aquí nuevos objetos comibles/cogibles.
export const ITEM_TYPES = {
  crumb:     { name: 'miga',       edible: true,  carriable: false, nutrition: 1, color: 0xe8c98a, size: 0.035, score: 1 },
  seeds:     { name: 'pipas',      edible: true,  carriable: false, nutrition: 1, color: 0x6b5a3a, size: 0.03,  score: 1 },
  fry:       { name: 'patata frita', edible: true, carriable: true, nutrition: 3, color: 0xf2c94c, size: 0.06,  score: 3 },
  croissant: { name: 'cruasán',    edible: true,  carriable: true,  nutrition: 5, color: 0xd99a3d, size: 0.09,  score: 5 },
  churro:    { name: 'churro',     edible: true,  carriable: true,  nutrition: 4, color: 0xc98a3a, size: 0.08,  score: 4 },
  newspaper: { name: 'periódico', edible: false, carriable: true,  nutrition: 0, color: 0xe9e6dc, size: 0.12,  score: 0 },
  twig:      { name: 'ramita',     edible: false, carriable: true,  nutrition: 0, color: 0x7a5634, size: 0.14,  score: 0 },
  coin:      { name: 'moneda',     edible: false, carriable: true,  nutrition: 0, color: 0xd4af37, size: 0.05,  score: 0 },
  paper:     { name: 'papel',      edible: false, carriable: true,  nutrition: 0, color: 0xf5f5f0, size: 0.07,  score: 0 },
  butt:      { name: 'colilla',    edible: false, carriable: true,  nutrition: 0, color: 0xe9e2cf, size: 0.04,  score: 0 },
};

// Frases de los humanos. Añade las que quieras.
export const PHRASES = {
  pooped: ['¡Puaj!', '¡Mi chaqueta!', '¡Maldita paloma!', '¡Esto da suerte… dicen!', '¡¿En serio?!', '¡Qué asco!', '¡Ratas con alas!'],
  stolen: ['¡Eh, mi cruasán!', '¡Ladrona!', '¡Fuera, bicho!', '¡Camarero!'],
  shoo: ['¡Zape!', '¡Fuera!', '¡Shhh!'],
  feeder: ['Venid, bonitas…', 'Pitas, pitas…', 'Tomad, tomad…'],
  kid: ['¡Palomaaaa!', '¡Que te pillo!', '¡Jajaja!'],
  car: ['¡Mi coche recién lavado!', '¡Pero bueno!'],
  busker: ['¡Gracias, artista!', 'Esta va por la paloma', '¡Olé!'],
  balloon: ['¡Mi globooo!', '¡Buaaa!', '¡Paloma mala!'],
  thanks: ['¡Anda! ¡Gracias, bonita!', '¡El periódico! Qué paloma más lista', 'Esto no me lo creen en casa'],
};
