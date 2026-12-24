// Partes sin pluma del atlas: ojo, párpado, pico, cera, patas escamadas y uñas.
import { ATLAS } from './datos.js';
import { rgb, mez, luz, css, azar } from './color.js';

const zona = (celda, n) => ATLAS[celda].map((v) => v * n);
const cuadro = (g, celda, n, f) => { const [a, b, c, d] = zona(celda, n); g.save(); g.beginPath(); g.rect(a, b, c - a, d - b); g.clip(); g.fillStyle = f; g.fillRect(a, b, c - a, d - b); g.translate(a, b); const r = [c - a, d - b]; return r; };

export function ojo(T, n, P) {
  const r = azar(5);
  if (T.col) {
    const g = T.col, [w] = cuadro(g, 'ojo', n, '#17110f'), R = w / 2, c = rgb(P.ojo);
    g.translate(R, R);
    const iris = g.createRadialGradient(0, 0, R * 0.30, 0, 0, R * 0.72);
    iris.addColorStop(0, css(mez(c, [255, 206, 92], 0.62))); iris.addColorStop(0.28, css(mez(c, [255, 170, 60], 0.35))); iris.addColorStop(0.7, css(c)); iris.addColorStop(1, css(luz(c, 0.42)));
    g.fillStyle = iris; g.beginPath(); g.arc(0, 0, R * 0.74, 0, 7); g.fill();
    for (let i = 0; i < 90; i++) { const a = r() * 6.283, q = 0.36 + r() * 0.2; g.strokeStyle = css(luz(c, 0.6 + r() * 0.9), 0.35); g.lineWidth = R * 0.014; g.beginPath(); g.moveTo(Math.cos(a) * R * q, Math.sin(a) * R * q); g.lineTo(Math.cos(a + 0.05) * R * 0.7, Math.sin(a + 0.05) * R * 0.7); g.stroke(); }
    g.fillStyle = '#050404'; g.beginPath(); g.arc(0, 0, R * 0.355, 0, 7); g.fill();
    // brillo del cielo en la córnea
    g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.ellipse(-R * 0.10, -R * 0.27, R * 0.12, R * 0.085, -0.4, 0, 7); g.fill();
    g.fillStyle = 'rgba(200,220,255,.20)'; g.beginPath(); g.ellipse(0, -R * 0.36, R * 0.42, R * 0.20, 0, 0, 7); g.fill();
    g.restore();
  }
  if (T.dat) { cuadro(T.dat, 'ojo', n, 'rgb(0,20,0)'); T.dat.restore(); }
}

export function partesDuras(T, n, P) {
  const r = azar(9);
  if (T.col) {
    const g = T.col, pio = rgb(P.pico || '#333333'), pata = rgb(P.pata || '#b04040');
    let [w, h] = cuadro(g, 'parpado', n, '#8d8480');
    for (let i = 0; i < 160; i++) { g.fillStyle = css(luz([146, 137, 132], 0.75 + r() * 0.45), 0.6); g.fillRect(r() * w, r() * h, w * 0.08, h * 0.012); }
    g.restore();
    [w, h] = cuadro(g, 'pico', n, css(pio));
    let q = g.createLinearGradient(0, 0, 0, h * 0.62); q.addColorStop(0, css(mez(pio, [150, 130, 125], 0.28))); q.addColorStop(0.5, css(pio)); q.addColorStop(1, css(mez(pio, [110, 100, 92], 0.55)));
    g.fillStyle = q; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = css(luz(pio, 0.7 + r() * 0.9), 0.18); g.fillRect(r() * w, r() * h, w * 0.03, h * (0.05 + r() * 0.2)); }
    g.restore();
    [w, h] = cuadro(g, 'cera', n, '#dcd8d1');
    for (let i = 0; i < 240; i++) { g.fillStyle = css(luz([224, 219, 212], 0.82 + r() * 0.25), 0.5); g.beginPath(); g.arc(r() * w, r() * h, w * 0.05, 0, 7); g.fill(); }
    g.restore();
    [w, h] = cuadro(g, 'pata', n, css(luz(pata, 0.72)));
    escamas(w, h, (x, y, a, b) => { const c = luz(mez(pata, [190, 120, 115], r() * 0.25), 0.86 + r() * 0.25); const s = g.createLinearGradient(0, y, 0, y + b); s.addColorStop(0, css(luz(c, 1.12))); s.addColorStop(1, css(luz(c, 0.82))); g.fillStyle = s; g.beginPath(); g.roundRect(x, y, a, b, b * 0.35); g.fill(); });
    g.restore();
    [w, h] = cuadro(g, 'una', n, '#2a2625');
    q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#4a4341'); q.addColorStop(1, '#171514'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.restore();
  }
  if (T.alt) {
    const g = T.alt, [w, h] = cuadro(g, 'pata', n, 'rgb(90,90,90)');
    escamas(w, h, (x, y, a, b) => { const s = g.createLinearGradient(0, y, 0, y + b); s.addColorStop(0, 'rgb(170,170,170)'); s.addColorStop(1, 'rgb(135,135,135)'); g.fillStyle = s; g.beginPath(); g.roundRect(x, y, a, b, b * 0.35); g.fill(); });
    g.restore();
  }
  if (T.dat) for (const [c, v] of [['parpado', 170], ['pico', 105], ['cera', 200], ['pata', 135], ['una', 80]]) { cuadro(T.dat, c, n, `rgb(0,${v},0)`); T.dat.restore(); }
}
// Escudos de las patas: grandes por delante (centro), pequeños a los lados
function escamas(w, h, pinta) {
  const filas = 30, b = h / filas;
  for (let j = 0; j < filas; j++) { pinta(w * 0.28, j * b + b * 0.05, w * 0.44, b * 0.9); for (const x of [0.02, 0.15, 0.735, 0.865]) pinta(w * x, (j + (x * 100) % 2 * 0.3) * b, w * 0.115, b * 0.86); }
}
