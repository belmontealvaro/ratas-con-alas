// El director de la residencia: ronda por el patio, protesta si la
// paloma lo ensucia y sale a la puerta cuando alguien llama al timbre.
import { rand, chance } from '../../../core/utils.js';

// Ronda alrededor de la fuente; por el zaguán se llega a la puerta de la calle
const RONDA = [[-3.3, 3.3], [-3.3, -3.3], [3.3, -3.3], [3.3, 3.3]];
const ENTRADA = [0, 3.6];            // arco del zaguán, visto desde el patio
const PUERTA = [0, 17.8];
const ESQUINA = 3.3, FRENTE = 3;
const PATIO = 8.2, TECHO = 5;       // más arriba (tejados) no se entera

const FRASES = {
  pooped: ['¡La camisa nueva!', '¡Esto va al parte de incidencias!', '¡A ti te rescindo el contrato!', '¡Con el día de puertas abiertas que tengo!'],
  head: ['¿Tú pagas mensualidad?', '¡Las visitas, hasta las diez!', 'Ni se te ocurra…'],
  patio: ['¡Que acaban de fregar!', '¡En mi patio no!', '¡Eso lo limpias tú!', 'Las normas de convivencia, por favor…'],
  timbre: ['¿Sí? ¿Quién es?', '¡Otra vez la paloma!', 'No aceptamos publicidad… ni palomas'],
  ronda: ['Buenos días, chicos', '¿Quién ha dejado esto aquí?', 'Todo en orden', 'Ese volumen, por favor'],
  saludo: ['Hombre, la nueva inquilina', 'A ti no te he hecho yo contrato'],
};

export const director = {
  model: { director: true },
  umbrella: true,
  frases: FRASES,

  spawn(mgr) {
    const g = mgr.game, h = mgr.add('director');
    h.baseSpeed = 1.15;
    h.pos.set(RONDA[0][0], 0, RONDA[0][1]);
    h.ruta = [];
    h.paso = 1;
    h.pausa = 0;
    irA(h, RONDA[1]);

    g.events.on('timbre', () => {
      if (h.enPuerta) { h.say(FRASES.timbre); return; }
      h.enPuerta = true; h.pausa = 0;
      h.ruta = [...rodeo(h.pos), PUERTA];
      irA(h, h.ruta.shift());
    });
    g.events.on('splat', (e) => {
      if (e.owner !== 'player' || e.kind === 'human' || (h.siguienteQueja || 0) > g.time) return;
      if (Math.abs(e.point.x) > PATIO || Math.abs(e.point.z) > PATIO || e.point.y > TECHO || h.pos.distanceTo(e.point) > 12) return;
      h.siguienteQueja = g.time + 5;
      h.say(FRASES.patio);
    });
  },

  onPooped(h) { h.game.events.emit('director', { que: 'caca' }); },

  update(h, dt) {
    const p = h.game.player;
    if (!h.saludado && h.game.started && h.pos.distanceTo(p.pos) < 5) { h.saludado = true; h.say(FRASES.saludo, 3); }
    if (h.pausa > 0) {
      h.pausa -= dt; h.stand(dt);
      if (h.pausa <= 0 && h.enPuerta) { h.enPuerta = false; h.paso = 2; irA(h, ENTRADA); }
      return;
    }
    if (!h.walk(dt)) return;
    if (h.ruta.length) { irA(h, h.ruta.shift()); return; }
    if (h.enPuerta) { h.pausa = 5; h.say(FRASES.timbre, 3); h.game.events.emit('director', { que: 'timbre' }); return; }
    irA(h, RONDA[h.paso = (h.paso + 1) % RONDA.length]);
    if (chance(0.35)) h.pausa = rand(2, 5);
    if (chance(0.12)) h.say(FRASES.ronda, 2.4);
  },
};

// Esquinas por las que pasar para llegar al zaguán sin pisar la fuente
function rodeo({ x, z }) {
  if (z > ENTRADA[1]) return [];      // ya está en el zaguán
  if (z > FRENTE) return [ENTRADA];
  const lado = x < 0 ? -ESQUINA : ESQUINA;
  return Math.abs(x) < FRENTE ? [[lado, -ESQUINA], [lado, ESQUINA], ENTRADA] : [[lado, ESQUINA], ENTRADA];
}

function irA(h, [x, z]) { h.goal = { x, z }; }
