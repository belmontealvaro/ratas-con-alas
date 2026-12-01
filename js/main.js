// Punto de entrada.
import { Game } from './core/Game.js';

const canvas = document.getElementById('game');
const loading = document.getElementById('loading');

try {
  const game = new Game(canvas);
  game.init();
  game.start();
  window.__game = game;       // acceso para depurar desde la consola
  loading.classList.add('gone');
} catch (e) {
  console.error(e);
  loading.textContent = 'No se pudo arrancar el juego: ' + e.message;
}
