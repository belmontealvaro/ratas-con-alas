// =============================================================
//  MISIONES — solo datos. Para añadir una, copia una entrada.
//  event:  nombre del evento del EventBus que cuenta progreso
//  filter: (payload, game) => bool  — qué eventos cuentan
//  check:  (game) => bool           — alternativa sondeada cada frame
//  goal:   cuántas veces
//  reward: puntos
// =============================================================
import * as THREE from 'three';
import { MAPA } from '../world/layout.js';
import { misionesResidencia } from './misiones-residencia.js';

const mine = (e) => e.owner === 'player' || e.by === 'player';
const LANDS = (...tags) => (e) => tags.includes(e.tag);
// where(game) -> {x,y,z}: punto al que apunta el indicador de la misión (opcional)
const A = (k) => (g) => g.world.anchors[k];
const INTER = (id) => (g) => { const i = g.world.interactables.find((x) => x.id === id); return i && i.pos; };
const ROLE = (r) => (g) => { const h = g.humans.list.find((x) => x.role === r && !x.away); return h && { x: h.pos.x, y: h.pos.y + 2, z: h.pos.z }; };

const PLAZA = [
  { id: 'eat', title: 'Primer bocado', desc: 'Come 5 migas o pipas (E)', where: (g) => g.items.nearest(g.player.pos, 40, (i) => ['crumb', 'seeds'].includes(i.type) && i.grounded)?.pos, event: 'eat', filter: (e) => mine(e) && ['crumb', 'seeds'].includes(e.type), goal: 5, reward: 20 },
  { id: 'fly', title: 'Alas al viento', desc: 'Despega (Espacio) y aterriza en un banco', where: (g) => { const p = g.player.pos; let b = null, bd = 1e9; for (const x of g.world.anchors.benches) { const d = Math.hypot(x.x - p.x, x.z - p.z); if (d < bd) { bd = d; b = x.seat; } } return b; }, event: 'land', filter: LANDS('bench', 'bench-back'), goal: 1, reward: 15 },
  { id: 'poopGround', title: 'Marcar territorio', desc: 'Haz caca (F o clic) en la plaza', event: 'splat', filter: (e) => mine(e), goal: 3, reward: 10 },
  { id: 'statueHead', title: 'Sombrero de plumas', desc: 'Pósate en la cabeza de Don Anselmo', where: (g) => { const s = g.world.anchors.statue; return { x: s.x, y: s.headY, z: s.z }; }, event: 'land', filter: LANDS('statue-head'), goal: 1, reward: 30 },
  { id: 'poopHuman', title: 'Bautizo', desc: 'Acierta a un peatón desde el aire', event: 'splat', filter: (e) => mine(e) && (e.kind === 'human' || e.kind === 'kid'), goal: 1, reward: 40 },
  { id: 'bathe', title: 'Spa municipal', desc: 'Báñate en la fuente', where: (g) => ({ x: 2, y: 0.5, z: 0 }), event: 'bathe', goal: 1, reward: 20 },
  { id: 'steal', title: 'Desayuno robado', desc: 'Roba comida de la terraza del café', where: ROLE('diner'), event: 'steal', filter: (e) => e.by === 'player', goal: 1, reward: 50 },
  { id: 'flock', title: 'Líder de la bandada', desc: 'Arrulla (Q) hasta que te sigan 5 palomas', check: (g) => (g.npcs?.followers.length || 0) >= 5, goal: 1, reward: 50 },
  { id: 'poopCar', title: 'Lavado gratis', desc: 'Caga en 3 coches', event: 'splat', filter: (e) => mine(e) && e.kind === 'car', goal: 3, reward: 40 },
  { id: 'poopStatue', title: 'Tradición centenaria', desc: 'Caga sobre la estatua', where: (g) => { const s = g.world.anchors.statue; return { x: s.x, y: s.headY, z: s.z }; }, event: 'splat', filter: (e) => mine(e) && e.kind === 'statue', goal: 3, reward: 30 },
  { id: 'wire', title: 'Funambulista', desc: 'Pósate en un cable', event: 'land', filter: LANDS('wire'), goal: 1, reward: 25 },
  { id: 'bell', title: 'Campanera', desc: 'Sube al campanario y toca la campana (E)', where: INTER('bell'), event: 'bell', filter: (e) => !e.auto, goal: 1, reward: 50 },
  { id: 'top', title: 'Cima del barrio', desc: 'Pósate en la cruz del campanario', where: A('highestPoint'), event: 'land', filter: LANDS('cross', 'spire'), goal: 1, reward: 60 },
  { id: 'ride', title: 'Taxi humano', desc: 'Aterriza en la cabeza de alguien', event: 'ride', goal: 1, reward: 40 },
  { id: 'rideCar', title: 'Copiloto', desc: 'Viaja en el techo de un coche', event: 'ride-car', goal: 1, reward: 40 },
  { id: 'rummage', title: 'Rebuscadora', desc: 'Rebusca en 2 papeleras', where: (g) => { const p = g.player.pos; let b = null, bd = 1e9; for (const i of g.world.interactables) if (i.id === 'bin') { const d = Math.hypot(i.pos.x - p.x, i.pos.z - p.z); if (d < bd) { bd = d; b = i.pos; } } return b; }, event: 'rummage', goal: 2, reward: 20 },
  { id: 'court', title: 'Amor en la plaza', desc: 'Corteja a 3 palomas (E junto a una)', event: 'court', goal: 3, reward: 40 },
  { id: 'civic', title: 'Paloma cívica', desc: 'Tira un papel o una colilla a la papelera', event: 'binned', goal: 1, reward: 60 },
  { id: 'lamp', title: 'Vigía', desc: 'Pósate en 4 farolas distintas', event: 'land', filter: LANDS('lamp'), goal: 4, reward: 30 },
  { id: 'bomb', title: 'Bombardeo', desc: 'Acierta a 5 peatones', event: 'splat', filter: (e) => mine(e) && (e.kind === 'human' || e.kind === 'kid'), goal: 5, reward: 80 },
  { id: 'feast', title: 'Atracón', desc: 'Cómete un cruasán, un churro y una patata', event: 'eat', filter: (e) => mine(e) && ['croissant', 'churro', 'fry'].includes(e.type), goal: 3, reward: 40 },
  { id: 'deliver', title: 'Paloma mensajera', desc: 'Coge un periódico del quiosco y suéltalo junto a quien lee en un banco', where: (g) => (g.player.carried?.type === 'newspaper' ? ROLE('reader')(g) : INTER('kiosk')(g)), event: 'deliver', goal: 1, reward: 70 },
  { id: 'photobomb', title: 'Photobomb', desc: 'Sal en la foto de un turista (ponte entre su cámara y lo que fotografía)', where: (g) => { const ts = g.humans.list.filter((h) => h.role === 'tourist' && !h.away), t = ts.find((h) => h.photo) || ts[0]; return t && { x: t.pos.x, y: t.pos.y + 2, z: t.pos.z }; }, event: 'photobomb', goal: 1, reward: 50 },
  { id: 'feeder', title: 'Pide con arte', desc: 'Arrulla (Q) junto a la señora de las migas', event: 'coo', filter: (e, g) => e.by === 'player' && g.humans.list.some((h) => h.role === 'feeder' && !h.away && h.pos.distanceTo(e.pos) < 4.5), goal: 1, reward: 20 },
  { id: 'balloon', title: 'Pinchaglobos', desc: 'Vuela contra el globo de un niño', where: (g) => { const k = g.humans.list.find((h) => h.isKid && h.balloon?.visible && !h.away); return k && k.balloonBall.getWorldPosition(new THREE.Vector3()); }, event: 'balloon', goal: 1, reward: 35 },
  { id: 'tip', title: 'Mecenas', desc: 'Pesca una moneda en la fuente y déjala en el sombrero del músico', where: (g) => (g.player.carried?.type === 'coin' ? g.humans.hatPos : { x: 2, y: 0.5, z: 0 }), event: 'tip', goal: 1, reward: 60 },
  { id: 'nest', title: 'Hogar, dulce hogar', desc: 'Lleva 5 ramitas (caen bajo los árboles) al campanario y construye tu nido', where: (g) => (g.player.carried?.type === 'twig' ? g.nest?.pos : g.items.nearest(g.player.pos, 80, (i) => i.type === 'twig')?.pos), event: 'nest-built', goal: 1, reward: 80 },
  { id: 'combo', title: 'Racha de mala suerte (ajena)', desc: 'Acierta a 3 personas seguidas, sin pasar 8 s entre una y otra', event: 'combo', filter: (e) => e.n >= 3, goal: 1, reward: 80 },
  { id: 'catMiss', title: 'Siete vidas… las tuyas', desc: 'Esquiva el salto del gato', event: 'cat-miss', goal: 1, reward: 40 },
  { id: 'poopCat', title: 'Venganza felina', desc: 'Caga encima del gato', event: 'splat', filter: (e) => mine(e) && e.kind === 'cat', goal: 1, reward: 60 },
  { id: 'rainFly', title: 'Ni la lluvia me para', desc: 'Vuela bajo la lluvia (o pulsa L para que llueva)', check: (g) => g.weather?.raining && g.player.flying, goal: 1, reward: 30 },
  { id: 'umbrella', title: 'Paraguas inútil', desc: 'Caga en un paraguas abierto', event: 'splat', filter: (e) => mine(e) && e.kind === 'umbrella', goal: 1, reward: 30 },
  { id: 'night', title: 'Ave nocturna', desc: 'Vuela de noche por encima de 15 m', check: (g) => g.day?.isNight && g.player.flying && g.player.pos.y > 15, goal: 1, reward: 50 },
];

export const MISSIONS = MAPA.id === 'residencia' ? misionesResidencia(PLAZA) : PLAZA;
