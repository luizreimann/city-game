import { GameState, TileType, ResidentialDensity, DENSITY_POPULATION, CommercialDensity, COMMERCIAL_JOBS, IndustrialDensity, INDUSTRIAL_JOBS } from './GameState.ts';

export class SimSystem {
  private populationCache = new Map<number, number>();

  computePopulation(state: GameState): number {
    let pop = 0;
    for (let y = 0; y < state.height; y++) {
      for (let x = 0; x < state.width; x++) {
        if (state.getTile(x, y) === TileType.Residential) {
          if (this.isConnectedToRoad(state, x, y)) {
            const idx = state.index(x, y);
            if (!this.populationCache.has(idx)) {
              const density = state.densities[idx] as ResidentialDensity;
              const [min, max] = DENSITY_POPULATION[density] ?? DENSITY_POPULATION[ResidentialDensity.Low];
              this.populationCache.set(idx, min + Math.floor(Math.random() * (max - min + 1)));
            }
            pop += this.populationCache.get(idx)!;
          }
        }
      }
    }
    return pop;
  }

  clearPopulationCache(idx: number): void {
    this.populationCache.delete(idx);
  }

  computeJobs(state: GameState): { jobs: number; commercialCount: number; industrialCount: number } {
    let jobs = 0;
    let commercialCount = 0;
    let industrialCount = 0;
    for (let y = 0; y < state.height; y++) {
      for (let x = 0; x < state.width; x++) {
        const tile = state.getTile(x, y);
        if (tile === TileType.Commercial && this.isConnectedToRoad(state, x, y)) {
          commercialCount++;
          const cd = state.densities[state.index(x, y)] as CommercialDensity;
          jobs += COMMERCIAL_JOBS[cd] ?? 2;
        } else if (tile === TileType.Industrial && this.isConnectedToRoad(state, x, y)) {
          industrialCount++;
          const id = state.densities[state.index(x, y)] as IndustrialDensity;
          jobs += INDUSTRIAL_JOBS[id] ?? 4;
        }
      }
    }
    return { jobs, commercialCount, industrialCount };
  }

  isConnectedToRoad(state: GameState, x: number, y: number): boolean {
    const neighbors = state.getNeighbors4(x, y);
    return neighbors.some((n) => state.getTile(n.x, n.y) === TileType.Road);
  }

  runTick(state: GameState): void {
    state.tick++;
    state.population = this.computePopulation(state);
    const { jobs, commercialCount, industrialCount } = this.computeJobs(state);
    state.jobs = jobs;

    const taxIncome = state.population * state.config.taxPerPop;
    const commercialIncome = commercialCount * state.config.commercialRevenue;
    const industrialIncome = industrialCount * state.config.industrialRevenue;

    state.money += taxIncome + commercialIncome + industrialIncome;
  }
}
