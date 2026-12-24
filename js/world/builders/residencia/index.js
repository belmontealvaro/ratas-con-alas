// Builders del mapa de la residencia, en orden de construcción.
import { construirTerreno } from './terreno.js';
import { construirResidencia } from './residencia.js';
import { construirPatio } from './patio.js';
import { construirFuentePatio } from './fuente.js';
import { construirMayores } from './mayores.js';
import { construirHospital } from './hospital.js';
import { construirMural } from './mural.js';
import { construirEntorno } from './entorno.js';
import { construirMobiliario } from './mobiliario.js';

export const BUILDERS_RESIDENCIA = [
  construirTerreno, construirResidencia, construirPatio, construirFuentePatio,
  construirMayores, construirHospital, construirMural, construirEntorno, construirMobiliario,
];
