// Catálogo de superficies realistas — solo datos. Nombre = lo que se pone en
// mat(color, { superficie: 'nombre' }) o en G.superficies.material('nombre').
//   foto     imágenes de assets/superficies (<foto>_c.webp y <foto>_n.jpg)
//   tam      metros que ocupa una repetición de la foto
//   base     color propio (multiplica al del material); sin base ni «propio», manda el color del material
//   propio   la foto ya trae su color (baldosas, césped, teja…)
//   proy     'suelo' (desde arriba) · 'tri' (por caras) · 'faldon' (sigue la pendiente)
//   azar     rompe la repetición mezclando dos muestras (tierra, asfalto…)
//   relieve  fuerza de la normal · rugosidad: multiplicador · var: manchas a gran escala
//   suciedad mugre junto al suelo y chorretones · desgaste: deja ver «bajo» (pintura gastada)
//   juntas   [ancho, alto, grosor] en metros: despiece de sillares o bordillos
//   dibujo   conserva la textura de canvas del material y le suma el detalle
//   veta     eje del mundo que sigue la madera; 'auto' = el lado más largo de la pieza
export const CATALOGO = {
  // --- Suelos ---
  asfalto: { foto: 'asfalto', tam: 2.6, base: 0x56565a, proy: 'suelo', azar: true, relieve: 1.2, var: 0.5 },
  acera: { foto: 'acera', tam: 2.4, propio: true, tinte: 0xe6e2dc, proy: 'suelo', var: 0.45 },
  bordillo: { foto: 'cemento', tam: 1.5, relieve: 1.3, var: 0.3, suciedad: 0.7, juntas: [1, 0, 0.006], rugosidad: 1.5 },
  cemento: { foto: 'cemento', tam: 3, base: 0xb9b2a5, proy: 'suelo', azar: true, relieve: 1.2, rugosidad: 1.45, var: 0.55, juntas: [4, 4, 0.012] },
  aparcamiento: { foto: 'asfalto', tam: 2.6, base: 0x8f8b85, proy: 'suelo', azar: true, relieve: 1.1, var: 0.7 },
  losas: { foto: 'losas', tam: 2.4, propio: true, proy: 'suelo', var: 0.35 },
  galeria: { foto: 'galeria', tam: 2.4, propio: true, proy: 'suelo', var: 0.2, relieve: 0.8 },
  barro: { foto: 'barro', tam: 2.5, propio: true, tinte: 0xe6cfc4, proy: 'suelo', var: 0.35 },
  adoquin: { foto: 'adoquin', tam: 1.9, propio: true, tinte: 0xdad5cd, proy: 'suelo', var: 0.5, relieve: 1.3 },
  cesped: { foto: 'cesped', tam: 1.9, propio: true, tinte: 0xb4d078, proy: 'suelo', azar: true, var: 0.6, relieve: 1.2 },
  tierra: { foto: 'albero', tam: 1.4, proy: 'suelo', relieve: 1.8, var: 0.6, azar: true },
  juegos: { foto: 'albero', tam: 2, base: 0xb5a26c, proy: 'suelo', azar: true, var: 0.5, relieve: 1.4 },
  albero: { foto: 'albero', tam: 2, base: 0xc89a66, proy: 'suelo', azar: true, var: 0.45, relieve: 1.5 },
  pista: { foto: 'asfalto', tam: 1.6, proy: 'suelo', azar: true, dibujo: true, relieve: 0.8, var: 0.35, desgaste: 0.25, bajo: 0x6f746c },
  pintura: { foto: 'asfalto', tam: 2.6, proy: 'suelo', azar: true, relieve: 1, var: 0.2, desgaste: 0.55, bajo: 0x5c5c5e },
  grava: { foto: 'grava', tam: 1.7, base: 0xa39c92, proy: 'suelo', azar: true, relieve: 1.4, rugosidad: 1.7, var: 0.55 },
  azotea: { foto: 'grava', tam: 1.7, proy: 'suelo', azar: true, relieve: 1.4, rugosidad: 1.7, var: 0.55 },
  tarima: { foto: 'tablas', tam: 1.5, base: 0x8a6440, proy: 'suelo', relieve: 1.2, var: 0.3 },
  // --- Paredes y piedra ---
  estuco: { foto: 'estuco', tam: 1.6, relieve: 0.8, var: 0.14, suciedad: 0.45 },
  revoco: { foto: 'revoco', tam: 1.8, relieve: 1.1, var: 0.22, suciedad: 0.6 },
  mural: { foto: 'revoco', tam: 1.8, dibujo: true, relieve: 1.3, var: 0.25, suciedad: 0.8, desgaste: 0.3, bajo: 0xcabda4 },
  celosia: { foto: 'revoco', tam: 1.2, dibujo: true, relieve: 1, var: 0.25, suciedad: 0.3, desgaste: 0.05, bajo: 0xc9b48f },
  marmol: { foto: 'marmol', tam: 1.3, var: 0.12, suciedad: 0.3, juntas: [1.1, 0, 0.003], rugosidad: 4 },
  piedra: { foto: 'piedra', tam: 1.1, relieve: 1.1, var: 0.35, suciedad: 0.55 },
  pedestal: { foto: 'piedra', tam: 1.1, relieve: 1.1, var: 0.35, suciedad: 0.6, juntas: [1.1, 0.55, 0.006] },
  silleria: { foto: 'silleria', tam: 3, base: 0xdcc9a2, relieve: 1.5, rugosidad: 1.6, var: 0.3, suciedad: 0.4 },
  teja: { foto: 'teja', tam: 2.5, propio: true, tinte: 0xdce4f4, proy: 'faldon', var: 0.4, relieve: 1.2 },
  arcilla: { foto: 'arcilla', tam: 0.9, relieve: 1.1, var: 0.45, suciedad: 0.5 },
  // --- Madera y metal ---
  madera: { foto: 'madera', tam: 0.6, relieve: 1, veta: 'auto', var: 0.25, suciedad: 0.25, rugosidad: 0.9 },
  hierro: { foto: 'metal', tam: 0.8, relieve: 0.7, var: 0.2, suciedad: 0.2 },
  laton: { foto: 'metal', tam: 0.9, relieve: 0.6, var: 0.6, local: true },
  bronce: { foto: 'arcilla', tam: 0.8, relieve: 0.8, rugosidad: 0.55, var: 1.1, patina: true },
  // --- Agua ---
  gresite: { foto: 'gresite', tam: 0.8, propio: true, proy: 'suelo', sumergido: true, relieve: 0.5, var: 0.3 },
  agua: { agua: true },
};
