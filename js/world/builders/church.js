// Iglesia con campanario: el punto más alto de la plaza.
// La campana se puede tocar (E) y espanta a todas las palomas.
import * as THREE from 'three';
import { mat, box, mesh, canvasTexture } from '../../core/utils.js';
import { churchTexture } from '../textures.js';
import { LAYOUT } from '../layout.js';
import { G } from '../../graficos/registro.js';
import { portada } from './churchRealista.js';
import { tejado } from './solidos.js';

export function buildChurch(ctx) {
  const C = LAYOUT.church;
  const front = C.z + C.d / 2;           // z de la fachada
  const stoneTex = churchTexture();
  const stone = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9, userData: { superficie: 'silleria' } });
  const trim = mat(0xefe4cc, { superficie: 'piedra' });
  const darkWood = mat(0x4a2e1e, { superficie: 'madera' });
  const roofMat = mat(0x8a4a32, { superficie: 'teja' });

  // Nave
  const nave = mesh(new THREE.BoxGeometry(C.w, C.h, C.d), stone, { x: C.x, y: C.h / 2, z: C.z });
  ctx.add(nave); ctx.solid(nave, 'church-roof');

  // Frontón triangular
  const gable = new THREE.Shape();
  gable.moveTo(-C.w / 2, 0); gable.lineTo(C.w / 2, 0); gable.lineTo(0, 5); gable.lineTo(-C.w / 2, 0);
  const gGeo = new THREE.ExtrudeGeometry(gable, { depth: C.d - 0.03, bevelEnabled: false });
  const g = mesh(gGeo, roofMat, { x: C.x, y: C.h, z: C.z - C.d / 2 });
  ctx.add(g);
  // Colisión del tejado a dos aguas: escalones bajos, que se suben andando
  tejado(ctx.physics, { x: C.x, z: C.z, w: C.w, d: C.d }, C.h, 5, 25, 'church-roof', { cierra: 'x', resto: 'church-teja' });
  // Remate del frontón en piedra
  const gableFront = mesh(new THREE.ShapeGeometry(gable), stone, { x: C.x, y: C.h, z: front + 0.01 });
  ctx.add(gableFront);

  // Puerta en arco
  const door = box(3, 4.6, 0.3, darkWood, { x: C.x - 1.5, y: 2.3, z: front + 0.05 });
  ctx.add(door);
  const arch = mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.3, 16, 1, false, 0, Math.PI), darkWood,
    { x: C.x - 1.5, y: 4.6, z: front + 0.05, rx: Math.PI / 2, ry: Math.PI / 2 });
  if (G.superficies) portada(ctx, C, front, { trim, darkWood });
  else ctx.add(arch);
  const archTrim = box(4, 0.4, 0.6, trim, { x: C.x - 1.5, y: 6.5, z: front + 0.2 });
  ctx.add(archTrim); ctx.solid(archTrim, 'church-ledge');

  // Rosetón
  const rose = mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.2, 24), G.superficies ? mat(0x182440, { emissive: 0x060a14, roughness: 0.15 }) : mat(0x3b5b8a, { emissive: 0x1a2a4a, roughness: 0.3 }),
    { x: C.x - 1.5, y: 10.5, z: front + 0.05, rx: Math.PI / 2 });
  ctx.add(rose);
  const roseRing = mesh(new THREE.TorusGeometry(1.8, 0.18, 6, 24), trim, { x: C.x - 1.5, y: 10.5, z: front + 0.12 });
  ctx.add(roseRing);

  // Escalinata
  for (let i = 0; i < 3; i++) {
    const alto = 0.15 * (i + 1);      // macizos hasta la acera: de lado no se ve hueco debajo
    const st = box(8, alto, 0.5, trim, { x: C.x - 1.5, y: 0.12 + alto / 2, z: front + 1.4 - i * 0.45 });
    ctx.add(st); ctx.solid(st, 'church-steps');
  }

  // ---------- Campanario ----------
  const T = C.towerW, tx = C.x + C.towerX, tz = front - T / 2;
  const bodyH = C.towerH - 6;
  const tower = mesh(new THREE.BoxGeometry(T, bodyH, T), stone, { x: tx, y: bodyH / 2, z: tz });
  ctx.add(tower); ctx.solid(tower, 'bell-tower');

  // Reloj
  const clockTex = canvasTexture(256, 256, (g2, w, h) => {
    g2.fillStyle = '#f4ecd8'; g2.beginPath(); g2.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2); g2.fill();
    g2.lineWidth = 8; g2.strokeStyle = '#2a2a2a'; g2.stroke();
    g2.fillStyle = '#2a2a2a'; g2.font = 'bold 26px Georgia'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    const R = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    R.forEach((r, i) => {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      g2.fillText(r, w / 2 + Math.cos(a) * 96, h / 2 + Math.sin(a) * 96);
    });
  });
  clockTex.wrapS = clockTex.wrapT = THREE.ClampToEdgeWrapping;
  const clockY = bodyH - 3.2;
  const clock = mesh(new THREE.CircleGeometry(1.6, 32), new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.6 }),
    { x: tx, y: clockY, z: front + 0.02, cast: false });
  ctx.add(clock);
  const handMat = mat(0x1a1a1a);
  const hourHand = new THREE.Group(); hourHand.position.set(tx, clockY, front + 0.06);
  hourHand.add(box(0.12, 0.9, 0.04, handMat, { y: 0.4, cast: false }));
  const minHand = new THREE.Group(); minHand.position.set(tx, clockY, front + 0.09);
  minHand.add(box(0.08, 1.3, 0.04, handMat, { y: 0.6, cast: false }));
  hourHand.userData.dynamic = minHand.userData.dynamic = true;
  ctx.add(hourHand); ctx.add(minHand);
  ctx.onUpdate(() => {
    const hours = ctx.game.day?.hours ?? 12;
    minHand.rotation.z = -((hours % 1) * Math.PI * 2);
    hourHand.rotation.z = -(((hours % 12) / 12) * Math.PI * 2);
  });

  // Cornisa bajo el campanario (posadero)
  const tCornice = box(T + 0.8, 0.35, T + 0.8, trim, { x: tx, y: bodyH + 0.17, z: tz });
  ctx.add(tCornice); ctx.solid(tCornice, 'bell-tower');

  // Cuerpo de campanas: 4 pilares abiertos
  const belfryH = 4;
  const pW = 0.9;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = box(pW, belfryH, pW, stone, { x: tx + sx * (T / 2 - pW / 2), y: bodyH + 0.35 + belfryH / 2, z: tz + sz * (T / 2 - pW / 2) });
    ctx.add(p); ctx.solid(p, 'bell-tower');
  }
  const topY = bodyH + 0.35 + belfryH;
  const cap = box(T + 0.6, 0.5, T + 0.6, trim, { x: tx, y: topY + 0.25, z: tz });
  ctx.add(cap); ctx.solid(cap, 'bell-tower-top');

  // Campana
  const bellGroup = new THREE.Group();
  bellGroup.userData.dynamic = true;
  bellGroup.position.set(tx, topY - 0.3, tz);
  const bellPts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    bellPts.push(new THREE.Vector2(0.25 + Math.pow(t, 2.2) * 0.75, -t * 1.5));
  }
  const bell = mesh(new THREE.LatheGeometry(bellPts, 16), mat(0xb08d3a, { metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide, superficie: 'laton' }));
  bellGroup.add(bell);
  bellGroup.add(box(1.6, 0.15, 0.15, darkWood, { y: 0.08 }));
  ctx.add(bellGroup);
  for (const [r, y0, y1] of [[1, 1.8, 1.45], [0.7, 1.45, 1], [0.4, 1, 0.3]]) ctx.physics.addCyl(tx, tz, r, topY - y0, topY - y1, 'bell', { perch: false });

  let swing = 0, swingV = 0;
  ctx.onUpdate((dt) => {
    swingV += (-swing * 18 - swingV * 1.6) * dt;
    swing += swingV * dt;
    bellGroup.rotation.x = swing;
  });

  // Las horas en punto: la campana da tantas campanadas como la hora (1-12)
  let lastHour = null, pending = 0, nextRing = 0;
  ctx.onUpdate((dt, t) => {
    const g = ctx.game, h = g.day?.hours;
    if (h === undefined || !g.started) return;
    const hr = Math.floor(h);
    if (lastHour !== null && hr !== lastHour && hr >= 8 && hr <= 22) { pending = hr % 12 || 12; nextRing = t; }
    lastHour = hr;
    if (pending > 0 && t >= nextRing) {
      pending--; nextRing = t + 1.8;
      swingV += 2.5;
      g.audio?.bell();
      g.events.emit('bell', { pos: { x: tx, y: topY - 2, z: tz }, auto: true });
    }
  });

  ctx.interactable({
    id: 'bell',
    label: 'Tocar la campana',
    pos: { x: tx, y: topY - 2.0, z: tz },
    radius: 3,
    cooldown: 0,
    action(game) {
      if (this.cooldown > game.time) return;
      this.cooldown = game.time + 2.5;
      swingV += 3.5;
      game.audio?.bell();
      game.events.emit('bell', { pos: this.pos });
    },
  });

  // Chapitel y cruz
  const spire = mesh(new THREE.ConeGeometry(T * 0.62, 6, 4), roofMat, { x: tx, y: topY + 0.5 + 3, z: tz, ry: Math.PI / 4 });
  ctx.add(spire);
  const lado = T * 0.62 * Math.SQRT2;
  tejado(ctx.physics, { x: tx, z: tz, w: lado, d: lado }, topY + 0.5, 6, 24, 'spire');
  const crossY = topY + 6.5;
  const iron = mat(0x2a2a2a, { metalness: 0.6, roughness: 0.4, superficie: 'hierro' });
  const crossV = box(0.12, 1.6, 0.12, iron, { x: tx, y: crossY + 0.8, z: tz });
  const crossH = box(0.9, 0.12, 0.12, iron, { x: tx, y: crossY + 1.1, z: tz });
  ctx.add(crossV); ctx.add(crossH);
  ctx.solid(crossH, 'cross'); ctx.solid(crossV, 'cross');
  ctx.anchors.highestPoint = { x: tx, y: crossY + 1.6, z: tz };

  // Cigüeña... no: nido de palomas en la cornisa del campanario
  ctx.anchors.belfry = { x: tx, y: bodyH + 0.35, z: tz };
}
