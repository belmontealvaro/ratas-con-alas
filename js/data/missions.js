// =============================================================
//  MISIONES — solo datos. Para añadir una, copia una entrada.
//  event:  nombre del evento del EventBus que cuenta progreso
//  filter: (payload, game) => bool  — qué eventos cuentan
//  check:  (game) => bool           — alternativa sondeada cada frame
//  valor:  (game) => número         — para metas que suben y bajan (se ve en el contador)
//  distinto: (payload, game) => clave — lo mismo no cuenta dos veces
//  goal:   cuántas veces
//  reward: puntos
// =============================================================
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { MAPA } from '../world/layout.js';
import { misionesResidencia } from './misiones-residencia.js';

const mine = (e) => e.owner === 'player' || e.by === 'player';
const LANDS = (...tags) => (e) => tags.includes(e.tag);
// where(game) -> {x,y,z}: punto al que apunta el indicador de la misión (opcional)
const A = (k) => (g) => g.world.anchors[k];
const INTER = (id) => (g) => { const i = g.world.interactables.find((x) => x.id === id); return i && i.pos; };

// El más cercano a la paloma de una lista (punto = dónde está cada uno)
function masCerca(g, lista, punto = (x) => x) {
  let mejor = null, d = Infinity;
  for (const x of lista) {
    const p = punto(x), dx = Math.hypot(p.x - g.player.pos.x, p.z - g.player.pos.z);
    if (dx < d) { d = dx; mejor = x; }
  }
  return mejor;
}
const sobre = (x, alto) => x && { x: x.pos.x, y: x.pos.y + alto, z: x.pos.z };
const GENTE = (vale) => (g) => sobre(masCerca(g, g.humans.list.filter((h) => !h.away && vale(h)), (h) => h.pos), 2);
const ROLE = (r) => GENTE((h) => h.role === r);
const PEATON = GENTE((h) => !h.seat);
const COCHE = (g, vale = () => true) => sobre(masCerca(g, g.cars.list.filter(vale), (c) => c.pos), 1.5);
const GATO = (g) => sobre(masCerca(g, g.cats.list, (c) => c.pos), 0.5);
const OBJETO = (...tipos) => (g) => g.items.nearest(g.player.pos, 200, (i) => tipos.includes(i.type) && i.grounded && !i.keep)?.pos;
const FUENTE = { x: 2.7, y: 0.5, z: 0 };

// Claves de las misiones que piden cosas distintas, y su sitio más cercano sin hacer
const visto = (g, id, clave) => g.missions.state.get(id).vistos.includes(clave);
const papeleras = (g) => g.world.interactables.filter((i) => i.id === 'bin');
const papelera = (e, g) => papeleras(g).indexOf(masCerca(g, papeleras(g), (i) => i.pos));
const farola = (e, g) => g.world.anchors.lampPositions.indexOf(masCerca(g, g.world.anchors.lampPositions));
const COMIDAS = ['croissant', 'churro', 'fry'];
const PAPELES = ['paper', 'butt'];

// Palomas en el suelo; para la bandada, donde haya un grupo que pueda oírte
const enSuelo = (g) => g.npcs.list.filter((n) => n.state !== 'fly' && n.pos.y < 1);
function grupo(g) {
  const l = enSuelo(g), oyen = (n) => l.filter((o) => o.pos.distanceTo(n.pos) < CONFIG.npcPigeons.followCooRadius).length;
  return sobre(masCerca(g, l.filter((n) => oyen(n) >= 5), (n) => n.pos) || masCerca(g, l, (n) => n.pos), 0.3);
}
// Centro del tramo de cable más cercano
function cable(g) {
  const P = g.world.anchors.poles || [], tramos = [];
  for (let i = 1; i < P.length; i++) if (P[i].z === P[i - 1].z) tramos.push({ x: (P[i].x + P[i - 1].x) / 2, y: P[i].h, z: P[i].z });
  return masCerca(g, tramos);
}

const PLAZA = [
  { id: 'eat', title: 'Primer bocado', desc: 'Come 5 migas o pipas (E)', where: OBJETO('crumb', 'seeds'), event: 'eat', filter: (e) => mine(e) && ['crumb', 'seeds'].includes(e.type), goal: 5, reward: 20 },
  { id: 'fly', title: 'Alas al viento', desc: 'Despega (Espacio) y aterriza en un banco', where: (g) => masCerca(g, g.world.anchors.benches)?.seat, event: 'land', filter: LANDS('bench', 'bench-back'), goal: 1, reward: 15 },
  { id: 'poopGround', title: 'Marcar territorio', desc: 'Haz caca (F o clic) en la plaza', event: 'splat', filter: (e) => mine(e), goal: 3, reward: 10 },
  { id: 'statueHead', title: 'Sombrero de plumas', desc: 'Pósate en la cabeza de Don Anselmo', where: (g) => { const s = g.world.anchors.statue; return { x: s.x, y: s.headY, z: s.z }; }, event: 'land', filter: LANDS('statue-head'), goal: 1, reward: 30 },
  { id: 'poopHuman', title: 'Bautizo', desc: 'Acierta a un peatón con una caca', where: PEATON, event: 'splat', filter: (e) => mine(e) && (e.kind === 'human' || e.kind === 'kid'), goal: 1, reward: 40 },
  { id: 'bathe', title: 'Spa municipal', desc: 'Báñate en la fuente', where: () => FUENTE, event: 'bathe', goal: 1, reward: 20 },
  { id: 'steal', title: 'Desayuno robado', desc: 'Roba comida de la terraza del café', where: (g) => masCerca(g, g.items.list.filter((i) => i.keep), (i) => i.pos)?.pos, event: 'steal', filter: (e) => e.by === 'player', goal: 1, reward: 50 },
  { id: 'flock', title: 'Líder de la bandada', desc: 'Arrulla (Q) hasta que te sigan 5 palomas a la vez', where: grupo, valor: (g) => g.npcs?.followers.length || 0, goal: 5, reward: 50 },
  { id: 'poopCar', title: 'Lavado gratis', desc: 'Caga en 3 coches distintos', where: (g) => COCHE(g, (c, i) => !visto(g, 'poopCar', i)), event: 'splat', filter: (e) => mine(e) && e.kind === 'car', distinto: (e, g) => g.cars.list.indexOf(e.target.car), goal: 3, reward: 40 },
  { id: 'poopStatue', title: 'Tradición centenaria', desc: 'Caga sobre la estatua', where: (g) => { const s = g.world.anchors.statue; return { x: s.x, y: s.headY, z: s.z }; }, event: 'splat', filter: (e) => mine(e) && e.kind === 'statue', goal: 3, reward: 30 },
  { id: 'wire', title: 'Funambulista', desc: 'Pósate en un cable', where: cable, event: 'land', filter: LANDS('wire'), goal: 1, reward: 25 },
  { id: 'bell', title: 'Campanera', desc: 'Sube al campanario y toca la campana (E)', where: INTER('bell'), event: 'bell', filter: (e) => !e.auto, goal: 1, reward: 50 },
  { id: 'top', title: 'Cima del barrio', desc: 'Pósate en la cruz del campanario', where: A('highestPoint'), event: 'land', filter: LANDS('cross', 'spire'), goal: 1, reward: 60 },
  { id: 'ride', title: 'Taxi humano', desc: 'Aterriza en la cabeza de alguien', where: PEATON, event: 'ride', goal: 1, reward: 40 },
  { id: 'rideCar', title: 'Copiloto', desc: 'Aterriza en el techo de un coche', where: (g) => COCHE(g), event: 'ride-car', goal: 1, reward: 40 },
  { id: 'rummage', title: 'Rebuscadora', desc: 'Rebusca en 2 papeleras distintas (E)', where: (g) => masCerca(g, papeleras(g).filter((b, i) => !visto(g, 'rummage', i)), (i) => i.pos)?.pos, event: 'rummage', distinto: papelera, goal: 2, reward: 20 },
  { id: 'court', title: 'Amor en la plaza', desc: 'Corteja a 3 palomas distintas (E junto a una)', where: (g) => sobre(masCerca(g, enSuelo(g).filter((n) => !visto(g, 'court', g.npcs.list.indexOf(n))), (n) => n.pos), 0.3), event: 'court', distinto: (e, g) => g.npcs.list.indexOf(e.npc), goal: 3, reward: 40 },
  { id: 'civic', title: 'Paloma cívica', desc: 'Tira un papel o una colilla a la papelera', where: (g) => (PAPELES.includes(g.player.carried?.type) ? masCerca(g, papeleras(g), (i) => i.pos)?.pos : OBJETO(...PAPELES)(g)), event: 'binned', goal: 1, reward: 60 },
  { id: 'lamp', title: 'Vigía', desc: 'Pósate en 4 farolas distintas', where: (g) => masCerca(g, g.world.anchors.lampPositions.filter((l, i) => !visto(g, 'lamp', i))), event: 'land', filter: LANDS('lamp'), distinto: farola, goal: 4, reward: 30 },
  { id: 'bomb', title: 'Bombardeo', desc: 'Acierta 5 veces a la gente', where: PEATON, event: 'splat', filter: (e) => mine(e) && (e.kind === 'human' || e.kind === 'kid'), goal: 5, reward: 80 },
  { id: 'feast', title: 'Atracón', desc: 'Cómete un cruasán, un churro y una patata', where: (g) => { const f = COMIDAS.filter((t) => !visto(g, 'feast', t)); return f.includes(g.player.carried?.type) ? null : (g.items.nearest(g.player.pos, 200, (i) => f.includes(i.type)) || masCerca(g, papeleras(g), (i) => i.pos)).pos; }, event: 'eat', filter: (e) => mine(e) && COMIDAS.includes(e.type), distinto: (e) => e.type, goal: 3, reward: 40 },
  { id: 'deliver', title: 'Paloma mensajera', desc: 'Coge un periódico del quiosco y suéltalo junto a quien lee en un banco (de día y sin lluvia)', where: (g) => (g.player.carried?.type === 'newspaper' ? ROLE('reader')(g) : INTER('kiosk')(g)), event: 'deliver', goal: 1, reward: 70 },
  { id: 'photobomb', title: 'Photobomb', desc: 'Sal en la foto de un turista (ponte entre su cámara y lo que fotografía)', where: (g) => { const ts = g.humans.list.filter((h) => h.role === 'tourist' && !h.away), t = ts.find((h) => h.photo) || ts[0]; return t && { x: t.pos.x, y: t.pos.y + 2, z: t.pos.z }; }, event: 'photobomb', goal: 1, reward: 50 },
  { id: 'feeder', title: 'Pide con arte', desc: 'Arrulla (Q) junto a la señora de las migas (sale de día y sin lluvia)', where: ROLE('feeder'), event: 'coo', filter: (e, g) => e.by === 'player' && g.humans.list.some((h) => h.role === 'feeder' && !h.away && h.pos.distanceTo(e.pos) < 4.5), goal: 1, reward: 20 },
  { id: 'balloon', title: 'Pinchaglobos', desc: 'Vuela contra el globo de un niño', where: (g) => { const k = g.humans.list.find((h) => h.isKid && h.balloon?.visible && !h.away); return k && k.balloonBall.getWorldPosition(new THREE.Vector3()); }, event: 'balloon', goal: 1, reward: 35 },
  { id: 'tip', title: 'Mecenas', desc: 'Pesca una moneda en la fuente y déjala en el sombrero del músico (toca de día y sin lluvia)', where: (g) => (g.player.carried?.type === 'coin' ? ROLE('busker')(g) && g.humans.hatPos : FUENTE), event: 'tip', goal: 1, reward: 60 },
  { id: 'nest', title: 'Hogar, dulce hogar', desc: 'Lleva 5 ramitas (caen bajo los árboles) al campanario y construye tu nido', where: (g) => (g.player.carried?.type === 'twig' ? g.nest?.pos : g.items.nearest(g.player.pos, 80, (i) => i.type === 'twig')?.pos), check: (g) => g.nest?.built, goal: 1, reward: 80 },
  { id: 'combo', title: 'Racha de mala suerte (ajena)', desc: 'Encadena 3 aciertos a la gente, sin pasar 8 s entre uno y otro', where: PEATON, event: 'combo', filter: (e) => e.n >= 3, goal: 1, reward: 80 },
  { id: 'catMiss', title: 'Siete vidas… las tuyas', desc: 'Deja que el gato te aceche en el suelo y echa a volar cuando salte', where: GATO, event: 'cat-miss', goal: 1, reward: 40 },
  { id: 'poopCat', title: 'Venganza felina', desc: 'Caga encima del gato', where: GATO, event: 'splat', filter: (e) => mine(e) && e.kind === 'cat', goal: 1, reward: 60 },
  { id: 'rainFly', title: 'Ni la lluvia me para', desc: 'Vuela bajo la lluvia (o pulsa L para que llueva)', check: (g) => g.weather?.raining && g.player.flying, goal: 1, reward: 30 },
  { id: 'umbrella', title: 'Paraguas inútil', desc: 'Caga en un paraguas abierto', where: GENTE((h) => h.model.umbrella.visible), event: 'splat', filter: (e) => mine(e) && e.kind === 'umbrella', goal: 1, reward: 30 },
  { id: 'night', title: 'Ave nocturna', desc: 'Vuela de noche (desde las 20:30) por encima de 15 m', check: (g) => g.day?.isNight && g.player.flying && g.player.pos.y > 15, goal: 1, reward: 50 },
];

export const MISSIONS = MAPA.id === 'residencia' ? misionesResidencia(PLAZA) : PLAZA;
