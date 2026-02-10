import * as THREE from 'three';

const TEX_SIZE = 128;

function createCanvas(size: number = TEX_SIZE): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function noise(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number, color: string = '#000') {
  for (let i = 0; i < w * h * 0.15; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const size = Math.random() * 2 + 0.5;
    ctx.globalAlpha = Math.random() * alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 1;
}

export function createGrassTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas();
  const s = TEX_SIZE;

  ctx.fillStyle = '#4a7c3f';
  ctx.fillRect(0, 0, s, s);

  const grassColors = ['#3d6b35', '#5a8f4a', '#4e8342', '#3f7038', '#68a455'];
  for (let i = 0; i < 800; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    ctx.fillStyle = grassColors[Math.floor(Math.random() * grassColors.length)];
    ctx.globalAlpha = 0.3 + Math.random() * 0.4;
    ctx.fillRect(x, y, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < 200; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const h = 3 + Math.random() * 6;
    ctx.strokeStyle = grassColors[Math.floor(Math.random() * grassColors.length)];
    ctx.globalAlpha = 0.4 + Math.random() * 0.3;
    ctx.lineWidth = 0.5 + Math.random();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 3, y - h);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  noise(ctx, s, s, 0.06, '#2a4a20');

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

export interface RoadNeighbors {
  north: boolean;
  south: boolean;
  east: boolean;
  west: boolean;
}

export function createContextRoadTexture(neighbors: RoadNeighbors): THREE.CanvasTexture {
  const s = 256;
  const [c, ctx] = createCanvas(s);

  const { north, south, east, west } = neighbors;
  const sidewalkW = Math.round(s * 0.12);
  const curbW = Math.round(s * 0.015);

  // Sidewalk base (light gray concrete)
  ctx.fillStyle = '#b0a89a';
  ctx.fillRect(0, 0, s, s);
  // Sidewalk tile pattern
  ctx.strokeStyle = '#9a9285';
  ctx.lineWidth = 1;
  const tileSize = Math.round(s * 0.06);
  for (let ty = 0; ty < s; ty += tileSize) {
    for (let tx = 0; tx < s; tx += tileSize) {
      ctx.strokeRect(tx, ty, tileSize, tileSize);
    }
  }
  noise(ctx, s, s, 0.03, '#8a8275');

  // Asphalt area (center, extended toward connected neighbors)
  const roadL = west ? 0 : sidewalkW;
  const roadR = east ? s : s - sidewalkW;
  const roadT = north ? 0 : sidewalkW;
  const roadB = south ? s : s - sidewalkW;

  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(roadL, roadT, roadR - roadL, roadB - roadT);
  // Asphalt noise
  ctx.save();
  ctx.beginPath();
  ctx.rect(roadL, roadT, roadR - roadL, roadB - roadT);
  ctx.clip();
  noise(ctx, s, s, 0.07, '#2a2a2a');
  noise(ctx, s, s, 0.04, '#4a4a4a');
  ctx.restore();

  // Curb lines (dark border between sidewalk and asphalt)
  ctx.fillStyle = '#666';
  if (!west) ctx.fillRect(roadL - curbW, roadT, curbW, roadB - roadT);
  if (!east) ctx.fillRect(roadR, roadT, curbW, roadB - roadT);
  if (!north) ctx.fillRect(roadL, roadT - curbW, roadR - roadL, curbW);
  if (!south) ctx.fillRect(roadL, roadB, roadR - roadL, curbW);

  // Center of road
  const cx = (roadL + roadR) / 2;
  const cy = (roadT + roadB) / 2;

  const connCount = [north, south, east, west].filter(Boolean).length;
  const isVertical = north && south && !east && !west;
  const isHorizontal = east && west && !north && !south;

  // Dashed center line for straight roads
  ctx.strokeStyle = '#e8d44d';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  if (isVertical) {
    ctx.beginPath();
    ctx.moveTo(cx, roadT);
    ctx.lineTo(cx, roadB);
    ctx.stroke();
  } else if (isHorizontal) {
    ctx.beginPath();
    ctx.moveTo(roadL, cy);
    ctx.lineTo(roadR, cy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Crosswalks at intersections (3+ connections) or T-junctions
  if (connCount >= 3) {
    drawCrosswalks(ctx, s, sidewalkW, neighbors);
  } else if (connCount === 2 && !isVertical && !isHorizontal) {
    // Corner — draw crosswalks on the open sides
    drawCrosswalks(ctx, s, sidewalkW, neighbors);
  }

  // Edge lane lines (white) on sides that connect to other roads
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  if (north) {
    ctx.beginPath(); ctx.moveTo(roadL + 4, 0); ctx.lineTo(roadL + 4, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(roadR - 4, 0); ctx.lineTo(roadR - 4, cy); ctx.stroke();
  }
  if (south) {
    ctx.beginPath(); ctx.moveTo(roadL + 4, cy); ctx.lineTo(roadL + 4, s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(roadR - 4, cy); ctx.lineTo(roadR - 4, s); ctx.stroke();
  }
  if (west) {
    ctx.beginPath(); ctx.moveTo(0, roadT + 4); ctx.lineTo(cx, roadT + 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, roadB - 4); ctx.lineTo(cx, roadB - 4); ctx.stroke();
  }
  if (east) {
    ctx.beginPath(); ctx.moveTo(cx, roadT + 4); ctx.lineTo(s, roadT + 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, roadB - 4); ctx.lineTo(s, roadB - 4); ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function drawCrosswalks(
  ctx: CanvasRenderingContext2D,
  s: number,
  sidewalkW: number,
  neighbors: RoadNeighbors
): void {
  const stripeW = Math.round(s * 0.025);
  const stripeGap = Math.round(s * 0.02);
  const stripeLen = Math.round(sidewalkW * 0.85);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';

  // North crosswalk (horizontal stripes near top)
  if (neighbors.north) {
    const yStart = sidewalkW + 2;
    const xStart = neighbors.west ? 0 : sidewalkW;
    const xEnd = neighbors.east ? s : s - sidewalkW;
    for (let x = xStart + stripeGap; x < xEnd - stripeGap; x += stripeW + stripeGap) {
      ctx.fillRect(x, yStart, stripeW, stripeLen);
    }
  }
  // South crosswalk
  if (neighbors.south) {
    const yStart = s - sidewalkW - stripeLen - 2;
    const xStart = neighbors.west ? 0 : sidewalkW;
    const xEnd = neighbors.east ? s : s - sidewalkW;
    for (let x = xStart + stripeGap; x < xEnd - stripeGap; x += stripeW + stripeGap) {
      ctx.fillRect(x, yStart, stripeW, stripeLen);
    }
  }
  // West crosswalk (vertical stripes near left)
  if (neighbors.west) {
    const xStart = sidewalkW + 2;
    const yStartC = neighbors.north ? 0 : sidewalkW;
    const yEnd = neighbors.south ? s : s - sidewalkW;
    for (let y = yStartC + stripeGap; y < yEnd - stripeGap; y += stripeW + stripeGap) {
      ctx.fillRect(xStart, y, stripeLen, stripeW);
    }
  }
  // East crosswalk
  if (neighbors.east) {
    const xStart = s - sidewalkW - stripeLen - 2;
    const yStartC = neighbors.north ? 0 : sidewalkW;
    const yEnd = neighbors.south ? s : s - sidewalkW;
    for (let y = yStartC + stripeGap; y < yEnd - stripeGap; y += stripeW + stripeGap) {
      ctx.fillRect(xStart, y, stripeLen, stripeW);
    }
  }
}

export function createWallTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas();
  const s = TEX_SIZE;

  ctx.fillStyle = '#c9b88c';
  ctx.fillRect(0, 0, s, s);

  const brickH = 16;
  const brickW = 32;
  ctx.strokeStyle = '#a89870';
  ctx.lineWidth = 1;

  for (let row = 0; row < s / brickH; row++) {
    const y = row * brickH;
    const offset = row % 2 === 0 ? 0 : brickW / 2;
    for (let col = -1; col < s / brickW + 1; col++) {
      const x = col * brickW + offset;

      const shade = Math.random() * 20 - 10;
      const r = Math.min(255, Math.max(0, 201 + shade));
      const g = Math.min(255, Math.max(0, 184 + shade));
      const b = Math.min(255, Math.max(0, 140 + shade));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + 1, y + 1, brickW - 2, brickH - 2);

      ctx.strokeRect(x, y, brickW, brickH);
    }
  }

  noise(ctx, s, s, 0.04, '#8a7a5a');

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createRoofTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const s = 128;

  ctx.fillStyle = '#8b4513';
  ctx.fillRect(0, 0, s, s);

  const tileH = 10;
  for (let row = 0; row < s / tileH; row++) {
    const y = row * tileH;
    const offset = row % 2 === 0 ? 0 : 12;
    for (let x = -12 + offset; x < s + 12; x += 24) {
      const shade = Math.random() * 30 - 15;
      const r = Math.min(255, Math.max(0, 139 + shade));
      const g = Math.min(255, Math.max(0, 69 + shade * 0.5));
      const b = Math.min(255, Math.max(0, 19 + shade * 0.3));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 23, tileH - 1);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fillRect(0, y + tileH - 2, s, 2);
  }

  noise(ctx, s, s, 0.05, '#5a2a0a');

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createWindowTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const s = 128;

  ctx.fillStyle = '#b8a878';
  ctx.fillRect(0, 0, s, s);

  const winW = 20;
  const winH = 28;
  const padX = 14;
  const padY = 10;

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = padX + col * (winW + padX);
      const y = padY + row * (winH + padY);

      ctx.fillStyle = '#3a5a8a';
      ctx.fillRect(x, y, winW, winH);

      ctx.fillStyle = 'rgba(135,206,235,0.3)';
      ctx.fillRect(x + 1, y + 1, winW / 2 - 1, winH - 2);

      ctx.strokeStyle = '#6a5a3a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, winW, winH);

      ctx.strokeStyle = '#5a4a2a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + winW / 2, y);
      ctx.lineTo(x + winW / 2, y + winH);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y + winH / 2);
      ctx.lineTo(x + winW, y + winH / 2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createCommercialTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const s = 128;

  ctx.fillStyle = '#d4e6f1';
  ctx.fillRect(0, 0, s, s);

  // Glass panels
  const panelW = 56;
  const panelH = 70;
  const padX = 12;
  const padY = 16;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = padX + col * (panelW + padX);
      const y = padY + row * (panelH + padY);

      // Glass
      ctx.fillStyle = '#5b9bd5';
      ctx.fillRect(x, y, panelW, panelH);

      // Reflection
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(x + 2, y + 2, panelW * 0.4, panelH - 4);

      // Frame
      ctx.strokeStyle = '#8ab4d6';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, panelW, panelH);

      // Horizontal divider
      ctx.beginPath();
      ctx.moveTo(x, y + panelH * 0.6);
      ctx.lineTo(x + panelW, y + panelH * 0.6);
      ctx.stroke();
    }
  }

  // Awning at bottom
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(0, s - 30, s, 30);
  ctx.fillStyle = '#a93226';
  for (let x = 0; x < s; x += 20) {
    ctx.fillRect(x, s - 30, 10, 30);
  }

  noise(ctx, s, s, 0.03, '#7fb3d8');

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createFlatRoofTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const s = 128;

  ctx.fillStyle = '#7a7a7a';
  ctx.fillRect(0, 0, s, s);

  noise(ctx, s, s, 0.08, '#666');
  noise(ctx, s, s, 0.04, '#888');

  // AC unit
  ctx.fillStyle = '#5a5a5a';
  ctx.fillRect(s * 0.6, s * 0.3, s * 0.25, s * 0.2);
  ctx.strokeStyle = '#4a4a4a';
  ctx.lineWidth = 1;
  ctx.strokeRect(s * 0.6, s * 0.3, s * 0.25, s * 0.2);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createIndustrialTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const s = 128;

  // Corrugated metal base
  ctx.fillStyle = '#8a9bae';
  ctx.fillRect(0, 0, s, s);

  // Vertical corrugation
  for (let x = 0; x < s; x += 12) {
    ctx.fillStyle = x % 24 < 12 ? '#7d8fa2' : '#96a8bb';
    ctx.fillRect(x, 0, 12, s);
  }

  // Horizontal rivets
  ctx.fillStyle = '#6a7a8d';
  for (let y = 0; y < s; y += 64) {
    ctx.fillRect(0, y, s, 3);
    for (let x = 8; x < s; x += 24) {
      ctx.beginPath();
      ctx.arc(x, y + 1.5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Large door
  ctx.fillStyle = '#5a6a7d';
  ctx.fillRect(s * 0.15, s * 0.5, s * 0.35, s * 0.5);
  ctx.strokeStyle = '#4a5a6d';
  ctx.lineWidth = 2;
  ctx.strokeRect(s * 0.15, s * 0.5, s * 0.35, s * 0.5);
  // Door horizontal lines
  for (let y = s * 0.55; y < s; y += 15) {
    ctx.beginPath();
    ctx.moveTo(s * 0.15, y);
    ctx.lineTo(s * 0.5, y);
    ctx.stroke();
  }

  // Warning stripes
  ctx.fillStyle = '#e8c84d';
  ctx.fillRect(s * 0.15, s * 0.48, s * 0.35, 6);

  noise(ctx, s, s, 0.05, '#5a6a7d');

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createIndustrialRoofTexture(): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const s = 128;

  ctx.fillStyle = '#6a7a6a';
  ctx.fillRect(0, 0, s, s);

  // Corrugated pattern
  for (let x = 0; x < s; x += 10) {
    ctx.fillStyle = x % 20 < 10 ? '#5f6f5f' : '#758575';
    ctx.fillRect(x, 0, 10, s);
  }

  noise(ctx, s, s, 0.06, '#4a5a4a');

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// --- Parameterized residential textures ---

interface ResWallPalette {
  base: string;
  brickShade: string;
  mortar: string;
  windowGlass: string;
  windowFrame: string;
  windowReflect: string;
  noiseColor: string;
}

function createResWallTexture(p: ResWallPalette): THREE.CanvasTexture {
  const [c, ctx] = createCanvas();
  const s = TEX_SIZE;

  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, s, s);

  const brickH = 16;
  const brickW = 32;
  ctx.strokeStyle = p.mortar;
  ctx.lineWidth = 1;

  for (let row = 0; row < s / brickH; row++) {
    const y = row * brickH;
    const offset = row % 2 === 0 ? 0 : brickW / 2;
    for (let col = -1; col < s / brickW + 1; col++) {
      const x = col * brickW + offset;
      const shade = Math.random() * 20 - 10;
      const baseR = parseInt(p.brickShade.slice(1, 3), 16);
      const baseG = parseInt(p.brickShade.slice(3, 5), 16);
      const baseB = parseInt(p.brickShade.slice(5, 7), 16);
      const r = Math.min(255, Math.max(0, baseR + shade));
      const g = Math.min(255, Math.max(0, baseG + shade));
      const b = Math.min(255, Math.max(0, baseB + shade));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + 1, y + 1, brickW - 2, brickH - 2);
      ctx.strokeRect(x, y, brickW, brickH);
    }
  }

  noise(ctx, s, s, 0.04, p.noiseColor);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createResWindowTexture(p: ResWallPalette): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const s = 128;

  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, s, s);

  const winW = 20;
  const winH = 28;
  const padX = 14;
  const padY = 10;

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = padX + col * (winW + padX);
      const y = padY + row * (winH + padY);

      ctx.fillStyle = p.windowGlass;
      ctx.fillRect(x, y, winW, winH);

      ctx.fillStyle = p.windowReflect;
      ctx.fillRect(x + 1, y + 1, winW / 2 - 1, winH - 2);

      ctx.strokeStyle = p.windowFrame;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, winW, winH);

      ctx.strokeStyle = p.windowFrame;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + winW / 2, y);
      ctx.lineTo(x + winW / 2, y + winH);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y + winH / 2);
      ctx.lineTo(x + winW, y + winH / 2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

interface ResRoofPalette {
  base: string;
  shingle: [number, number, number];
  shadow: string;
  noiseColor: string;
}

function createResRoofVariant(p: ResRoofPalette): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const s = 128;

  ctx.fillStyle = p.base;
  ctx.fillRect(0, 0, s, s);

  const tileH = 10;
  for (let row = 0; row < s / tileH; row++) {
    const y = row * tileH;
    const offset = row % 2 === 0 ? 0 : 12;
    for (let x = -12 + offset; x < s + 12; x += 24) {
      const shade = Math.random() * 30 - 15;
      const r = Math.min(255, Math.max(0, p.shingle[0] + shade));
      const g = Math.min(255, Math.max(0, p.shingle[1] + shade * 0.5));
      const b = Math.min(255, Math.max(0, p.shingle[2] + shade * 0.3));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 23, tileH - 1);
    }
    ctx.fillStyle = p.shadow;
    ctx.fillRect(0, y + tileH - 2, s, 2);
  }

  noise(ctx, s, s, 0.05, p.noiseColor);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// --- Low density palettes (cottages) ---
const LOW_PALETTES: ResWallPalette[] = [
  { base: '#c9b88c', brickShade: '#c9b88c', mortar: '#a89870', windowGlass: '#3a5a8a', windowFrame: '#6a5a3a', windowReflect: 'rgba(135,206,235,0.3)', noiseColor: '#8a7a5a' },
  { base: '#d4c4a0', brickShade: '#c4b490', mortar: '#b0a080', windowGlass: '#4a6a5a', windowFrame: '#5a6a4a', windowReflect: 'rgba(144,238,144,0.25)', noiseColor: '#9a8a6a' },
  { base: '#e0cbb0', brickShade: '#d0bba0', mortar: '#baa888', windowGlass: '#5a4a6a', windowFrame: '#7a6a5a', windowReflect: 'rgba(200,180,220,0.25)', noiseColor: '#a0906a' },
];

const LOW_ROOFS: ResRoofPalette[] = [
  { base: '#8b4513', shingle: [139, 69, 19], shadow: 'rgba(0,0,0,0.15)', noiseColor: '#5a2a0a' },
  { base: '#6b5b3b', shingle: [107, 91, 59], shadow: 'rgba(0,0,0,0.15)', noiseColor: '#4a3a2a' },
  { base: '#7a3a3a', shingle: [122, 58, 58], shadow: 'rgba(0,0,0,0.15)', noiseColor: '#5a2a2a' },
];

// --- Medium density palettes (apartments) ---
const MED_PALETTES: ResWallPalette[] = [
  { base: '#b8a878', brickShade: '#b8a878', mortar: '#988860', windowGlass: '#3a5a8a', windowFrame: '#6a5a3a', windowReflect: 'rgba(135,206,235,0.3)', noiseColor: '#8a7a5a' },
  { base: '#a8b8c0', brickShade: '#98a8b0', mortar: '#8898a0', windowGlass: '#3a6a8a', windowFrame: '#5a7a8a', windowReflect: 'rgba(173,216,230,0.3)', noiseColor: '#7888a0' },
  { base: '#c8b8a8', brickShade: '#b8a898', mortar: '#a89888', windowGlass: '#4a5a4a', windowFrame: '#6a6a5a', windowReflect: 'rgba(180,220,180,0.25)', noiseColor: '#988878' },
];

const MED_ROOFS: ResRoofPalette[] = [
  { base: '#6a6a6a', shingle: [106, 106, 106], shadow: 'rgba(0,0,0,0.12)', noiseColor: '#4a4a4a' },
  { base: '#5a6a7a', shingle: [90, 106, 122], shadow: 'rgba(0,0,0,0.12)', noiseColor: '#3a4a5a' },
  { base: '#7a7a6a', shingle: [122, 122, 106], shadow: 'rgba(0,0,0,0.12)', noiseColor: '#5a5a4a' },
];

// --- High density palettes (towers) ---
const HIGH_PALETTES: ResWallPalette[] = [
  { base: '#c0c8d0', brickShade: '#b0b8c0', mortar: '#a0a8b0', windowGlass: '#2a4a7a', windowFrame: '#6080a0', windowReflect: 'rgba(100,160,220,0.3)', noiseColor: '#8090a0' },
  { base: '#d0d0c8', brickShade: '#c0c0b8', mortar: '#b0b0a8', windowGlass: '#3a5a5a', windowFrame: '#5a8080', windowReflect: 'rgba(120,200,200,0.25)', noiseColor: '#909088' },
  { base: '#c8c0c8', brickShade: '#b8b0b8', mortar: '#a8a0a8', windowGlass: '#4a3a6a', windowFrame: '#7060a0', windowReflect: 'rgba(160,140,220,0.25)', noiseColor: '#908098' },
];

const HIGH_ROOFS: ResRoofPalette[] = [
  { base: '#5a5a5a', shingle: [90, 90, 90], shadow: 'rgba(0,0,0,0.1)', noiseColor: '#3a3a3a' },
  { base: '#4a5a6a', shingle: [74, 90, 106], shadow: 'rgba(0,0,0,0.1)', noiseColor: '#2a3a4a' },
  { base: '#5a5a4a', shingle: [90, 90, 74], shadow: 'rgba(0,0,0,0.1)', noiseColor: '#3a3a2a' },
];

export interface VariantMaterials {
  wall: THREE.MeshStandardMaterial[];
  roof: THREE.MeshStandardMaterial;
  bottom: THREE.MeshStandardMaterial;
}

// --- Commercial palettes ---

interface CommPalette {
  wallBase: string;
  glass: string;
  glassReflect: string;
  frame: string;
  awning: string;
  awningStripe: string;
  noiseColor: string;
}

const COM_SMALL_PALETTES: CommPalette[] = [
  { wallBase: '#d4e6f1', glass: '#5b9bd5', glassReflect: 'rgba(255,255,255,0.2)', frame: '#8ab4d6', awning: '#c0392b', awningStripe: '#a93226', noiseColor: '#7fb3d8' },
  { wallBase: '#e8dcc8', glass: '#7a9a5a', glassReflect: 'rgba(255,255,255,0.18)', frame: '#9ab87a', awning: '#2e7d32', awningStripe: '#1b5e20', noiseColor: '#b8a888' },
  { wallBase: '#f0e0d0', glass: '#c07040', glassReflect: 'rgba(255,255,255,0.15)', frame: '#d09060', awning: '#e65100', awningStripe: '#bf360c', noiseColor: '#c8b098' },
];

const COM_LARGE_PALETTES: CommPalette[] = [
  { wallBase: '#c8d8e8', glass: '#3a7ac0', glassReflect: 'rgba(180,220,255,0.25)', frame: '#6090b0', awning: '#1a237e', awningStripe: '#0d1642', noiseColor: '#90a8c0' },
  { wallBase: '#d0d8d0', glass: '#2e7d5a', glassReflect: 'rgba(180,255,220,0.2)', frame: '#4a9a7a', awning: '#004d40', awningStripe: '#00332a', noiseColor: '#a0b0a0' },
  { wallBase: '#e0d0e0', glass: '#7a4a9a', glassReflect: 'rgba(220,180,255,0.2)', frame: '#9a6aba', awning: '#4a148c', awningStripe: '#2a0a5c', noiseColor: '#b0a0b0' },
];

function createCommVariantTexture(p: CommPalette): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const s = 128;

  ctx.fillStyle = p.wallBase;
  ctx.fillRect(0, 0, s, s);

  const panelW = 56;
  const panelH = 70;
  const padX = 12;
  const padY = 16;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = padX + col * (panelW + padX);
      const y = padY + row * (panelH + padY);
      ctx.fillStyle = p.glass;
      ctx.fillRect(x, y, panelW, panelH);
      ctx.fillStyle = p.glassReflect;
      ctx.fillRect(x + 2, y + 2, panelW * 0.4, panelH - 4);
      ctx.strokeStyle = p.frame;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, panelW, panelH);
      ctx.beginPath();
      ctx.moveTo(x, y + panelH * 0.6);
      ctx.lineTo(x + panelW, y + panelH * 0.6);
      ctx.stroke();
    }
  }

  ctx.fillStyle = p.awning;
  ctx.fillRect(0, s - 30, s, 30);
  ctx.fillStyle = p.awningStripe;
  for (let x = 0; x < s; x += 20) {
    ctx.fillRect(x, s - 30, 10, 30);
  }

  noise(ctx, s, s, 0.03, p.noiseColor);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildCommVariants(palettes: CommPalette[], bottomColor: number): VariantMaterials[] {
  return palettes.map((p) => {
    const wallTex = createCommVariantTexture(p);
    const roofTex = createFlatRoofTexture();
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.5 });
    const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.8 });
    const bottomMat = new THREE.MeshStandardMaterial({ color: bottomColor, roughness: 0.9 });
    return {
      wall: [wallMat, wallMat, roofMat, bottomMat, wallMat, wallMat],
      roof: roofMat,
      bottom: bottomMat,
    };
  });
}

// --- Industrial palettes ---

interface IndPalette {
  metalBase: string;
  corrLight: string;
  corrDark: string;
  rivet: string;
  door: string;
  doorStroke: string;
  warning: string;
  noiseColor: string;
}

const IND_SMALL_PALETTES: IndPalette[] = [
  { metalBase: '#8a9bae', corrLight: '#96a8bb', corrDark: '#7d8fa2', rivet: '#6a7a8d', door: '#5a6a7d', doorStroke: '#4a5a6d', warning: '#e8c84d', noiseColor: '#5a6a7d' },
  { metalBase: '#9a8a7a', corrLight: '#a89888', corrDark: '#8a7a6a', rivet: '#7a6a5a', door: '#6a5a4a', doorStroke: '#5a4a3a', warning: '#e8a84d', noiseColor: '#6a5a4a' },
  { metalBase: '#7a8a7a', corrLight: '#8a9a8a', corrDark: '#6a7a6a', rivet: '#5a6a5a', door: '#4a5a4a', doorStroke: '#3a4a3a', warning: '#a8e84d', noiseColor: '#4a5a4a' },
];

const IND_LARGE_PALETTES: IndPalette[] = [
  { metalBase: '#6a7a8a', corrLight: '#7a8a9a', corrDark: '#5a6a7a', rivet: '#4a5a6a', door: '#3a4a5a', doorStroke: '#2a3a4a', warning: '#e8c84d', noiseColor: '#3a4a5a' },
  { metalBase: '#7a6a6a', corrLight: '#8a7a7a', corrDark: '#6a5a5a', rivet: '#5a4a4a', door: '#4a3a3a', doorStroke: '#3a2a2a', warning: '#e86a4d', noiseColor: '#4a3a3a' },
  { metalBase: '#6a6a7a', corrLight: '#7a7a8a', corrDark: '#5a5a6a', rivet: '#4a4a5a', door: '#3a3a4a', doorStroke: '#2a2a3a', warning: '#c8c8e8', noiseColor: '#3a3a4a' },
];

function createIndVariantTexture(p: IndPalette): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const s = 128;

  ctx.fillStyle = p.metalBase;
  ctx.fillRect(0, 0, s, s);

  for (let x = 0; x < s; x += 12) {
    ctx.fillStyle = x % 24 < 12 ? p.corrDark : p.corrLight;
    ctx.fillRect(x, 0, 12, s);
  }

  ctx.fillStyle = p.rivet;
  for (let y = 0; y < s; y += 64) {
    ctx.fillRect(0, y, s, 3);
    for (let x = 8; x < s; x += 24) {
      ctx.beginPath();
      ctx.arc(x, y + 1.5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = p.door;
  ctx.fillRect(s * 0.15, s * 0.5, s * 0.35, s * 0.5);
  ctx.strokeStyle = p.doorStroke;
  ctx.lineWidth = 2;
  ctx.strokeRect(s * 0.15, s * 0.5, s * 0.35, s * 0.5);
  for (let y = s * 0.55; y < s; y += 15) {
    ctx.beginPath();
    ctx.moveTo(s * 0.15, y);
    ctx.lineTo(s * 0.5, y);
    ctx.stroke();
  }

  ctx.fillStyle = p.warning;
  ctx.fillRect(s * 0.15, s * 0.48, s * 0.35, 6);

  noise(ctx, s, s, 0.05, p.noiseColor);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createIndRoofVariant(baseColor: string, corrA: string, corrB: string, noiseColor: string): THREE.CanvasTexture {
  const [c, ctx] = createCanvas(128);
  const s = 128;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x += 10) {
    ctx.fillStyle = x % 20 < 10 ? corrA : corrB;
    ctx.fillRect(x, 0, 10, s);
  }
  noise(ctx, s, s, 0.06, noiseColor);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const IND_ROOF_COLORS: [string, string, string, string][] = [
  ['#6a7a6a', '#5f6f5f', '#758575', '#4a5a4a'],
  ['#7a6a5a', '#6f5f4f', '#857565', '#5a4a3a'],
  ['#5a6a7a', '#4f5f6f', '#657585', '#3a4a5a'],
];

function buildIndVariants(palettes: IndPalette[], roofIdx: number[], bottomColor: number): VariantMaterials[] {
  return palettes.map((p, i) => {
    const wallTex = createIndVariantTexture(p);
    const ri = roofIdx[i % roofIdx.length];
    const rc = IND_ROOF_COLORS[ri];
    const roofTex = createIndRoofVariant(rc[0], rc[1], rc[2], rc[3]);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.7 });
    const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.8 });
    const bottomMat = new THREE.MeshStandardMaterial({ color: bottomColor, roughness: 0.9 });
    return {
      wall: [wallMat, wallMat, roofMat, bottomMat, wallMat, wallMat],
      roof: roofMat,
      bottom: bottomMat,
    };
  });
}

export interface TileMaterials {
  ground: THREE.MeshStandardMaterial;
  resLow: VariantMaterials[];
  resMed: VariantMaterials[];
  resHigh: VariantMaterials[];
  comSmall: VariantMaterials[];
  comLarge: VariantMaterials[];
  indSmall: VariantMaterials[];
  indLarge: VariantMaterials[];
}

export function createRoadMaterial(neighbors: RoadNeighbors): THREE.MeshStandardMaterial {
  const tex = createContextRoadTexture(neighbors);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
}

function buildResVariants(
  wallPalettes: ResWallPalette[],
  roofPalettes: ResRoofPalette[],
  bottomColor: number,
  useWindowTex: boolean,
): VariantMaterials[] {
  return wallPalettes.map((wp, i) => {
    const rp = roofPalettes[i % roofPalettes.length];
    const wallTex = useWindowTex ? createResWindowTexture(wp) : createResWallTexture(wp);
    const roofTex = createResRoofVariant(rp);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.75 });
    const bottomMat = new THREE.MeshStandardMaterial({ color: bottomColor, roughness: 0.9 });
    return {
      wall: [wallMat, wallMat, roofMat, bottomMat, wallMat, wallMat],
      roof: roofMat,
      bottom: bottomMat,
    };
  });
}

export function createTileMaterials(): TileMaterials {
  const grassTex = createGrassTexture();
  const ground = new THREE.MeshStandardMaterial({
    map: grassTex,
    roughness: 0.9,
  });

  // Residential variants
  const resLow = buildResVariants(LOW_PALETTES, LOW_ROOFS, 0x8a7a5a, false);
  const resMed = buildResVariants(MED_PALETTES, MED_ROOFS, 0x7a7a7a, true);
  const resHigh = buildResVariants(HIGH_PALETTES, HIGH_ROOFS, 0x6a6a6a, true);

  // Commercial variants
  const comSmall = buildCommVariants(COM_SMALL_PALETTES, 0x7a8a9a);
  const comLarge = buildCommVariants(COM_LARGE_PALETTES, 0x6a7a8a);

  // Industrial variants
  const indSmall = buildIndVariants(IND_SMALL_PALETTES, [0, 1, 2], 0x5a6a5a);
  const indLarge = buildIndVariants(IND_LARGE_PALETTES, [2, 0, 1], 0x4a5a4a);

  return {
    ground,
    resLow,
    resMed,
    resHigh,
    comSmall,
    comLarge,
    indSmall,
    indLarge,
  };
}
