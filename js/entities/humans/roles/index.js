// =============================================================
//  Registro de roles humanos. Para añadir uno:
//    1. crea ./mirol.js exportando un objeto con:
//         spawn(mgr)      crea a los humanos con mgr.add('mirol', opts) y registra eventos
//         update(h, dt)   comportamiento por frame (h es un Human)
//         init(h)?        tras crear todos los sistemas
//         model?          opciones de HumanModel ({ kid, granny, tourist, busker })
//         home?           'walk' | 'vanish'  (qué hace de noche)
//         leavesInRain?   se va cuando llueve
//         umbrella?       abre paraguas si llueve
//         balloon?        lleva globo
//         frases?         { pooped, head } propias al ensuciarlo o posarse en él
//         onPooped(h)?    aviso cuando le cae una caca
//    2. añádelo aquí abajo y en la lista `roles` de los mapas donde salga.
// =============================================================
import { walker } from './walker.js';
import { kid } from './kid.js';
import { feeder } from './feeder.js';
import { reader } from './reader.js';
import { diner } from './diner.js';
import { tourist } from './tourist.js';
import { busker } from './busker.js';
import { director } from './director.js';

export const ROLES = { walker, kid, feeder, reader, diner, tourist, busker, director };
