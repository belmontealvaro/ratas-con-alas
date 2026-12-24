// Punto de entrada.
import { Game } from './core/Game.js';
import { Q } from './graficos/registro.js';

const canvas = document.getElementById('game');
const loading = document.getElementById('loading');

try {
  if (Q.realista) {
    const { prepararGraficos } = await import('./graficos/index.js');
    await prepararGraficos((p) => { loading.textContent = `Cargando gráficos… ${Math.round(p * 100)} %`; });
    loading.textContent = 'Construyendo el barrio…';
    await new Promise((r) => setTimeout(r, 30));   // deja pintar el aviso
  }
  const game = new Game(canvas);
  game.init();
  if (Q.realista) {
    loading.textContent = 'Preparando la luz…';
    await new Promise((r) => setTimeout(r, 30));
    const { calentar } = await import('./graficos/calentar.js');
    await calentar(game).catch((e) => console.warn('[Gráficos] arranque sin precompilar:', e));
  }
  game.start();
  window.__game = game;       // acceso para depurar desde la consola
  loading.classList.add('gone');
} catch (e) {
  console.error(e);
  loading.textContent = 'No se pudo arrancar el juego: ' + e.message;
}
