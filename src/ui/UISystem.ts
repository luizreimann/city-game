import type { BuildTool } from '../game/BuildSystem.ts';

interface SubmenuConfig {
  parentBtn: HTMLElement;
  panel: HTMLElement;
  toolPrefixes: string[];
}

export class UISystem {
  private moneyEl: HTMLElement;
  private popEl: HTMLElement;
  private jobsEl: HTMLElement;
  private timeEl: HTMLElement;
  private dateEl: HTMLElement;
  private statusEl: HTMLElement;
  private toolButtons: NodeListOf<HTMLElement>;
  private densityButtons: NodeListOf<HTMLElement>;

  private submenus: SubmenuConfig[];

  currentTool: BuildTool = 'select';
  simSpeed: number = 1;
  onToolChange: ((tool: BuildTool) => void) | null = null;
  onSpeedChange: ((speed: number) => void) | null = null;
  onSave: (() => void) | null = null;
  onLoad: (() => void) | null = null;

  private statusTimeout: number | null = null;
  private speedButtons: NodeListOf<HTMLElement>;
  private lastSpeedBeforePause: number = 1;

  constructor() {
    this.moneyEl = document.getElementById('money-value')!;
    this.popEl = document.getElementById('pop-value')!;
    this.jobsEl = document.getElementById('jobs-value')!;
    this.timeEl = document.getElementById('time-value')!;
    this.dateEl = document.getElementById('date-value')!;
    this.statusEl = document.getElementById('status-msg')!;
    this.toolButtons = document.querySelectorAll('.tool-btn[data-tool]');
    this.speedButtons = document.querySelectorAll('.speed-btn[data-speed]');
    this.densityButtons = document.querySelectorAll('.density-btn[data-tool]');

    this.submenus = [
      {
        parentBtn: document.getElementById('btn-residential')!,
        panel: document.getElementById('density-submenu')!,
        toolPrefixes: ['res_'],
      },
      {
        parentBtn: document.getElementById('btn-commercial')!,
        panel: document.getElementById('commercial-submenu')!,
        toolPrefixes: ['com_'],
      },
      {
        parentBtn: document.getElementById('btn-industrial')!,
        panel: document.getElementById('industrial-submenu')!,
        toolPrefixes: ['ind_'],
      },
    ];

    this.toolButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tool = btn.dataset.tool as BuildTool;
        this.selectTool(tool);
      });
    });

    for (const sm of this.submenus) {
      sm.parentBtn.addEventListener('click', () => {
        this.toggleSubmenu(sm);
      });
    }

    this.densityButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tool = btn.dataset.tool as BuildTool;
        this.selectTool(tool);
      });
    });

    this.speedButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const speed = parseInt(btn.dataset.speed!, 10);
        this.setSpeed(speed);
      });
    });

    document.getElementById('btn-save')?.addEventListener('click', () => {
      this.onSave?.();
    });

    document.getElementById('btn-load')?.addEventListener('click', () => {
      this.onLoad?.();
    });

    window.addEventListener('keydown', (e) => this.handleKeyboardShortcut(e));
  }

  private toggleSubmenu(sm: SubmenuConfig): void {
    const isOpen = !sm.panel.classList.contains('hidden');
    this.closeAllSubmenus();
    if (!isOpen) {
      sm.panel.classList.remove('hidden');
      sm.parentBtn.classList.add('submenu-open');
    }
  }

  private closeAllSubmenus(): void {
    for (const sm of this.submenus) {
      sm.panel.classList.add('hidden');
      sm.parentBtn.classList.remove('submenu-open');
    }
  }

  private findOwningSubmenu(tool: string): SubmenuConfig | undefined {
    return this.submenus.find((sm) => sm.toolPrefixes.some((p) => tool.startsWith(p)));
  }

  private handleKeyboardShortcut(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      this.selectTool('select');
    } else if (e.key.toLowerCase() === 'b') {
      this.selectTool('bulldoze');
    } else if (e.key === ' ') {
      e.preventDefault();
      if (this.simSpeed > 0) {
        this.lastSpeedBeforePause = this.simSpeed;
        this.setSpeed(0);
      } else {
        this.setSpeed(this.lastSpeedBeforePause || 1);
      }
    } else if (e.key === '1') {
      this.setSpeed(1);
    } else if (e.key === '2') {
      this.setSpeed(2);
    } else if (e.key === '3') {
      this.setSpeed(3);
    }
  }

  setSpeed(speed: number): void {
    this.simSpeed = speed;
    this.speedButtons.forEach((btn) => {
      btn.classList.toggle('active', parseInt(btn.dataset.speed!, 10) === speed);
    });
    const labels = ['⏸ Pausado', '▶ 1x', '⏩ 2x', '⏩ 3x'];
    this.showStatus(labels[speed] ?? `Velocidade ${speed}x`, false);
    this.onSpeedChange?.(speed);
  }

  selectTool(tool: BuildTool): void {
    this.currentTool = tool;

    // Update main toolbar active states
    this.toolButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });

    // Update density sub-buttons active states
    this.densityButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });

    // Handle submenus
    const owning = this.findOwningSubmenu(tool);
    this.closeAllSubmenus();
    if (owning) {
      owning.panel.classList.remove('hidden');
      owning.parentBtn.classList.add('submenu-open');
    }

    this.onToolChange?.(tool);
  }

  updateHUD(money: number, population: number, jobs: number, time: string, date: string): void {
    this.moneyEl.textContent = money.toString();
    this.popEl.textContent = population.toString();
    this.jobsEl.textContent = jobs.toString();
    this.timeEl.textContent = time;
    this.dateEl.textContent = date;
  }

  showStatus(message: string, isError: boolean = false): void {
    this.statusEl.textContent = message;
    this.statusEl.className = isError ? 'error' : 'success';
    this.statusEl.style.display = 'block';

    if (this.statusTimeout !== null) {
      clearTimeout(this.statusTimeout);
    }
    this.statusTimeout = window.setTimeout(() => {
      this.statusEl.style.display = 'none';
      this.statusTimeout = null;
    }, 2000);
  }
}
