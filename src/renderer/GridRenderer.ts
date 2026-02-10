import * as THREE from 'three';
import type { SceneContext } from './SceneSetup.ts';
import { GameState, TileType, ResidentialDensity, CommercialDensity, IndustrialDensity } from '../game/GameState.ts';
import { createTileMaterials, createRoadMaterial, type TileMaterials, type RoadNeighbors, type VariantMaterials } from './TextureFactory.ts';

// ---- Shared geometry pool (created once, reused everywhere) ----
const GEO_CACHE = new Map<string, THREE.BufferGeometry>();

function box(w: number, h: number, d: number): THREE.BoxGeometry {
  const key = `b${w}_${h}_${d}`;
  let g = GEO_CACHE.get(key) as THREE.BoxGeometry | undefined;
  if (!g) { g = new THREE.BoxGeometry(w, h, d); GEO_CACHE.set(key, g); }
  return g;
}

function cone(r: number, h: number, seg: number): THREE.ConeGeometry {
  const key = `c${r}_${h}_${seg}`;
  let g = GEO_CACHE.get(key) as THREE.ConeGeometry | undefined;
  if (!g) { g = new THREE.ConeGeometry(r, h, seg); GEO_CACHE.set(key, g); }
  return g;
}

function cyl(rt: number, rb: number, h: number, seg: number): THREE.CylinderGeometry {
  const key = `y${rt}_${rb}_${h}_${seg}`;
  let g = GEO_CACHE.get(key) as THREE.CylinderGeometry | undefined;
  if (!g) { g = new THREE.CylinderGeometry(rt, rb, h, seg); GEO_CACHE.set(key, g); }
  return g;
}

function plane(w: number, h: number): THREE.PlaneGeometry {
  const key = `p${w}_${h}`;
  let g = GEO_CACHE.get(key) as THREE.PlaneGeometry | undefined;
  if (!g) { g = new THREE.PlaneGeometry(w, h); GEO_CACHE.set(key, g); }
  return g;
}

// ---- Road material cache (max 16 combos) ----
const ROAD_MAT_CACHE = new Map<number, THREE.MeshStandardMaterial>();

function roadNeighborKey(n: RoadNeighbors): number {
  return (n.north ? 1 : 0) | (n.south ? 2 : 0) | (n.west ? 4 : 0) | (n.east ? 8 : 0);
}

function getCachedRoadMaterial(neighbors: RoadNeighbors): THREE.MeshStandardMaterial {
  const key = roadNeighborKey(neighbors);
  let mat = ROAD_MAT_CACHE.get(key);
  if (!mat) { mat = createRoadMaterial(neighbors); ROAD_MAT_CACHE.set(key, mat); }
  return mat;
}

// ---- Shared chimney/metal material ----
const CHIMNEY_MAT = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.9 });

// ---- Helper: add mesh to group with shadow flags ----
function addMesh(group: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], px: number, py: number, pz: number, ry: number = 0, sy: number = 1): void {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(px, py, pz);
  if (ry !== 0) m.rotation.y = ry;
  if (sy !== 1) m.scale.y = sy;
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
}

export class GridRenderer {
  private ctx: SceneContext;
  private tileMeshes: (THREE.Mesh | THREE.Group | null)[] = [];
  private groundPlane: THREE.Mesh;
  private highlightMesh: THREE.Mesh;
  private previewMesh: THREE.Mesh;
  private gridLines: THREE.LineSegments;
  private materials: TileMaterials;

  constructor(ctx: SceneContext, state: GameState) {
    this.ctx = ctx;
    this.materials = createTileMaterials();

    this.groundPlane = new THREE.Mesh(plane(state.width, state.height), this.materials.ground);
    this.groundPlane.rotation.x = -Math.PI / 2;
    this.groundPlane.position.set(state.width / 2, -0.01, state.height / 2);
    this.groundPlane.receiveShadow = true;
    ctx.scene.add(this.groundPlane);

    const highlightMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.3,
      depthTest: true,
    });
    this.highlightMesh = new THREE.Mesh(plane(1, 1), highlightMat);
    this.highlightMesh.rotation.x = -Math.PI / 2;
    this.highlightMesh.position.y = 0.02;
    this.highlightMesh.visible = false;
    ctx.scene.add(this.highlightMesh);

    const previewMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.5,
    });
    this.previewMesh = new THREE.Mesh(box(0.9, 0.3, 0.9), previewMat);
    this.previewMesh.visible = false;
    ctx.scene.add(this.previewMesh);

    const gridLinesMat = new THREE.LineBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.08,
    });
    const gridLinesGeo = new THREE.BufferGeometry();
    const points: number[] = [];
    for (let i = 0; i <= state.width; i++) {
      points.push(i, 0.005, 0, i, 0.005, state.height);
    }
    for (let j = 0; j <= state.height; j++) {
      points.push(0, 0.005, j, state.width, 0.005, j);
    }
    gridLinesGeo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.gridLines = new THREE.LineSegments(gridLinesGeo, gridLinesMat);
    ctx.scene.add(this.gridLines);

    this.tileMeshes = new Array(state.width * state.height).fill(null);

    this.rebuildAll(state);
  }

  rebuildAll(state: GameState): void {
    for (let y = 0; y < state.height; y++) {
      for (let x = 0; x < state.width; x++) {
        this.buildSingleTile(state, x, y);
      }
    }
  }

  updateTile(state: GameState, x: number, y: number): void {
    this.buildSingleTile(state, x, y);

    const neighbors = state.getNeighbors4(x, y);
    for (const n of neighbors) {
      if (state.getTile(n.x, n.y) === TileType.Road) {
        this.buildSingleTile(state, n.x, n.y);
      }
    }
  }

  // Remove mesh from scene. Do NOT dispose shared geometries or materials.
  private removeMesh(idx: number): void {
    const existing = this.tileMeshes[idx];
    if (!existing) return;
    this.ctx.scene.remove(existing);
    // Geometries are shared from pool — never dispose them.
    // Materials are shared from TileMaterials/cache — never dispose them.
    this.tileMeshes[idx] = null;
  }

  private getRoadNeighbors(state: GameState, x: number, y: number): RoadNeighbors {
    return {
      north: state.getTile(x, y - 1) === TileType.Road,
      south: state.getTile(x, y + 1) === TileType.Road,
      west: state.getTile(x - 1, y) === TileType.Road,
      east: state.getTile(x + 1, y) === TileType.Road,
    };
  }

  private buildSingleTile(state: GameState, x: number, y: number): void {
    const idx = state.index(x, y);
    const type = state.getTile(x, y);

    this.removeMesh(idx);

    if (type === TileType.Empty) return;

    if (type === TileType.Road) {
      const neighbors = this.getRoadNeighbors(state, x, y);
      const mat = getCachedRoadMaterial(neighbors);
      const mesh = new THREE.Mesh(plane(1, 1), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x + 0.5, 0.005, y + 0.5);
      mesh.receiveShadow = true;
      this.ctx.scene.add(mesh);
      this.tileMeshes[idx] = mesh;
    } else if (type === TileType.Residential) {
      const density = state.densities[idx] as ResidentialDensity;
      const variant = state.variants[idx] % 3;
      const group = new THREE.Group();

      const variantSets: VariantMaterials[][] = [
        this.materials.resLow,
        this.materials.resMed,
        this.materials.resHigh,
      ];
      const vm = variantSets[density]?.[variant] ?? this.materials.resLow[0];

      if (density === ResidentialDensity.Low) {
        if (variant === 0) {
          const bH = 0.35 + Math.random() * 0.1;
          addMesh(group, box(0.55, bH, 0.55), vm.wall, 0, bH / 2, 0);
          addMesh(group, cone(0.46, 0.22, 4), vm.roof, 0, bH + 0.11, 0, Math.PI / 4);
        } else if (variant === 1) {
          const bH = 0.3 + Math.random() * 0.1;
          addMesh(group, box(0.55, bH, 0.4), vm.wall, 0, bH / 2, 0.05);
          const wH = bH * 0.85;
          addMesh(group, box(0.3, wH, 0.35), vm.wall, 0.12, wH / 2, -0.2);
          addMesh(group, cone(0.42, 0.18, 4), vm.roof, 0, bH + 0.09, 0.05, Math.PI / 4);
        } else {
          const bH = 0.28 + Math.random() * 0.08;
          addMesh(group, box(0.65, bH, 0.45), vm.wall, 0, bH / 2, 0);
          addMesh(group, cone(0.5, 0.16, 4), vm.roof, 0, bH + 0.08, 0, Math.PI / 4);
        }
      } else if (density === ResidentialDensity.Medium) {
        if (variant === 0) {
          const bH = 0.6 + Math.random() * 0.25;
          addMesh(group, box(0.75, bH, 0.75), vm.wall, 0, bH / 2, 0);
          addMesh(group, box(0.8, 0.05, 0.8), vm.roof, 0, bH + 0.025, 0);
        } else if (variant === 1) {
          const h1 = 0.5 + Math.random() * 0.2;
          addMesh(group, box(0.7, h1, 0.5), vm.wall, 0, h1 / 2, 0.1);
          const h2 = h1 + 0.2 + Math.random() * 0.15;
          addMesh(group, box(0.45, h2, 0.45), vm.wall, 0, h2 / 2, -0.12);
          addMesh(group, box(0.5, 0.05, 0.5), vm.roof, 0, h2 + 0.025, -0.12);
        } else {
          const bH = 0.55 + Math.random() * 0.2;
          addMesh(group, box(0.8, bH, 0.35), vm.wall, 0, bH / 2, 0.2);
          const wH = bH * 0.9;
          addMesh(group, box(0.25, wH, 0.55), vm.wall, -0.27, wH / 2, -0.05);
          addMesh(group, box(0.25, wH, 0.55), vm.wall, 0.27, wH / 2, -0.05);
          addMesh(group, box(0.85, 0.05, 0.4), vm.roof, 0, bH + 0.025, 0.2);
        }
      } else {
        if (variant === 0) {
          const bH = 1.0 + Math.random() * 0.5;
          addMesh(group, box(0.7, bH, 0.7), vm.wall, 0, bH / 2, 0);
          addMesh(group, box(0.75, 0.06, 0.75), vm.roof, 0, bH + 0.03, 0);
        } else if (variant === 1) {
          const baseH = 0.5 + Math.random() * 0.2;
          addMesh(group, box(0.8, baseH, 0.8), vm.wall, 0, baseH / 2, 0);
          const topH = 0.7 + Math.random() * 0.4;
          addMesh(group, box(0.6, topH, 0.6), vm.wall, 0, baseH + topH / 2, 0);
          addMesh(group, box(0.65, 0.06, 0.65), vm.roof, 0, baseH + topH + 0.03, 0);
        } else {
          const h = 0.9 + Math.random() * 0.5;
          addMesh(group, box(0.35, h, 0.7), vm.wall, -0.2, h / 2, 0);
          addMesh(group, box(0.35, h, 0.7), vm.wall, 0.2, h / 2, 0);
          addMesh(group, box(0.75, 0.15, 0.3), vm.wall, 0, h * 0.65, 0);
          addMesh(group, box(0.4, 0.05, 0.75), vm.roof, -0.2, h + 0.025, 0);
          addMesh(group, box(0.4, 0.05, 0.75), vm.roof, 0.2, h + 0.025, 0);
        }
      }

      group.position.set(x + 0.5, 0, y + 0.5);
      this.ctx.scene.add(group);
      this.tileMeshes[idx] = group;
    } else if (type === TileType.Commercial) {
      const density = state.densities[idx] as CommercialDensity;
      const variant = state.variants[idx] % 3;
      const group = new THREE.Group();

      const comSets: VariantMaterials[][] = [this.materials.comSmall, this.materials.comLarge];
      const vm = comSets[density]?.[variant] ?? this.materials.comSmall[0];

      if (density === CommercialDensity.Small) {
        if (variant === 0) {
          const bH = 0.4 + Math.random() * 0.15;
          addMesh(group, box(0.7, bH, 0.6), vm.wall, 0, bH / 2, 0);
          addMesh(group, box(0.75, 0.04, 0.65), vm.roof, 0, bH + 0.02, 0);
        } else if (variant === 1) {
          const bH = 0.35 + Math.random() * 0.15;
          addMesh(group, box(0.65, bH, 0.65), vm.wall, 0, bH / 2, 0);
          addMesh(group, box(0.75, 0.03, 0.2), vm.roof, 0, bH * 0.7, 0.35);
          addMesh(group, box(0.7, 0.04, 0.7), vm.roof, 0, bH + 0.02, 0);
        } else {
          const bH = 0.3 + Math.random() * 0.1;
          addMesh(group, box(0.85, bH, 0.5), vm.wall, 0, bH / 2, 0);
          addMesh(group, box(0.9, 0.04, 0.55), vm.roof, 0, bH + 0.02, 0);
        }
      } else {
        if (variant === 0) {
          const bH = 0.9 + Math.random() * 0.4;
          addMesh(group, box(0.75, bH, 0.75), vm.wall, 0, bH / 2, 0);
          addMesh(group, box(0.8, 0.06, 0.8), vm.roof, 0, bH + 0.03, 0);
        } else if (variant === 1) {
          const baseH = 0.4 + Math.random() * 0.15;
          addMesh(group, box(0.85, baseH, 0.85), vm.wall, 0, baseH / 2, 0);
          const topH = 0.6 + Math.random() * 0.3;
          addMesh(group, box(0.55, topH, 0.55), vm.wall, 0, baseH + topH / 2, 0);
          addMesh(group, box(0.6, 0.05, 0.6), vm.roof, 0, baseH + topH + 0.025, 0);
        } else {
          const bH = 0.8 + Math.random() * 0.3;
          addMesh(group, box(0.8, bH, 0.45), vm.wall, 0, bH / 2, 0.15);
          const wH = bH * 0.75;
          addMesh(group, box(0.4, wH, 0.5), vm.wall, 0.2, wH / 2, -0.2);
          addMesh(group, box(0.85, 0.05, 0.5), vm.roof, 0, bH + 0.025, 0.15);
        }
      }

      group.position.set(x + 0.5, 0, y + 0.5);
      this.ctx.scene.add(group);
      this.tileMeshes[idx] = group;
    } else if (type === TileType.Industrial) {
      const density = state.densities[idx] as IndustrialDensity;
      const variant = state.variants[idx] % 3;
      const group = new THREE.Group();

      const indSets: VariantMaterials[][] = [this.materials.indSmall, this.materials.indLarge];
      const vm = indSets[density]?.[variant] ?? this.materials.indSmall[0];

      if (density === IndustrialDensity.Small) {
        if (variant === 0) {
          const bH = 0.35 + Math.random() * 0.15;
          addMesh(group, box(0.8, bH, 0.7), vm.wall, 0, bH / 2, 0);
          addMesh(group, box(0.85, 0.04, 0.75), vm.roof, 0, bH + 0.02, 0);
          const chH = 0.25 + Math.random() * 0.15;
          addMesh(group, cyl(0.05, 0.07, chH, 5), CHIMNEY_MAT, 0.3, bH + chH / 2, -0.25);
        } else if (variant === 1) {
          const bH = 0.3 + Math.random() * 0.1;
          addMesh(group, box(0.75, bH, 0.75), vm.wall, 0, bH / 2, 0);
          addMesh(group, cone(0.58, 0.12, 4), vm.roof, 0, bH + 0.06, 0, Math.PI / 4);
        } else {
          const bH = 0.3 + Math.random() * 0.1;
          addMesh(group, box(0.7, bH, 0.6), vm.wall, -0.05, bH / 2, 0);
          const tH = bH * 0.8;
          addMesh(group, cyl(0.1, 0.1, tH, 5), CHIMNEY_MAT, 0.35, tH / 2, 0.15);
          addMesh(group, box(0.75, 0.04, 0.65), vm.roof, -0.05, bH + 0.02, 0);
        }
      } else {
        if (variant === 0) {
          const bH = 0.5 + Math.random() * 0.2;
          addMesh(group, box(0.9, bH, 0.85), vm.wall, 0, bH / 2, 0);
          addMesh(group, box(0.92, 0.05, 0.87), vm.roof, 0, bH + 0.025, 0);
          const ch1H = 0.4 + Math.random() * 0.2;
          addMesh(group, cyl(0.06, 0.08, ch1H, 5), CHIMNEY_MAT, 0.3, bH + ch1H / 2, -0.3);
          addMesh(group, cyl(0.06, 0.08, ch1H, 5), CHIMNEY_MAT, 0.15, bH + ch1H * 0.8 / 2, -0.3, 0, 0.8);
        } else if (variant === 1) {
          const bH = 0.45 + Math.random() * 0.15;
          addMesh(group, box(0.85, bH, 0.7), vm.wall, 0, bH / 2, 0.05);
          const sH = bH * 1.2;
          addMesh(group, cyl(0.12, 0.12, sH, 5), CHIMNEY_MAT, -0.25, sH / 2, -0.3);
          addMesh(group, cyl(0.12, 0.12, sH, 5), CHIMNEY_MAT, 0.05, sH / 2, -0.3);
          addMesh(group, box(0.9, 0.05, 0.75), vm.roof, 0, bH + 0.025, 0.05);
        } else {
          const h1 = 0.45 + Math.random() * 0.15;
          addMesh(group, box(0.55, h1, 0.8), vm.wall, -0.18, h1 / 2, 0);
          const h2 = 0.35 + Math.random() * 0.1;
          addMesh(group, box(0.4, h2, 0.65), vm.wall, 0.28, h2 / 2, 0.05);
          const chH = 0.35 + Math.random() * 0.15;
          addMesh(group, cyl(0.07, 0.09, chH, 5), CHIMNEY_MAT, 0.28, h2 + chH / 2, -0.2);
          addMesh(group, box(0.6, 0.05, 0.85), vm.roof, -0.18, h1 + 0.025, 0);
        }
      }

      group.position.set(x + 0.5, 0, y + 0.5);
      this.ctx.scene.add(group);
      this.tileMeshes[idx] = group;
    }
  }

  showHighlight(x: number, y: number): void {
    this.highlightMesh.position.set(x + 0.5, 0.02, y + 0.5);
    this.highlightMesh.visible = true;
  }

  hideHighlight(): void {
    this.highlightMesh.visible = false;
  }

  private static PREVIEW_COLORS: Record<string, number> = {
    road: 0x888888,
    res_low: 0xc9b88c,
    res_medium: 0xb8a878,
    res_high: 0xc0c8d0,
    com_small: 0x5b9bd5,
    com_large: 0x3a7ac0,
    ind_small: 0x8a9bae,
    ind_large: 0x6a7a8a,
    bulldoze: 0xff4444,
  };

  private static PREVIEW_HEIGHTS: Record<string, number> = {
    road: 0.02,
    res_low: 0.45,
    res_medium: 0.75,
    res_high: 1.2,
    com_small: 0.45,
    com_large: 1.0,
    ind_small: 0.4,
    ind_large: 0.6,
    bulldoze: 0.1,
  };

  showPreview(x: number, y: number, valid: boolean, toolType: string): void {
    if (toolType === 'select') {
      this.previewMesh.visible = false;
      return;
    }
    const color = valid ? (GridRenderer.PREVIEW_COLORS[toolType] ?? 0xffffff) : 0xff4444;
    (this.previewMesh.material as THREE.MeshStandardMaterial).color.setHex(color);

    const h = GridRenderer.PREVIEW_HEIGHTS[toolType] ?? 0.3;
    this.previewMesh.scale.set(1, h / 0.3, 1);
    this.previewMesh.position.set(x + 0.5, h / 2, y + 0.5);
    this.previewMesh.visible = true;
  }

  hidePreview(): void {
    this.previewMesh.visible = false;
  }

  getGroundPlane(): THREE.Mesh {
    return this.groundPlane;
  }
}
