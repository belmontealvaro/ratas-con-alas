// Compila los sombreadores en paralelo antes del primer fotograma. Sin esto la
// tarjeta los compila de uno en uno y el arranque se congela decenas de segundos.
import * as THREE from 'three';

const ESPERA_MAX = 90000;   // ms; si algo se atasca, se arranca igualmente

export async function calentar(game) {
  const r = game.renderer, destino = game.postfx?.enabled ? game.postfx.escena : null;
  game.step(0.001);                 // deja luces, niebla y reflejos como en el juego
  game._menuCamera();
  const muestras = estrenos(game);
  r.setRenderTarget(destino || null);   // el destino forma parte de la clave del sombreador
  const listo = r.compileAsync(game.scene, game.camera);
  r.setRenderTarget(null);
  await Promise.race([listo, new Promise((s) => setTimeout(s, ESPERA_MAX))]);

  // Un fotograma sin recorte sube todas las texturas y mallas: evita tirones al volar por primera vez
  const recortados = [];
  game.scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; recortados.push(o); } });
  try { game.postfx ? game.postfx.render() : r.render(game.scene, game.camera); }
  finally { for (const o of recortados) o.frustumCulled = true; muestras.removeFromParent(); }
}

// Lo que no está en la escena al empezar pero saldrá jugando (la caca y su mancha):
// si se compila al usarlo por primera vez, el primer disparo da un tirón.
function estrenos(game) {
  const g = new THREE.Group(), p = game.poop;
  if (p) for (const [geo, mat, sombra] of [[p.dropGeo, p.dropMat, true], [p.splatGeo, p.splatMat, false]]) {
    const m = new THREE.Mesh(geo, mat); m.castShadow = sombra; m.receiveShadow = !sombra; g.add(m);
  }
  g.position.copy(game.camera.position);
  game.scene.add(g);
  return g;
}
