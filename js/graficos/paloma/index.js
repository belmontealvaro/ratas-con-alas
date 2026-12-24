// Pieza «paloma»: G.paloma = { crear(variante, escala), crearGato(color) }.
// Sin escala explícita es la del jugador (máximo detalle); la bandada siempre la indica.
import { PLUMAJES, DETALLE, varianteDe } from './datos.js';
import { Malla } from './malla.js';
import { hazCuerpo } from './cuerpo.js';
import { hazPatas } from './patas.js';
import { hazAlas } from './alas.js';
import { PLUMAS } from './esqueleto.js';
import { texturaColor, texturasRelieve } from './texturas.js';
import { hazMaterial } from './material.js';
import { Paloma } from './Paloma.js';
import { crearGato } from './gato/Gato.js';

function geometria(D) { const m = new Malla(); hazCuerpo(m, D); hazPatas(m, D); hazAlas(m, D, PLUMAS); return m.geometria(); }

export async function preparar(Q) {
  const px = Q.modelos > 1 ? 2048 : 1024, geo = { heroe: geometria(DETALLE.heroe), cerca: geometria(DETALLE.cerca), lejos: geometria(DETALLE.lejos) };
  const relB = texturasRelieve(1024), relH = px > 1024 ? texturasRelieve(px) : relB, mats = new Map();
  const material = (v, n) => {
    const k = v + n;
    if (!mats.has(k)) mats.set(k, hazMaterial(texturaColor(PLUMAJES[v], n), n > 1024 ? relH : relB, PLUMAJES[v]));
    return mats.get(k);
  };
  return {
    crearGato: (color) => crearGato(color, Q.modelos),
    crear(variante = 'bluebar', escala) {
      const heroe = escala === undefined;
      const v = varianteDe(variante);
      return new Paloma(v, escala ?? 1, heroe ? { geo: geo.heroe, material: material(v, px) } : { geo: geo.cerca, geoLejos: geo.lejos, material: material(v, 1024) });
    },
  };
}
