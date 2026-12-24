// Punto de entrada. Todo se importa con await para poder explicar qué falla
// (sin conexión, sin WebGL…) en vez de quedarse en la pantalla de carga.
const canvas = document.getElementById('game');
const loading = document.getElementById('loading');
const overlay = document.getElementById('overlay');
const TARDA = 15000;   // ms sin terminar de descargar el código: se avisa

const pinta = () => new Promise((r) => setTimeout(r, 30));   // deja ver el texto antes de un paso pesado
const texto = (t) => { loading.querySelector('.carga').textContent = t; };

function hayWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();   // no gastar uno de los pocos que deja el navegador
    return !!gl;
  } catch (_) { return false; }
}

/** Cambia la pantalla de carga por una explicación con botones: [texto, acción] */
function explicar(titulo, detalle, botones) {
  const caja = document.createElement('div');
  caja.className = 'fallo';
  caja.setAttribute('role', 'alert');
  const h = document.createElement('h2'); h.textContent = titulo;
  const p = document.createElement('p'); p.textContent = detalle;
  caja.append(h, p, ...botones.map(([t, accion]) => {
    const b = document.createElement('button');
    b.textContent = t; b.onclick = accion;
    return b;
  }));
  loading.replaceChildren(caja);
  loading.classList.remove('gone');
  caja.querySelector('button').focus();
}

const reintentar = ['Reintentar', () => location.reload()];
const borrarTodo = ['Borrar ajustes y partidas guardadas', () => {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('palomas.')) localStorage.removeItem(k); } catch (_) {}
  location.href = location.pathname;   // también sin parámetros raros en la dirección
}];

async function cargarCodigo() {
  const lento = setTimeout(() => texto('Sigue descargando… Si no avanza, revisa tu conexión.'), TARDA);
  try {
    const [, { Game }, { Q }] = await Promise.all([import('three'), import('./core/Game.js'), import('./graficos/registro.js')]);
    return { Game, Q };
  } catch (e) {
    // Descarga fallida (cada navegador lo dice a su manera), no un error del código
    if (/fetch|import|load|module/i.test(e.message)) e.descarga = true;
    throw e;
  } finally { clearTimeout(lento); }
}

// Si el controlador de la tarjeta se reinicia, la imagen se queda congelada
function vigilarContexto(game) {
  canvas.addEventListener('webglcontextlost', () => {
    if (game.started && !game.paused) game.hud?.showMenu();
    explicar('La tarjeta gráfica se ha reiniciado', 'Tu progreso está guardado. Recarga para seguir; si se repite, elige gráficos en «Clásico».', [reintentar]);
  });
}

try {
  if (!hayWebGL()) throw Object.assign(new Error('Sin WebGL 2'), { webgl: true });
  const { Game, Q } = await cargarCodigo();
  if (Q.realista) {
    const { prepararGraficos } = await import('./graficos/index.js');
    await prepararGraficos((p) => texto(`Cargando gráficos… ${Math.round(p * 100)} %`));
    texto('Construyendo el barrio…');
    await pinta();
  }
  const game = new Game(canvas);
  game.init();
  if (Q.realista) {
    texto('Preparando la luz…');
    await pinta();
    const { calentar } = await import('./graficos/calentar.js');
    await calentar(game).catch((e) => console.warn('[Gráficos] arranque sin precompilar:', e));
  }
  game.start();
  window.__game = game;       // acceso para depurar desde la consola
  vigilarContexto(game);
  overlay.inert = false;
  loading.classList.add('gone');
  document.getElementById('play').focus({ preventScroll: true });
} catch (e) {
  console.error(e);
  if (e.webgl) explicar('Este navegador no puede dibujar en 3D', 'El juego necesita WebGL 2. Activa la aceleración por hardware en los ajustes del navegador, actualízalo o prueba con otro.', [reintentar]);
  else if (e.descarga) explicar('No se ha podido descargar el juego', 'Hace falta conexión a internet para cargar Three.js. Comprueba la red (o si algo bloquea cdn.jsdelivr.net) y vuelve a intentarlo.', [reintentar]);
  else explicar('No se ha podido arrancar el juego', `Prueba a recargar. Si sigue igual, puede que los datos guardados estén dañados. Detalle: ${e.message}`, [reintentar, borrarTodo]);
}
