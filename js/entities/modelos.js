// Fábrica de modelos: el realista si está cargado; si no, el clásico.
import { G } from '../graficos/registro.js';
import { PigeonModel } from './PigeonModel.js';
import { HumanModel } from './HumanModel.js';

export const crearPaloma = (...a) => (G.paloma ? G.paloma.crear(...a) : new PigeonModel(...a));
export const crearPersona = (opts) => (G.persona ? G.persona.crear(opts) : new HumanModel(opts));
