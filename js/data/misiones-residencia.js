// =============================================================
//  Misiones del mapa de la residencia. Solo datos: reutiliza las de
//  la plaza que valen en cualquier sitio (con retoques) y añade las
//  suyas. Mismo formato que missions.js.
// =============================================================
const mia = (e) => e.owner === 'player' || e.by === 'player';
const posada = (...tags) => (e) => tags.includes(e.tag);
const ancla = (k) => (g) => g.world.anchors[k];
const director = (g) => { const h = g.humans.list.find((x) => x.role === 'director'); return h && { x: h.pos.x, y: h.pos.y + 2, z: h.pos.z }; };

const PROPIAS = {
  patio: { id: 'patio', title: 'Vistas al patio', desc: 'Pósate en la balaustrada blanca del patio', where: () => ({ x: 0, y: 4.7, z: -5 }), event: 'land', filter: posada('railing'), goal: 1, reward: 15 },
  directorCaca: { id: 'directorCaca', title: 'Parte de incidencias', desc: 'Acierta al director', where: director, event: 'director', filter: (e) => e.que === 'caca', goal: 1, reward: 60 },
  timbre: { id: 'timbre', title: 'Ding, dong', desc: 'Llama al timbre de la entrada (E) y espera a que salga el director', where: () => ({ x: 1.9, y: 1.3, z: 18.9 }), event: 'director', filter: (e) => e.que === 'timbre', goal: 1, reward: 40 },
  directorCabeza: { id: 'directorCabeza', title: 'Reunión con dirección', desc: 'Pósate en la cabeza del director', where: director, event: 'ride', filter: (e) => e.human.role === 'director', goal: 1, reward: 60 },
  placas: { id: 'placas', title: 'Energía renovable', desc: 'Ensucia las placas solares de los mayores', where: () => ({ x: -3, y: 17, z: -45 }), event: 'splat', filter: (e) => mia(e) && e.tag === 'solar-panel', goal: 3, reward: 40 },
  mural: { id: 'mural', title: 'Crítica de arte', desc: 'Firma a tu manera el mural del aparcamiento', where: ancla('mural'), event: 'splat', filter: (e) => mia(e) && ['mural', 'mural-top'].includes(e.tag), goal: 1, reward: 40 },
  cornisas: { id: 'cornisas', title: 'Visita médica', desc: 'Pósate en una cornisa de la torre del hospital', where: () => ({ x: -42, y: 19, z: -20 }), event: 'land', filter: (e) => e.tag === 'ledge' && e.y > 7, goal: 1, reward: 30 },
  antena: { id: 'antena', title: 'Cima del barrio', desc: 'Pósate en la antena de la azotea del hospital', where: ancla('highestPoint'), event: 'land', filter: posada('antenna-top'), goal: 1, reward: 60 },
};

// Orden en que aparecen. Las que no están en PROPIAS salen de la plaza.
const ORDEN = [
  'eat', 'poopGround', 'patio', 'bathe', 'directorCaca', 'poopHuman', 'fly', 'steal', 'timbre', 'mural', 'placas', 'flock',
  'feeder', 'directorCabeza', 'poopCar', 'cornisas', 'antena', 'nest', 'lamp', 'rummage', 'court', 'civic', 'ride', 'rideCar',
  'photobomb', 'tip', 'balloon', 'feast', 'bomb', 'combo', 'catMiss', 'poopCat', 'rainFly', 'umbrella', 'night',
];

const RETOQUES = {
  poopGround: { desc: 'Haz caca (F o clic) en el patio' },
  bathe: { title: 'Spa de estudiantes', desc: 'Báñate en la fuente del patio', where: () => ({ x: 1.15, y: 0.5, z: 0 }) },
  steal: { title: 'Merienda robada', desc: 'Roba comida de una mesa del patio o de la terraza de los mayores' },
  court: { title: 'Amor de residencia' },
  tip: { desc: 'Pesca una moneda en la fuente y déjala en el sombrero del músico, junto al hospital (toca de día y sin lluvia)', where: (g) => (g.player.carried?.type !== 'coin' ? { x: 1.15, y: 0.5, z: 0 } : g.humans.list.some((h) => h.role === 'busker' && !h.away) && g.humans.hatPos) },
  balloon: { desc: 'Vuela contra el globo de un niño (juegan en la pista del parque)' },
  nest: { desc: 'Lleva 5 ramitas (caen bajo los árboles) a la azotea del hospital y construye tu nido' },
};

/** Lista de misiones de este mapa a partir de las de la plaza. */
export function misionesResidencia(plaza) {
  return ORDEN.map((id) => PROPIAS[id] || { ...plaza.find((m) => m.id === id), ...RETOQUES[id] });
}
