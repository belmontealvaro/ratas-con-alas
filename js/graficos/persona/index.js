// Personas realistas: avatares de Microsoft Rocketbox (MIT) animados por código.
//   G.persona.crear({ kid, granny, tourist, busker, director, rol }) → misma interfaz que HumanModel
import { cargarAvatares, material } from './carga.js';
import { Persona } from './Persona.js';

const papelDe = (o) => (o.kid ? 'peque' : o.director ? 'director' : o.busker ? 'musico' : o.tourist ? 'turista'
  : o.granny ? (o.rol === 'diner' ? 'mayor' : 'abuela') : 'calle');

export async function preparar(Q) {
  const avatares = await cargarAvatares(Q);
  const mazos = {};

  // Reparte avatar + color sin repetir hasta agotar las combinaciones (primero, una vuelta de avatares distintos)
  function repartir(papel) {
    if (!mazos[papel]?.length) {
      const lista = Object.values(avatares).filter((a) => a.papeles.includes(papel));
      const rondas = Math.max(...lista.map((a) => a.tintes.length));
      mazos[papel] = [];
      for (let r = 0; r < rondas; r++) mazos[papel].push(...barajar(lista.filter((a) => r < a.tintes.length).map((a) => [a, a.tintes[r]])));
    }
    return mazos[papel].shift();
  }

  return {
    avatares,
    crear(opts = {}) {
      const [av, tinte] = repartir(papelDe(opts));
      return new Persona(av, material(av, tinte), opts);
    },
  };
}

function barajar(l) {
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}
