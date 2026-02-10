import * as THREE from 'three';
import type { SceneContext } from '../renderer/SceneSetup.ts';

export interface CellCoord {
  x: number;
  y: number;
}

export class InputSystem {
  private ctx: SceneContext;
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();
  private groundPlane: THREE.Mesh;
  private canvas: HTMLCanvasElement;

  private isPanning = false;
  private panStart = new THREE.Vector2();

  private orbitAngle = Math.PI / 4;
  private targetOrbitAngle = Math.PI / 4;
  private orbitDistance = 0;
  private orbitTarget = new THREE.Vector3();
  private targetOrbitTarget = new THREE.Vector3();
  private zoomLevel = 1;
  private targetZoomLevel = 1;

  private keysDown = new Set<string>();
  private readonly KEY_PAN_SPEED = 0.4;
  private readonly ROTATION_SPEED = 2.5;
  private readonly LERP_FACTOR = 0.1;

  private isDragging = false;
  private lastDragCell: string | null = null;

  hoveredCell: CellCoord | null = null;
  onCellClick: ((cell: CellCoord) => void) | null = null;

  constructor(ctx: SceneContext, groundPlane: THREE.Mesh, canvas: HTMLCanvasElement) {
    this.ctx = ctx;
    this.groundPlane = groundPlane;
    this.canvas = canvas;

    const center = ctx.gridSize / 2;
    this.orbitTarget.set(center, 0, center);
    this.targetOrbitTarget.copy(this.orbitTarget);
    const dx = ctx.camera.position.x - center;
    const dz = ctx.camera.position.z - center;
    this.orbitDistance = Math.sqrt(dx * dx + dz * dz);
    this.orbitAngle = Math.atan2(dz, dx);
    this.targetOrbitAngle = this.orbitAngle;

    canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
    canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    canvas.addEventListener('mouseup', (e) => this.onMouseUp(e));
    canvas.addEventListener('mouseleave', () => this.onMouseLeave());
    canvas.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
  }

  update(): void {
    this.handleKeyboardPan();
    this.handleKeyboardRotation();

    this.orbitAngle += (this.targetOrbitAngle - this.orbitAngle) * this.LERP_FACTOR;
    this.zoomLevel += (this.targetZoomLevel - this.zoomLevel) * this.LERP_FACTOR;
    this.orbitTarget.lerp(this.targetOrbitTarget, this.LERP_FACTOR);

    this.applyCamera();

    this.hoveredCell = this.pickCell();

    if (this.isDragging && this.hoveredCell) {
      const key = `${this.hoveredCell.x},${this.hoveredCell.y}`;
      if (key !== this.lastDragCell) {
        this.lastDragCell = key;
        this.onCellClick?.(this.hoveredCell);
      }
    }
  }

  private handleKeyboardPan(): void {
    const forward = new THREE.Vector3();
    this.ctx.camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    const right = new THREE.Vector3();
    right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    const speed = this.KEY_PAN_SPEED * this.zoomLevel;

    if (this.keysDown.has('w')) this.targetOrbitTarget.add(forward.clone().multiplyScalar(speed));
    if (this.keysDown.has('s')) this.targetOrbitTarget.add(forward.clone().multiplyScalar(-speed));
    if (this.keysDown.has('a')) this.targetOrbitTarget.add(right.clone().multiplyScalar(-speed));
    if (this.keysDown.has('d')) this.targetOrbitTarget.add(right.clone().multiplyScalar(speed));
  }

  private onMouseMove(e: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    if (this.isPanning) {
      const dx = (e.clientX - this.panStart.x) * 0.05;
      const dy = (e.clientY - this.panStart.y) * 0.05;

      const forward = new THREE.Vector3();
      this.ctx.camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();

      const right = new THREE.Vector3();
      right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

      this.targetOrbitTarget.add(right.multiplyScalar(-dx));
      this.targetOrbitTarget.add(forward.multiplyScalar(dy));

      this.panStart.set(e.clientX, e.clientY);
    }
  }

  private onMouseDown(e: MouseEvent): void {
    if (e.button === 2 || e.button === 1) {
      this.isPanning = true;
      this.panStart.set(e.clientX, e.clientY);
    } else if (e.button === 0) {
      const cell = this.pickCell();
      if (cell && this.onCellClick) {
        this.onCellClick(cell);
        this.isDragging = true;
        this.lastDragCell = `${cell.x},${cell.y}`;
      }
    }
  }

  private onMouseUp(e: MouseEvent): void {
    if (e.button === 2 || e.button === 1) {
      this.isPanning = false;
    } else if (e.button === 0) {
      this.isDragging = false;
      this.lastDragCell = null;
    }
  }

  private onMouseLeave(): void {
    this.isPanning = false;
    this.isDragging = false;
    this.lastDragCell = null;
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    this.targetZoomLevel += e.deltaY * 0.001;
    this.targetZoomLevel = Math.max(0.3, Math.min(3, this.targetZoomLevel));
  }

  private handleKeyboardRotation(): void {
    if (this.keysDown.has('q')) this.targetOrbitAngle -= this.ROTATION_SPEED * 0.02;
    if (this.keysDown.has('e')) this.targetOrbitAngle += this.ROTATION_SPEED * 0.02;
  }

  private onKeyDown(e: KeyboardEvent): void {
    this.keysDown.add(e.key.toLowerCase());
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keysDown.delete(e.key.toLowerCase());
  }

  private applyCamera(): void {
    const dist = this.orbitDistance * this.zoomLevel;
    const height = dist * 0.6;
    const horizontalDist = dist * 0.8;

    this.ctx.camera.position.set(
      this.orbitTarget.x + Math.cos(this.orbitAngle) * horizontalDist,
      height,
      this.orbitTarget.z + Math.sin(this.orbitAngle) * horizontalDist
    );
    this.ctx.camera.lookAt(this.orbitTarget);
  }

  private pickCell(): CellCoord | null {
    this.raycaster.setFromCamera(this.mouse, this.ctx.camera);
    const intersects = this.raycaster.intersectObject(this.groundPlane);
    if (intersects.length === 0) return null;

    const point = intersects[0].point;
    const x = Math.floor(point.x);
    const y = Math.floor(point.z);

    if (x < 0 || x >= this.ctx.gridSize || y < 0 || y >= this.ctx.gridSize) return null;
    return { x, y };
  }
}
