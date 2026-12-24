// Pieza «cielo»: atmósfera, sol y luna, reflejos, niebla, lluvia y acabado de
// imagen realistas. Expone G.cielo.mojado (0..1), .noche (0..1) y .exposicion.
//  crear(game)     lo llama DayCycle   · crearPost(game)  lo llama PostFX
//  redondear(m)    puntos redondos para las partículas de FX
import * as THREE from 'three';
import { parchearSombreadores } from './parches.js';
import { Cielo } from './cielo.js';
import { Posprocesado } from './post.js';

export async function preparar(Q) {
  const nubes = await new THREE.TextureLoader().loadAsync(`assets/cielo/nubes_${Q.modelos > 1 ? '4k' : '2k'}.webp`);
  nubes.wrapS = THREE.RepeatWrapping; nubes.anisotropy = 4;
  parchearSombreadores();   // lo último que puede fallar: o entra todo, o nada
  let cielo = null, punto = null;
  return {
    crear(game) { game.nivel = Q; return (cielo = new Cielo(game, Q, nubes)); },
    crearPost: (game) => new Posprocesado(game, Q, cielo),
    get mojado() { return cielo?.mojado || 0; },
    get noche() { return cielo?.noche || 0; },
    get exposicion() { return cielo?.exposicion || 1; },
    /** 0 bajo techo … 1 al raso, en un punto del mundo. */
    alRaso: (p) => (cielo ? cielo.alturas.visible(p) : 1),
    redondear(material) {
      if (!punto) {
        const c = document.createElement('canvas'); c.width = c.height = 32;
        const g = c.getContext('2d'), d = g.createRadialGradient(16, 16, 1, 16, 16, 15);
        d.addColorStop(0, '#fff'); d.addColorStop(0.55, 'rgba(255,255,255,.85)'); d.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = d; g.fillRect(0, 0, 32, 32);
        punto = new THREE.CanvasTexture(c);
      }
      material.map = punto; material.size *= 0.55; material.needsUpdate = true;
    },
  };
}
