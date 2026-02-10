import './style.css';
import { GameState, DEFAULT_CONFIG, TileType } from './game/GameState.ts';
import { BuildSystem } from './game/BuildSystem.ts';
import { SimSystem } from './game/SimSystem.ts';
import { TimeSystem } from './game/TimeSystem.ts';
import { SaveSystem } from './persistence/SaveSystem.ts';
import { createScene } from './renderer/SceneSetup.ts';
import { GridRenderer } from './renderer/GridRenderer.ts';
import { DayNightSystem } from './renderer/DayNightSystem.ts';
import { InputSystem } from './input/InputSystem.ts';
import { UISystem } from './ui/UISystem.ts';

function main() {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  if (!canvas) {
    console.error('Canvas not found');
    return;
  }

  const saveSystem = new SaveSystem();
  const timeSystem = new TimeSystem();

  const loaded = saveSystem.load();
  let state: GameState;
  if (loaded) {
    state = loaded.state;
    if (loaded.gameTime) timeSystem.setTime(loaded.gameTime);
  } else {
    state = new GameState(DEFAULT_CONFIG);
  }

  const ctx = createScene(canvas, state.width);
  const gridRenderer = new GridRenderer(ctx, state);
  const dayNight = new DayNightSystem(ctx);
  const inputSystem = new InputSystem(ctx, gridRenderer.getGroundPlane(), canvas);
  const buildSystem = new BuildSystem();
  const simSystem = new SimSystem();
  const ui = new UISystem();

  const refreshHUD = () => {
    ui.updateHUD(state.money, state.population, state.jobs, timeSystem.formatTime(), timeSystem.formatDate());
  };
  refreshHUD();

  inputSystem.onCellClick = (cell) => {
    const tool = ui.currentTool;
    if (tool === 'select') return;

    if (tool === 'bulldoze') {
      const oldTile = state.getTile(cell.x, cell.y);
      if (oldTile === TileType.Residential) {
        simSystem.clearPopulationCache(state.index(cell.x, cell.y));
      }
    }

    const result = buildSystem.build(state, cell.x, cell.y, tool);
    if (result.success) {
      gridRenderer.updateTile(state, cell.x, cell.y);
      refreshHUD();
      ui.showStatus(result.message, false);
    } else {
      ui.showStatus(result.message, true);
    }
  };

  ui.onSave = () => {
    saveSystem.save(state, timeSystem.toJSON());
    ui.showStatus('Jogo salvo!', false);
  };

  ui.onLoad = () => {
    const result = saveSystem.load();
    if (result) {
      state = result.state;
      if (result.gameTime) timeSystem.setTime(result.gameTime);
      gridRenderer.rebuildAll(state);
      refreshHUD();
      ui.showStatus('Jogo carregado!', false);
    } else {
      ui.showStatus('Nenhum save encontrado', true);
    }
  };

  let simAccumulator = 0;
  let lastTime = performance.now();

  setInterval(() => {
    saveSystem.save(state, timeSystem.toJSON());
  }, 30000);

  function animate() {
    requestAnimationFrame(animate);

    const now = performance.now();
    const dt = now - lastTime;
    lastTime = now;

    inputSystem.update();

    if (ui.simSpeed > 0) {
      simAccumulator += dt * ui.simSpeed;
      const tickMs = state.config.tickInterval;
      while (simAccumulator >= tickMs) {
        simAccumulator -= tickMs;
        simSystem.runTick(state);
        timeSystem.advanceTick();
      }
      refreshHUD();
    }

    // Update day/night lighting every frame
    dayNight.update(timeSystem.getNormalizedTime());

    const cell = inputSystem.hoveredCell;
    if (cell) {
      gridRenderer.showHighlight(cell.x, cell.y);
      const check = buildSystem.canBuild(state, cell.x, cell.y, ui.currentTool);
      gridRenderer.showPreview(cell.x, cell.y, check.success, ui.currentTool);
    } else {
      gridRenderer.hideHighlight();
      gridRenderer.hidePreview();
    }

    ctx.renderer.render(ctx.scene, ctx.camera);
  }

  animate();
}

main();
