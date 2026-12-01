// Texturas procedurales (canvas). Nada externo: todo se dibuja aquí.
import * as THREE from 'three';
import { canvasTexture, seeded, TEX } from '../core/utils.js';

export function cobbleTexture() {
  const rnd = seeded(7);
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#8f877c'; g.fillRect(0, 0, w, h);
    const rows = 16, cols = 12;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (w / cols / 2);
      for (let c = -1; c < cols + 1; c++) {
        const x = c * (w / cols) + off, y = r * (h / rows);
        const l = 52 + rnd() * 16, s = 6 + rnd() * 8, hue = 30 + rnd() * 15;
        g.fillStyle = `hsl(${hue},${s}%,${l}%)`;
        const pad = 2;
        roundRect(g, x + pad, y + pad, w / cols - pad * 2, h / rows - pad * 2, 6);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.06)';
        roundRect(g, x + pad + 2, y + pad + 1, w / cols - pad * 2 - 6, 5, 3); g.fill();
        // grano de la piedra (se aprecia con la resolución alta)
        for (let k = 0; k < 14; k++) {
          g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)';
          g.fillRect(x + pad + rnd() * (w / cols - pad * 2), y + pad + rnd() * (h / rows - pad * 2), 0.8 + rnd(), 0.8 + rnd());
        }
        g.fillStyle = 'rgba(0,0,0,0.12)';
        roundRect(g, x + pad + 1, y + h / rows - pad - 4, w / cols - pad * 2 - 2, 3, 2); g.fill();
      }
    }
  }, { repeat: [10, 10] });
}

export function tileTexture() {
  const rnd = seeded(11);
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#b9b1a3'; g.fillRect(0, 0, w, h);
    const n = 4;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const l = 68 + rnd() * 8;
      g.fillStyle = `hsl(35,10%,${l}%)`;
      g.fillRect(i * w / n + 1.5, j * h / n + 1.5, w / n - 3, h / n - 3);
    }
  }, { repeat: [1, 1] });
}

export function asphaltTexture() {
  const rnd = seeded(3);
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#4a4b4f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) {
      const v = 60 + rnd() * 40;
      g.fillStyle = `rgba(${v},${v},${v + 4},0.35)`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
  }, { repeat: [30, 30] });
}

// Fachada: ventanas con contraventanas. Devuelve textura para una planta.
export function facadeTexture(baseColor, shutterColor, seed = 1, floors = 4, cols = 3) {
  const rnd = seeded(seed);
  const lit = [];   // ventanas con cristal (para iluminarlas de noche)
  const t = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = baseColor; g.fillRect(0, 0, w, h);
    // Ligera suciedad
    for (let i = 0; i < 200; i++) {
      g.fillStyle = `rgba(0,0,0,${rnd() * 0.04})`;
      g.fillRect(rnd() * w, rnd() * h, rnd() * 20, rnd() * 30);
    }
    // Grano del enlucido (detalle fino, visible con texturas en alta)
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)';
      g.fillRect(rnd() * w, rnd() * h, 0.6 + rnd() * 0.8, 0.6 + rnd() * 0.8);
    }
    // Chorretones bajo las ventanas
    for (let i = 0; i < 6; i++) {
      const x = rnd() * w, y = h * 0.78;
      const grd = g.createLinearGradient(0, y, 0, y + 40);
      grd.addColorStop(0, 'rgba(60,50,40,0.10)'); grd.addColorStop(1, 'rgba(60,50,40,0)');
      g.fillStyle = grd; g.fillRect(x, y, 3 + rnd() * 5, 40);
    }
    // Línea de forjado
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, h - 10, w, 6);
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, h - 11, w, 1);
    const ww = w / cols;
    for (let c = 0; c < cols; c++) {
      const x = c * ww + ww * 0.28, y = h * 0.18, wd = ww * 0.44, ht = h * 0.58;
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x - 4, y - 6, wd + 8, ht + 10); // recercado
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x - 4, y + ht + 4, wd + 8, 2);          // sombra del alféizar
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x - 6, y + ht + 1, wd + 12, 3);    // alféizar
      g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x, y, wd, 2); g.fillRect(x, y, 2, ht);  // fondo del hueco
      const open = rnd();
      if (open < 0.35) {
        g.fillStyle = shutterColor; g.fillRect(x, y, wd, ht);
        g.fillStyle = 'rgba(0,0,0,0.25)';
        for (let k = 0; k < ht; k += 6) g.fillRect(x, y + k, wd, 2);
      } else {
        g.fillStyle = '#2b3440'; g.fillRect(x, y, wd, ht);
        lit.push([x, y, wd, ht, open > 0.7 ? 0.5 : 0]);
        g.fillStyle = 'rgba(160,190,220,0.35)'; g.fillRect(x + 3, y + 3, wd / 2 - 4, ht - 6);
        g.fillStyle = '#e8e2d6'; g.fillRect(x + wd / 2 - 1.5, y, 3, ht);
        g.fillRect(x, y + ht * 0.45, wd, 3);
        if (open > 0.7) { // persiana a medias
          g.fillStyle = shutterColor; g.fillRect(x, y, wd, ht * (0.2 + rnd() * 0.4));
        }
      }
    }
  });
  t.repeat.set(1, 1);
  // Mapa de rugosidad: el cristal brilla (refleja el cielo), la pared no
  t.rough = canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, w, h);
    const k = w / 256;
    g.fillStyle = '#2a2a2a';
    for (const [x, y, wd, ht, cut] of lit) g.fillRect(x * k, (y + ht * cut) * k, wd * k, ht * (1 - cut) * k);
  }, { scale: 1 });
  t.rough.colorSpace = THREE.NoColorSpace;
  // Mapa de emisión: algunas ventanas encendidas de noche
  t.emissive = canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const k = w / 256;
    for (const [x, y, wd, ht, cut] of lit) {
      if (rnd() < 0.45) continue;
      g.fillStyle = rnd() < 0.8 ? '#ffcf7a' : '#bfd8ff';
      g.fillRect(x * k, (y + ht * cut) * k, wd * k, ht * (1 - cut) * k);
    }
  }, { scale: 1 });
  return t;
}

export function groundFloorTexture(baseColor, seed = 1) {
  const rnd = seeded(seed);
  const names = ['BAR', 'PANADERÍA', 'FARMACIA', 'ULTRAMARINOS', 'PELUQUERÍA', 'CAFÉ', 'ESTANCO', 'FRUTERÍA'];
  const name = names[Math.floor(rnd() * names.length)];
  const signColors = ['#7b2d26', '#2d4a7b', '#2f6b3a', '#5a2d6b', '#2a2a2a'];
  return canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = baseColor; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(0, h - 30, w, 30); // zócalo
    g.fillStyle = signColors[Math.floor(rnd() * signColors.length)];
    g.fillRect(w * 0.1, h * 0.08, w * 0.8, h * 0.18);
    g.fillStyle = '#f3ead8'; g.font = 'bold 38px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(name, w / 2, h * 0.17);
    // escaparate + puerta
    g.fillStyle = '#1e252c'; g.fillRect(w * 0.1, h * 0.32, w * 0.5, h * 0.5);
    g.fillStyle = 'rgba(255,220,150,0.25)'; g.fillRect(w * 0.12, h * 0.35, w * 0.46, h * 0.44);
    g.fillStyle = '#3a2a20'; g.fillRect(w * 0.68, h * 0.3, w * 0.2, h * 0.58);
    g.fillStyle = '#c9a24a'; g.fillRect(w * 0.84, h * 0.6, 6, 6);
  }, { scale: Math.min(1.25, TEX.scale) });
}

export function cloudTexture() {
  const t = canvasTexture(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const rnd = seeded(77);
    for (let i = 0; i < 22; i++) {
      const x = w * (0.18 + rnd() * 0.64), y = h * (0.42 + rnd() * 0.25), r = 18 + rnd() * 30;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,0.55)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function roofTexture() {
  const rnd = seeded(21);
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#8c8379'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) {
      const v = 100 + rnd() * 70;
      g.fillStyle = `rgba(${v},${v - 6},${v - 12},0.5)`;
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
  }, { repeat: [2, 2] });
}

export function churchTexture() {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#d9c7a3'; g.fillRect(0, 0, w, h);
    const rnd = seeded(5);
    for (let y = 0; y < h; y += 16) {
      const off = (y / 16) % 2 ? 0 : 20;
      for (let x = -40; x < w; x += 40) {
        const l = 70 + rnd() * 10;
        g.fillStyle = `hsl(38,32%,${l}%)`;
        g.fillRect(x + off + 1, y + 1, 38, 14);
      }
    }
  }, { repeat: [3, 4] });
}

export function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#ffffff');
  g.fillStyle = grad; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  return t;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
