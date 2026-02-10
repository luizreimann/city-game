import { GameState, TileType, ResidentialDensity, CommercialDensity, IndustrialDensity } from './GameState.ts';

export type BuildTool =
  | 'select' | 'road'
  | 'res_low' | 'res_medium' | 'res_high'
  | 'com_small' | 'com_large'
  | 'ind_small' | 'ind_large'
  | 'bulldoze';

export const BUILDING_VARIANTS = 3;

export interface BuildResult {
  success: boolean;
  message: string;
}

interface ToolDef {
  tileType: TileType;
  costKey: keyof GameState['config'];
  label: string;
  density?: number;
}

const TOOL_CONFIG: Record<string, ToolDef> = {
  road:       { tileType: TileType.Road,        costKey: 'roadCost',        label: 'Estrada' },
  res_low:    { tileType: TileType.Residential,  costKey: 'residentialCost', label: 'Residencial (baixa)', density: ResidentialDensity.Low },
  res_medium: { tileType: TileType.Residential,  costKey: 'residentialCost', label: 'Residencial (média)', density: ResidentialDensity.Medium },
  res_high:   { tileType: TileType.Residential,  costKey: 'residentialCost', label: 'Residencial (alta)',  density: ResidentialDensity.High },
  com_small:  { tileType: TileType.Commercial,   costKey: 'commercialCost',  label: 'Comercial (pequeno)', density: CommercialDensity.Small },
  com_large:  { tileType: TileType.Commercial,   costKey: 'commercialCost',  label: 'Comercial (grande)',  density: CommercialDensity.Large },
  ind_small:  { tileType: TileType.Industrial,    costKey: 'industrialCost',  label: 'Industrial (pequeno)', density: IndustrialDensity.Small },
  ind_large:  { tileType: TileType.Industrial,    costKey: 'industrialCost',  label: 'Industrial (grande)',  density: IndustrialDensity.Large },
};

const TILE_COST_KEY: Record<number, keyof GameState['config']> = {
  [TileType.Road]: 'roadCost',
  [TileType.Residential]: 'residentialCost',
  [TileType.Commercial]: 'commercialCost',
  [TileType.Industrial]: 'industrialCost',
};

export class BuildSystem {
  canBuild(state: GameState, x: number, y: number, tool: BuildTool): BuildResult {
    if (tool === 'select') return { success: false, message: '' };

    if (!state.inBounds(x, y)) {
      return { success: false, message: 'Fora do mapa' };
    }

    const current = state.getTile(x, y);

    if (tool === 'bulldoze') {
      if (current === TileType.Empty) {
        return { success: false, message: 'Célula já vazia' };
      }
      return { success: true, message: '' };
    }

    if (current !== TileType.Empty) {
      return { success: false, message: 'Célula ocupada' };
    }

    const cfg = TOOL_CONFIG[tool];
    if (!cfg) return { success: false, message: 'Ferramenta inválida' };

    const cost = state.config[cfg.costKey] as number;
    if (state.money < cost) {
      return { success: false, message: `Sem dinheiro (precisa $${cost})` };
    }

    return { success: true, message: '' };
  }

  build(state: GameState, x: number, y: number, tool: BuildTool): BuildResult {
    const check = this.canBuild(state, x, y, tool);
    if (!check.success) return check;

    if (tool === 'bulldoze') {
      const oldTile = state.getTile(x, y);
      state.setTile(x, y, TileType.Empty);
      const costKey = TILE_COST_KEY[oldTile];
      const originalCost = costKey ? (state.config[costKey] as number) : 0;
      const refund = Math.floor(originalCost * 0.5);
      state.money += refund;
      return { success: true, message: `Removido (+$${refund})` };
    }

    const cfg = TOOL_CONFIG[tool];
    if (!cfg) return { success: false, message: 'Ferramenta inválida' };

    const cost = state.config[cfg.costKey] as number;
    state.money -= cost;
    state.setTile(x, y, cfg.tileType);

    const idx = state.index(x, y);
    if (cfg.density !== undefined) {
      state.densities[idx] = cfg.density;
    }
    state.variants[idx] = Math.floor(Math.random() * BUILDING_VARIANTS);

    return { success: true, message: `${cfg.label} construído (-$${cost})` };
  }
}
