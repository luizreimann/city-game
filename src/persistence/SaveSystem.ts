import { GameState, DEFAULT_CONFIG } from '../game/GameState.ts';
import type { GameTime } from '../game/TimeSystem.ts';

const SAVE_KEY = 'city-game-save';
const SAVE_VERSION = 5;

interface SaveData {
  version: number;
  width: number;
  height: number;
  tiles: number[];
  densities?: number[];
  variants?: number[];
  money: number;
  population: number;
  jobs: number;
  tick: number;
  gameTime?: GameTime;
}

export class SaveSystem {
  save(state: GameState, gameTime?: GameTime): void {
    const data: SaveData = {
      version: SAVE_VERSION,
      width: state.width,
      height: state.height,
      tiles: Array.from(state.tiles),
      densities: Array.from(state.densities),
      variants: Array.from(state.variants),
      money: state.money,
      population: state.population,
      jobs: state.jobs,
      tick: state.tick,
      gameTime,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  }

  load(): { state: GameState; gameTime?: GameTime } | null {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;

    try {
      const data: SaveData = JSON.parse(raw);
      if (![SAVE_VERSION, 1, 2, 3, 4].includes(data.version)) return null;

      const state = new GameState({
        ...DEFAULT_CONFIG,
        width: data.width,
        height: data.height,
      });
      state.tiles = new Uint8Array(data.tiles);
      if (data.densities) state.densities = new Uint8Array(data.densities);
      if (data.variants) state.variants = new Uint8Array(data.variants);
      state.money = data.money;
      state.population = data.population;
      state.jobs = data.jobs ?? 0;
      state.tick = data.tick;
      return { state, gameTime: data.gameTime };
    } catch {
      return null;
    }
  }

  hasSave(): boolean {
    return localStorage.getItem(SAVE_KEY) !== null;
  }
}
