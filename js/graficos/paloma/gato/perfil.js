// Medidas del gato realista. Anillos como en ../perfil.js, de la grupa a la trufa,
// y patas/cola/orejas en metros. Mira a +Z, origen en las patas.
export const GATO = [
  [-0.268, 0.292, -0.272, 0.252, 0.016, 0.5],
  [-0.250, 0.318, -0.262, 0.190, 0.047, 0.5],
  [-0.200, 0.336, -0.208, 0.158, 0.064, 0.52],
  [-0.120, 0.333, -0.118, 0.166, 0.066, 0.55],
  [-0.030, 0.324, -0.026, 0.156, 0.071, 0.56],
  [0.060, 0.324, 0.064, 0.142, 0.072, 0.56],
  [0.125, 0.336, 0.140, 0.146, 0.066, 0.56],
  [0.165, 0.354, 0.196, 0.186, 0.057, 0.55],
  [0.186, 0.380, 0.232, 0.240, 0.049, 0.52],
  [0.200, 0.405, 0.258, 0.282, 0.0485, 0.5],
  [0.220, 0.426, 0.282, 0.302, 0.0545, 0.5],
  [0.248, 0.437, 0.302, 0.310, 0.0590, 0.52],
  [0.278, 0.430, 0.318, 0.314, 0.0565, 0.52],
  [0.301, 0.411, 0.332, 0.317, 0.0465, 0.52],
  [0.318, 0.390, 0.344, 0.318, 0.0355, 0.54],
  [0.330, 0.373, 0.349, 0.319, 0.0300, 0.56],
  [0.342, 0.364, 0.354, 0.3225, 0.0250, 0.54],
  [0.350, 0.356, 0.3545, 0.332, 0.0150, 0.5],
];
export const OJO_GATO = { x: 0.0285, y: 0.374, z: 0.3045, r: 0.0180 };
export const EJES = { cuello: [0.325, 0.150], cabeza: [0.350, 0.225] };

// Patas: raíz (y,z), codo/rodilla hacia delante (-1) o atrás (+1), largos y radios
export const PATAS = [
  { x: 0.043, y: 0.215, z: 0.135, dobla: 1, a: 0.108, b: 0.106, r: [0.044, 0.024, 0.0165] },
  { x: 0.043, y: 0.225, z: -0.180, dobla: -1, a: 0.112, b: 0.118, r: [0.062, 0.027, 0.0155] },
];
export const COLA_GATO = { y: 0.292, z: -0.258, paso: 0.07, r: 0.0165 };

// Pelajes por el color que ya usa Cats.js. raya: atigrado · blanco: zonas blancas
export const PELAJES = {
  0xd9822b: { base: '#cf9a66', osc: '#a56738', claro: '#efd9b8', raya: 1, blanco: 1, ojo: '#c9b04a', nariz: '#c98278' },
  0x2a2a2a: { base: '#2b2826', osc: '#1b1918', claro: '#e9e6e0', raya: 0.12, blanco: 0.8, ojo: '#a8b04a', nariz: '#3a2c2a' },
  0xe8e2d6: { base: '#ddd3c2', osc: '#c1ac92', claro: '#f3eee6', raya: 0.35, blanco: 1, ojo: '#86b6cc', nariz: '#d09a92' },
  0x8a8a8a: { base: '#8b857d', osc: '#3d3935', claro: '#d8d1c6', raya: 1, blanco: 0.55, ojo: '#a9ba58', nariz: '#a8706a' },
};
