// Datos del mapa elegido. El resto del juego importa LAYOUT, PATHS y MAPA
// de aquí y no necesita saber en qué mapa está.
import { MAPA } from './mapas/index.js';

export { MAPA };
export const LAYOUT = MAPA.layout;
export const PATHS = MAPA.caminos;
