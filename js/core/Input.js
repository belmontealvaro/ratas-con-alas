// Entrada de teclado y ratón. Las acciones se mapean a teclas en BINDINGS,
// así se pueden reasignar sin tocar la lógica del juego.

export const BINDINGS = {
  forward:  ['KeyW', 'ArrowUp'],
  back:     ['KeyS', 'ArrowDown'],
  left:     ['KeyA', 'ArrowLeft'],
  right:    ['KeyD', 'ArrowRight'],
  run:      ['ShiftLeft', 'ShiftRight'],
  up:       ['Space'],
  down:     ['KeyC', 'KeyZ'],   // ¡nunca Ctrl! (Ctrl+W cierra la pestaña)
  interact: ['KeyE'],
  poop:     ['KeyF'],
  coo:      ['KeyQ'],
  drop:     ['KeyG'],
  sit:      ['KeyX'],
  help:     ['KeyH'],
  photo:    ['KeyP'],
};

const SALTO_MAX = 400;   // px por evento de ratón
const recorta = (v) => Math.max(-SALTO_MAX, Math.min(SALTO_MAX, v || 0));

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressed = new Set();   // pulsado este frame
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
    this.mouseButtons = new Set();
    this.mousePressed = new Set();
    this.locked = false;
    this.freeLook = false;  // modo alternativo si el navegador niega el bloqueo del puntero
    this.active = false;    // el juego está en marcha (no en menús)
    this.enabled = true;

    addEventListener('keydown', (e) => {
      if (!this.enabled || !this.active) return;
      if (e.ctrlKey || e.metaKey) return;   // atajos del navegador (Ctrl+S, Ctrl+F…), no del juego
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      // La repetición de una tecla mantenida la vuelve a dar por apretada, pero no cuenta como pulsación
      if (!this.down.has(e.code) && !e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => {
      this.down.delete(e.code);
      if (e.key === 'Meta') this.down.clear();   // macOS no avisa al soltar teclas mientras se pulsa Cmd
    });
    addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });

    canvas.addEventListener('mousedown', (e) => {
      if (!this.locked && !this.freeLook) return;
      this.mouseButtons.add(e.button);
      this.mousePressed.add(e.button);
    });
    addEventListener('mouseup', (e) => this.mouseButtons.delete(e.button));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.mouseX = 0.5; this.mouseY = 0.5;   // posición normalizada (modo sin captura)
    addEventListener('mousemove', (e) => {
      this.mouseX = e.clientX / innerWidth; this.mouseY = e.clientY / innerHeight;
      if (!this.locked && !(this.freeLook && this.active)) return;
      // Algunos navegadores sueltan de vez en cuando un salto enorme: se recorta
      this.mouseDX += recorta(e.movementX);
      this.mouseDY += recorta(e.movementY);
    });
    // En «muescas»: un ratón da ±1; un panel táctil, fracciones (si no, el zoom se dispara)
    addEventListener('wheel', (e) => {
      if (!this.active) return;
      const pixeles = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 100 : 1);
      this.wheel += Math.max(-1, Math.min(1, pixeles / 100));
    }, { passive: true });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) { this.freeLook = false; this._intento = null; }
      this.onLockChange?.(this.locked);
    });
  }

  requestLock() {
    // Un intento nuevo anula al anterior; así no quedan avisos ni escuchas viejas
    const intento = this._intento = {};
    const fallback = () => {
      if (this._intento !== intento || this.locked) return;
      this._intento = null;
      const first = !this._fellBack;
      this._fellBack = true;
      this.freeLook = true;
      this.onFallback?.(first);
    };
    try {
      if (!this.canvas.requestPointerLock) return fallback();
      const p = this.canvas.requestPointerLock();
      // Tras salir con Esc el navegador lo niega durante algo más de un segundo: se reintenta una vez
      if (p && p.catch) p.catch(() => { fallback(); setTimeout(() => this._reintenta(), 1400); });
      document.onpointerlockerror = fallback;
      setTimeout(fallback, 700);
    } catch (_) { fallback(); }
  }

  _reintenta() {
    if (this.locked || !this.active || !this.freeLook || document.hidden) return;
    this.canvas.requestPointerLock()?.catch?.(() => {});
  }

  // Suelta todo: al perder el foco, pausar o reanudar no debe quedar nada pulsado
  clear() {
    this.down.clear();
    this.mouseButtons.clear();
    this.endFrame();
  }

  isDown(action) { return BINDINGS[action].some((c) => this.down.has(c)); }
  wasPressed(action) { return BINDINGS[action].some((c) => this.pressed.has(c)); }

  axis(neg, pos) { return (this.isDown(pos) ? 1 : 0) - (this.isDown(neg) ? 1 : 0); }

  // Se llama al final de cada frame
  endFrame() {
    this.pressed.clear();
    this.mousePressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
  }
}
