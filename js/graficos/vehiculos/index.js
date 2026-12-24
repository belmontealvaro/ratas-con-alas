// Pieza «vehiculos»: coches, mobiliario urbano, azoteas y comida realistas.
// Los builders preguntan por G.vehiculos y le piden que coloque lo visual;
// todo lo repetido pasa por el gestor de instancias (instancias.js).
import { crearPaleta } from './paleta.js';
import { Instancias, tipoContacto } from './instancias.js';
import { cargarModelos, fotografico, materialPrensa, materialSolar } from './recursos.js';
import { prepararCoches, FabricaCoches } from './coches/index.js';
import { prepararMuebles, FabricaMuebles } from './muebles.js';
import { tiposAzotea, FabricaAzotea } from './azotea.js';
import { prepararComida, FabricaComida } from './comida.js';
import { quiosco, poste } from './quiosco.js';

export async function preparar(Q) {
  const paleta = crearPaleta();
  const [M, madera, corteza] = await Promise.all([cargarModelos(), fotografico('madera', { repetir: true }), fotografico('corteza', { repetir: true })]);
  const mats = { paleta, madera, corteza, prensa: materialPrensa(), solar: materialSolar() };
  const muebles = await prepararMuebles(Q, paleta, M), comida = await prepararComida(Q, M, mats);
  mats.tela = muebles.tela;
  const tipos = [tipoContacto(), ...prepararCoches(Q, paleta), ...muebles.tipos, ...tiposAzotea(paleta), ...comida];
  const postes = Object.assign(madera.clone(), { color: madera.color.clone().set(0x93b3a2) });
  postes.userData = { realista: true };

  let gestor = null;
  const api = {
    /** Se llama una vez al empezar a construir el mundo (o al primer uso). */
    iniciar(game) {
      if (gestor) return api;
      gestor = new Instancias(game);
      for (const [n, t] of tipos) gestor.registrar(n, t);
      game.scene.add(gestor);
      Object.assign(api, FabricaCoches(gestor), FabricaMuebles(gestor, muebles), FabricaAzotea(gestor, mats), FabricaComida(gestor, mats));
      api.gestor = gestor;
      return api;
    },
    quiosco: () => quiosco(mats),
    poste: (x, z, h) => poste({ paleta, madera: postes }, x, z, h),
    paleta,
  };
  return api;
}
