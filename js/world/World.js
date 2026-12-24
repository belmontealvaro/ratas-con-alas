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
    }
    this._pendingSolids = [];
    G.fachadas?.terminar(this);     // junta en pocas mallas los muros y ventanas con relieve
    G.superficies?.aplicar(this);   // antes de fusionar: cambia los materiales en su sitio
    this._mergeStatic();
    this.game.scene.add(this.root);
  }

  // Fusiona las mallas estáticas que comparten material: miles de piezas
  // pasan a ser unas pocas decenas de llamadas de dibujo.
  // Marca con userData.dynamic = true lo que se anima (no se fusiona).
  _mergeStatic() {
    const buckets = new Map();
    const visit = (o) => {
      if (o.userData.dynamic) return;
      if (o.isMesh && !Array.isArray(o.material) && o.visible) {
        const k = o.material.uuid + '|' + o.castShadow + '|' + o.receiveShadow;
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(o);
      }
      for (const c of o.children) visit(c);
    };
    visit(this.root);
    let before = 0, after = 0;
    for (const meshes of buckets.values()) {
      before += meshes.length;
      if (meshes.length < 2) { after++; continue; }
      const geos = meshes.map((m) => {
        let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        if (!g.attributes.normal) g.computeVertexNormals();
        g.clearGroups();
        g.applyMatrix4(m.matrixWorld);
        return g;
      });
      const merged = mergeGeometries(geos, false);
      if (!merged) { after += meshes.length; continue; }
      const mm = new THREE.Mesh(merged, meshes[0].material);
      mm.castShadow = meshes[0].castShadow;
      mm.receiveShadow = meshes[0].receiveShadow;
      for (const m of meshes) m.removeFromParent();
      this.root.add(mm);
      after++;
    }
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
