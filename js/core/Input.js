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
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => { this.down.clear(); this.mouseButtons.clear(); });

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
      this.mouseDX += e.movementX || 0;
      this.mouseDY += e.movementY || 0;
    });
    addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) this.freeLook = false;
      this.onLockChange?.(this.locked);
    });
  }

  requestLock() {
    let done = false;
    const fallback = () => {
      if (done || this.locked) return;
      done = true;
      const first = !this._fellBack;
      this._fellBack = true;
      this.freeLook = true;
      this.onFallback?.(first);
    };
    try {
      if (!this.canvas.requestPointerLock) return fallback();
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(fallback);
      document.addEventListener('pointerlockerror', fallback, { once: true });
      setTimeout(fallback, 700);
    } catch (_) { fallback(); }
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
