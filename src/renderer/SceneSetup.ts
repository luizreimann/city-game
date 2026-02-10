import * as THREE from 'three';

export interface SceneContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  gridSize: number;
  dirLight: THREE.DirectionalLight;
  ambientLight: THREE.AmbientLight;
  hemiLight: THREE.HemisphereLight;
}

export function createScene(canvas: HTMLCanvasElement, gridSize: number): SceneContext {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setClearColor(0x87ceeb);

  // Enable shadows (BasicShadowMap is much cheaper than PCFSoft)
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    500
  );

  const center = gridSize / 2;
  const dist = gridSize * 1.2;
  camera.position.set(center + dist * 0.7, dist * 0.8, center + dist * 0.7);
  camera.lookAt(center, 0, center);

  const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
  dirLight.position.set(gridSize, gridSize * 1.5, gridSize * 0.5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  dirLight.shadow.bias = -0.0005;
  const halfSize = gridSize * 0.6;
  dirLight.shadow.camera.left = -halfSize;
  dirLight.shadow.camera.right = halfSize;
  dirLight.shadow.camera.top = halfSize;
  dirLight.shadow.camera.bottom = -halfSize;
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = gridSize * 4;
  scene.add(dirLight);
  scene.add(dirLight.target);

  // Hemisphere light for sky/ground color bounce
  const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x556b2f, 0.3);
  scene.add(hemiLight);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  return { scene, camera, renderer, gridSize, dirLight, ambientLight, hemiLight };
}
