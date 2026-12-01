// Minimapa (esquina inferior derecha). Norte arriba. Tecla N: mostrar/ocultar.
const SIZE = 168;
const RANGE = 40;   // metros desde el centro hasta el borde
const WORLD = 100;  // el mapa base cubre ±WORLD metros
const K = SIZE / 2 / RANGE;  // píxeles por metro

export class Minimap {
  constructor(game) {
    this.game = game;
    this.canvas = document.getElementById('minimap');
    this.ctx = this.canvas.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = this.canvas.height = SIZE * dpr;
    this.ctx.scale(dpr, dpr);
    this.base = this._drawBase(dpr);
    this._t = 0;
    addEventListener('keydown', (e) => {
      if (e.code === 'KeyN' && game.started && !game.paused) this.canvas.classList.toggle('off');
    });
  }

  // mundo -> píxel del mapa base
  _b(x, z) { return [(x + WORLD) * K, (z + WORLD) * K]; }
  // mundo -> píxel del minimapa (centrado en la paloma)
  _p(x, z) { const c = this.center || { x: 0, z: 0 }; return [(x - c.x) * K + SIZE / 2, (z - c.z) * K + SIZE / 2]; }

  _drawBase(dpr) {
    const c = document.createElement('canvas');
    const W = Math.ceil(WORLD * 2 * K);
    c.width = c.height = W * dpr;
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    g.fillStyle = '#3d444c'; g.fillRect(0, 0, W, W);                       // asfalto
    const sq = (h, col) => { const [x, y] = this._b(-h, -h); g.fillStyle = col; g.fillRect(x, y, 2 * h * K, 2 * h * K); };
    sq(35, '#a9a091'); sq(32, '#3d444c'); sq(25, '#c9bfae');                // acera, calzada, plaza
    g.fillStyle = '#7d6a5a';
    for (const col of this.game.world.physics.colliders) {
      if (!['roof', 'church-roof', 'bell-tower'].includes(col.tag) || col.type !== 'box') continue;
      const [x0, y0] = this._b(col.x0, col.z0), [x1, y1] = this._b(col.x1, col.z1);
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    const A = this.game.world.anchors;
    const dot = (x, z, r, col) => { const [px, py] = this._b(x, z); g.fillStyle = col; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); };
    dot(0, 0, 4.2 * K, '#e7dfcf'); dot(0, 0, 3.7 * K, '#4b9fc4');
    dot(A.statue.x, A.statue.z, 3, '#5f7d63');
    dot(A.kiosk.x, A.kiosk.z, 3.5, '#2e5d4b');
    for (const t of A.cafeTables) dot(t.x, t.z, 2, '#c0392b');
    this.baseSize = W;
    return c;
  }

  update(dt) {
    if (!this.game.started || this.canvas.classList.contains('off')) return;
    this._t -= dt;
    if (this._t > 0) return;
    this._t = 0.1;
    const g = this.ctx, G = this.game;
    const P = G.player.pos;
    this.center = { x: P.x, z: P.z };
    g.fillStyle = '#3d444c'; g.fillRect(0, 0, SIZE, SIZE);
    const [bx, by] = this._b(P.x, P.z);
    g.drawImage(this.base, SIZE / 2 - bx, SIZE / 2 - by, this.baseSize, this.baseSize);
    const dot = (x, z, r, col) => { const [px, py] = this._p(x, z); g.fillStyle = col; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); };
    for (const n of G.npcs?.list || []) dot(n.pos.x, n.pos.z, 1.3, '#9aa3ae');
    for (const h of G.humans?.list || []) if (!h.away) dot(h.pos.x, h.pos.z, 2, '#f5efe2');
    for (const c of G.cars?.list || []) dot(c.pos.x, c.pos.z, 2.6, '#f2b84b');
    for (const c of G.cats?.list || []) dot(c.pos.x, c.pos.z, 2.6, '#ff7a3a');
    // objetivo de misión
    const m = G.missions?.active.find((x) => x.where);
    const w = m && m.where(G);
    if (w) {
      let [px, py] = this._p(w.x, w.z);
      // si está fuera, pegado al borde
      const dx = px - SIZE / 2, dy = py - SIZE / 2, d = Math.hypot(dx, dy), R = SIZE / 2 - 8;
      if (d > R) { px = SIZE / 2 + dx / d * R; py = SIZE / 2 + dy / d * R; }
      g.strokeStyle = '#f2b84b'; g.lineWidth = 2.5; g.beginPath(); g.arc(px, py, 5, 0, 7); g.stroke();
    }
    // jugador: flecha en la dirección de la cámara
    const p = G.player, [px, py] = this._p(p.pos.x, p.pos.z);
    const yaw = G.cameraRig?.yaw ?? p.yaw;
    g.save(); g.translate(px, py); g.rotate(Math.PI - yaw);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 22, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.fill();
    g.fillStyle = '#3fa36a'; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(0, 2.5); g.lineTo(-5, 5); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
}
