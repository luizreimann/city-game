export enum TileType {
  Empty = 0,
  Road = 1,
  Residential = 2,
  Commercial = 3,
  Industrial = 4,
}

export enum ResidentialDensity {
  Low = 0,
  Medium = 1,
  High = 2,
}

export const DENSITY_POPULATION: Record<ResidentialDensity, [number, number]> = {
  [ResidentialDensity.Low]: [1, 4],
  [ResidentialDensity.Medium]: [6, 20],
  [ResidentialDensity.High]: [30, 75],
};

export enum CommercialDensity {
  Small = 0,
  Large = 1,
}

export const COMMERCIAL_JOBS: Record<CommercialDensity, number> = {
  [CommercialDensity.Small]: 2,
  [CommercialDensity.Large]: 8,
};

export enum IndustrialDensity {
  Small = 0,
  Large = 1,
}

export const INDUSTRIAL_JOBS: Record<IndustrialDensity, number> = {
  [IndustrialDensity.Small]: 4,
  [IndustrialDensity.Large]: 15,
};

export interface GameConfig {
  width: number;
  height: number;
  roadCost: number;
  residentialCost: number;
  commercialCost: number;
  industrialCost: number;
  taxPerPop: number;
  commercialRevenue: number;
  industrialRevenue: number;
  startMoney: number;
  tickInterval: number;
}

export const DEFAULT_CONFIG: GameConfig = {
  width: 32,
  height: 32,
  roadCost: 10,
  residentialCost: 50,
  commercialCost: 80,
  industrialCost: 100,
  taxPerPop: 2,
  commercialRevenue: 5,
  industrialRevenue: 8,
  startMoney: 1000,
  tickInterval: 1000,
};

export class GameState {
  width: number;
  height: number;
  tiles: Uint8Array;
  densities: Uint8Array;
  variants: Uint8Array;
  money: number;
  population: number;
  jobs: number;
  tick: number;
  config: GameConfig;

  constructor(config: GameConfig = DEFAULT_CONFIG) {
    this.config = config;
    this.width = config.width;
    this.height = config.height;
    this.tiles = new Uint8Array(config.width * config.height);
    this.densities = new Uint8Array(config.width * config.height);
    this.variants = new Uint8Array(config.width * config.height);
    this.money = config.startMoney;
    this.population = 0;
    this.jobs = 0;
    this.tick = 0;
  }

  index(x: number, y: number): number {
    return y * this.width + x;
  }

  getTile(x: number, y: number): TileType {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return TileType.Empty;
    return this.tiles[this.index(x, y)] as TileType;
  }

  setTile(x: number, y: number, type: TileType): void {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    this.tiles[this.index(x, y)] = type;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && x < this.width && y >= 0 && y < this.height;
  }

  getNeighbors4(x: number, y: number): Array<{ x: number; y: number }> {
    const dirs = [
      { x: 0, y: -1 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: 1, y: 0 },
    ];
    return dirs
      .map((d) => ({ x: x + d.x, y: y + d.y }))
      .filter((p) => this.inBounds(p.x, p.y));
  }
}
