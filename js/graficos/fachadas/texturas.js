// Carga de las texturas de fachada, reducidas a la resolución del nivel.
import * as THREE from 'three';
import { TEX } from '../../core/utils.js';

const RUTA = new URL('../../../assets/fachadas/', import.meta.url);
const ARCHIVOS = {
  estucoColor: 'estuco_color.jpg', estucoRelieve: 'estuco_relieve.jpg',
  ladrilloColor: 'ladrillo_color.jpg', ladrilloRelieve: 'ladrillo_relieve.jpg',
  manchas: 'manchas.webp',
};

async function cargar(archivo, max) {
  const img = await new THREE.ImageLoader().loadAsync(new URL(archivo, RUTA).href);
  let fuente = img;
  if (img.width > max) {
    fuente = document.createElement('canvas');
    fuente.width = fuente.height = max;
    fuente.getContext('2d').drawImage(img, 0, 0, max, max);
  }
  const t = new THREE.Texture(fuente);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.max(8, TEX.anisotropy);
  t.needsUpdate = true;      // son datos (relieve, máscaras): sin conversión de color
  return t;
}

export async function cargarTexturas(max) {
  const pares = await Promise.all(Object.entries(ARCHIVOS).map(async ([k, f]) => [k, await cargar(f, max)]));
  return Object.fromEntries(pares);
}
