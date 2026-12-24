// =============================================================
//  World — monta la plaza a partir de "builders" independientes.
//  Para añadir algo nuevo al escenario: crea un builder en
//  ./builders/ y añádelo a la lista BUILDERS. Nada más.
//
//  Un builder recibe ctx y puede:
//   - ctx.add(obj)                        añadir mallas a la escena
//   - ctx.solid(mesh, tag, opts)          convertir una malla en colisionador (AABB)
//   - ctx.physics.addCyl/addBox/addRing   colisionadores a mano
//   - ctx.interactable({...})             algo con lo que la paloma interactúa (tecla E)
//   - ctx.onUpdate(fn)                    animación por frame (dt, t)
//   - ctx.anchors.xxx = ...               puntos de interés para la IA
// =============================================================
import * as THREE from 'three';
import { Physics } from './Physics.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from '../core/utils.js';
import { buildGround } from './builders/ground.js';
import { buildBuildings } from './builders/buildings.js';
import { buildChurch } from './builders/church.js';
import { buildFountain } from './builders/fountain.js';
import { buildProps } from './builders/props.js';
import { buildStatue } from './builders/statue.js';
import { buildCafe } from './builders/cafe.js';
import { buildCity } from './builders/city.js';
import { MAPA } from './layout.js';
import { G } from '../graficos/registro.js';
import { BUILDERS_RESIDENCIA } from './builders/residencia/index.js';

const BUILDERS = {
  plaza: [buildGround, buildBuildings, buildChurch, buildFountain, buildStatue, buildProps, buildCafe, buildCity],
  residencia: BUILDERS_RESIDENCIA,
};

export class World {
  constructor(game) {
    this.game = game;
    this.root = new THREE.Group();
    this.root.name = 'world';
    this.physics = new Physics();
    this.interactables = [];
    this.updaters = [];
    this.anchors = {};
    this._pendingSolids = [];
    this.splatTargets = [];   // mallas estáticas que reciben caca (además del suelo)
  }

  build() {
    const ctx = this._ctx();
    for (const b of BUILDERS[MAPA.id]) {
      try { b(ctx); } catch (e) { console.error(`[World] Falló el builder ${b.name}:`, e); }
    }
    this.root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const { mesh, tag, opts } of this._pendingSolids) {
      box.setFromObject(mesh);
      const shrink = opts.shrink || 0;
      this.physics.addBox(
        box.min.x + shrink, box.min.y, box.min.z + shrink,
        box.max.x - shrink, box.max.y, box.max.z - shrink, tag, opts,
      );
      if (mesh.userData.molde) { mesh.removeFromParent(); mesh.geometry.dispose(); }
    }
    this._pendingSolids = [];
    this._quitarPosaderosTapados();
    G.fachadas?.terminar(this);     // junta en pocas mallas los muros y ventanas con relieve
    G.superficies?.aplicar(this);   // antes de fusionar: cambia los materiales en su sitio
    this._mergeStatic();
    this.game.scene.add(this.root);
  }

  // Tapas que quedan del todo dentro de otro sólido (balcones de esquina metidos en la
  // casa de al lado, la nave bajo su tejado…): nadie puede posarse ahí.
  _quitarPosaderosTapados() {
    const P = this.physics, tapadas = P.colliders.filter((c) => {
      if (!c.perch) return false;
      const b = P._bounds(c), y = c.y1;
      return P._near(b.x0, b.z0).some((o) => o !== c && o.solid && o.type === 'box' && o.y0 <= y + 0.02 && o.y1 > y + 0.05 &&
        o.x0 <= b.x0 && o.x1 >= b.x1 && o.z0 <= b.z0 && o.z1 >= b.z1);
    });
    for (const c of tapadas) c.perch = false;
  }

  // Fusiona las mallas estáticas que comparten material: miles de piezas
  // pasan a ser unas pocas decenas de llamadas de dibujo.
  // Marca con userData.dynamic = true lo que se anima (no se fusiona).
  _mergeStatic() {
    const buckets = new Map();
    const visit = (o) => {
      if (o.userData.dynamic) return;
      if (o.isMesh && o.visible) {
        // las cajas con un material por cara entran en trozos, uno por material
        const partes = Array.isArray(o.material) ? o.geometry.groups.map((g) => [o.material[g.materialIndex], g]) : [[o.material, null]];
        for (const [m, grupo] of partes) {
          const k = m.uuid + '|' + o.castShadow + '|' + o.receiveShadow;
          if (!buckets.has(k)) buckets.set(k, []);
          buckets.get(k).push({ o, m, grupo });
        }
      }
      for (const c of o.children) visit(c);
    };
    visit(this.root);
    let before = 0, after = 0;
    const fuera = new Set();
    for (const piezas of buckets.values()) {
      before += piezas.length;
      if (piezas.length < 2 && !piezas[0].grupo) { after++; continue; }
      const geos = piezas.map(({ o: m, grupo }) => {
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        if (grupo) for (const a of Object.values(g.attributes)) { a.array = a.array.slice(grupo.start * a.itemSize, (grupo.start + grupo.count) * a.itemSize); a.count = grupo.count; }
        for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        if (!g.attributes.normal) g.computeVertexNormals();
        g.clearGroups();
        g.applyMatrix4(m.matrixWorld);
        return g;
      });
      const merged = mergeGeometries(geos, false);
      for (const g of merged ? [merged] : geos) {      // si no casan, cada pieza por su lado
        const mm = new THREE.Mesh(g, piezas[0].m);
        mm.castShadow = piezas[0].o.castShadow;
        mm.receiveShadow = piezas[0].o.receiveShadow;
        this.root.add(mm);
        after++;
      }
      for (const { o } of piezas) fuera.add(o);
    }
    for (const o of fuera) o.removeFromParent();
    console.info(`[World] mallas estáticas: ${before} → ${after}`);
  }

  _ctx() {
    const world = this;
    return {
      world,
      game: this.game,
      physics: this.physics,
      root: this.root,
      rng: seeded(42),
      anchors: this.anchors,
      add(obj, parent = world.root) { parent.add(obj); return obj; },
      solid(mesh, tag = 'prop', opts = {}) { world._pendingSolids.push({ mesh, tag, opts }); return mesh; },
      interactable(def) { world.interactables.push(def); return def; },
      onUpdate(fn) { world.updaters.push(fn); },
    };
  }

  update(dt, t) {
    for (const fn of this.updaters) fn(dt, t);
  }

  // Interactuable más cercano dentro de su radio
  nearestInteractable(pos, filter = () => true) {
    let best = null, bd = Infinity;
    for (const it of this.interactables) {
      if (it.enabled === false || !filter(it)) continue;
      const p = typeof it.pos === 'function' ? it.pos() : it.pos;
      const d = Math.hypot(p.x - pos.x, (p.y ?? pos.y) - pos.y, p.z - pos.z);
      if (d < (it.radius || 0.8) && d < bd) { bd = d; best = it; }
    }
    return best;
  }
}
