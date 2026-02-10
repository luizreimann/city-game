import * as THREE from 'three';
import type { SceneContext } from './SceneSetup.ts';

// Time-of-day keyframes: [normalizedTime, sunIntensity, ambientIntensity, sunR, sunG, sunB, ambR, ambG, ambB, skyR, skyG, skyB]
const KF: number[][] = [
  [0.00,  0.05, 0.12,  0.10, 0.10, 0.20,  0.05, 0.05, 0.12,  0.02, 0.02, 0.08],
  [0.20,  0.08, 0.15,  0.15, 0.12, 0.25,  0.08, 0.06, 0.15,  0.05, 0.04, 0.12],
  [0.25,  0.35, 0.35,  1.00, 0.60, 0.30,  0.40, 0.25, 0.20,  0.90, 0.55, 0.35],
  [0.30,  0.60, 0.50,  1.00, 0.80, 0.50,  0.55, 0.40, 0.30,  0.95, 0.70, 0.50],
  [0.35,  0.80, 0.55,  1.00, 0.95, 0.85,  0.60, 0.55, 0.50,  0.53, 0.81, 0.92],
  [0.50,  1.00, 0.60,  1.00, 1.00, 0.95,  0.65, 0.65, 0.60,  0.53, 0.81, 0.92],
  [0.65,  0.85, 0.55,  1.00, 0.95, 0.85,  0.60, 0.55, 0.50,  0.53, 0.81, 0.92],
  [0.75,  0.50, 0.40,  1.00, 0.55, 0.25,  0.50, 0.30, 0.20,  0.95, 0.50, 0.30],
  [0.80,  0.20, 0.25,  0.60, 0.30, 0.20,  0.25, 0.15, 0.15,  0.30, 0.15, 0.20],
  [0.85,  0.05, 0.12,  0.10, 0.10, 0.20,  0.05, 0.05, 0.12,  0.02, 0.02, 0.08],
  [1.00,  0.05, 0.12,  0.10, 0.10, 0.20,  0.05, 0.05, 0.12,  0.02, 0.02, 0.08],
];

export class DayNightSystem {
  private dirLight: THREE.DirectionalLight;
  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private ctx: SceneContext;
  private gridSize: number;
  private center: number;
  private radius: number;

  // Pre-allocated reusable Color to avoid GC pressure
  private _skyColor = new THREE.Color();

  constructor(ctx: SceneContext) {
    this.ctx = ctx;
    this.dirLight = ctx.dirLight;
    this.ambientLight = ctx.ambientLight;
    this.hemiLight = ctx.hemiLight;
    this.gridSize = ctx.gridSize;
    this.center = ctx.gridSize / 2;
    this.radius = ctx.gridSize * 1.5;
  }

  update(normalizedTime: number): void {
    // Find surrounding keyframes
    let i0 = 0;
    for (let i = 0; i < KF.length - 1; i++) {
      if (normalizedTime >= KF[i][0] && normalizedTime <= KF[i + 1][0]) {
        i0 = i;
        break;
      }
    }
    const k0 = KF[i0];
    const k1 = KF[i0 + 1];
    const range = k1[0] - k0[0];
    const f = range > 0 ? (normalizedTime - k0[0]) / range : 0;

    const l = (a: number, b: number) => a + (b - a) * f;

    // Sun light — set directly on existing Color, no allocation
    this.dirLight.color.setRGB(l(k0[3], k1[3]), l(k0[4], k1[4]), l(k0[5], k1[5]));
    this.dirLight.intensity = l(k0[1], k1[1]);

    // Position sun
    const elevation = Math.PI * (normalizedTime - 0.25);
    const sunY = Math.sin(elevation) * this.radius;
    const sunXZ = Math.cos(elevation) * this.radius;
    this.dirLight.position.set(this.center + sunXZ * 0.7, Math.max(sunY, 0.5), this.center + sunXZ * 0.3);
    this.dirLight.target.position.set(this.center, 0, this.center);
    this.dirLight.shadow.camera.updateProjectionMatrix();

    // Ambient light
    this.ambientLight.color.setRGB(l(k0[6], k1[6]), l(k0[7], k1[7]), l(k0[8], k1[8]));
    this.ambientLight.intensity = l(k0[2], k1[2]);

    // Sky color — reuse pre-allocated Color
    this._skyColor.setRGB(l(k0[9], k1[9]), l(k0[10], k1[10]), l(k0[11], k1[11]));

    // Hemisphere light
    this.hemiLight.color.copy(this._skyColor);
    const night = normalizedTime < 0.25 || normalizedTime > 0.78;
    if (night) {
      this.hemiLight.groundColor.setRGB(0.08, 0.06, 0.03);
      this.hemiLight.intensity = 0.15;
    } else {
      this.hemiLight.groundColor.setRGB(0.33, 0.42, 0.18);
      this.hemiLight.intensity = 0.3;
    }

    this.ctx.renderer.setClearColor(this._skyColor);
  }

  isNight(normalizedTime: number): boolean {
    return normalizedTime < 0.25 || normalizedTime > 0.78;
  }
}
