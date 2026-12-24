// Indicador de misión: señala el objetivo sobre la imagen y, si no se ve,
// desde el borde de la pantalla. El minimapa lee aquí el mismo objetivo.
import * as THREE from 'three';

const BORDE = 40;          // px del indicador al borde de la pantalla
const ANCHO_TEXTO = 260;   // px reservados para su texto; más a la derecha, va al otro lado

export class Indicador {
  constructor(game) {
    this.game = game;
    this.el = document.getElementById('beacon');
    this.flecha = this.el.querySelector('i');
    this.texto = this.el.querySelector('span');
    this.objetivo = null;   // { mision, sitio }
    this._tarjetas = [];    // rectángulos que el indicador no debe pisar desde el borde
    this._fijas = ['.stats', '#missions', '#minimap'].map((s) => document.querySelector(s));
    this._v = new THREE.Vector3();
  }

  medirTarjetas() {
    this._tarjetas = this._fijas.map((x) => x.getBoundingClientRect()).filter((r) => r.width);
  }

  // Primera misión activa que ahora mismo tiene un sitio concreto
  _buscar() {
    for (const mision of this.game.missions?.active || []) {
      const sitio = mision.where?.(this.game);
      if (sitio) return { mision, sitio };
    }
    return null;
  }

  // Indicador del objetivo sobre la imagen; si no se ve, en el borde
  update(foto) {
    const g = this.game, el = this.el;
    this.objetivo = this._buscar();
    if (!this.objetivo || foto) { el.style.display = 'none'; return; }
    const { mision: m, sitio: w } = this.objetivo;
    const v = this._v.set(w.x, (w.y ?? 0) + 0.6, w.z);
    const dist = v.distanceTo(g.player.pos);
    if (dist < 2.5) { el.style.display = 'none'; return; }
    v.project(g.camera);
    const W = innerWidth, H = innerHeight;
    let x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
    const behind = v.z > 1;
    if (behind) { x = W - x; y = H - y; }
    const off = behind || x < BORDE || x > W - BORDE || y < BORDE || y > H - BORDE;
    let rot = -45;
    if (off) {
      const cx = W / 2, cy = H / 2;
      const dx = x - cx, dy = y - cy;
      const k = Math.min((W / 2 - BORDE) / Math.abs(dx || 1e-6), (H / 2 - BORDE) / Math.abs(dy || 1e-6));
      x = cx + dx * k; y = cy + dy * k;
      rot = Math.atan2(dy, dx) * 180 / Math.PI - 135;
      for (const r of this._tarjetas) {
        if (x < r.left - BORDE / 2 || x > r.right + BORDE / 2 || y < r.top - BORDE / 2 || y > r.bottom + BORDE / 2) continue;
        y = r.top > H / 2 ? r.top - BORDE / 2 : r.bottom + BORDE / 2;
      }
    }
    el.style.display = 'block';
    el.classList.toggle('izq', x > W - ANCHO_TEXTO);
    el.style.transform = `translate(${x}px, ${y}px)`;
    this.flecha.style.setProperty('--r', rot + 'deg');
    this.texto.textContent = `${m.title} · ${Math.round(dist)} m`;
  }
}
