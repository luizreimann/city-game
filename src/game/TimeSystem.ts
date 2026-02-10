export interface GameTime {
  hour: number;       // 0-23
  minute: number;     // 0-59
  day: number;        // 1-30
  month: number;      // 1-12
  year: number;       // starting year
}

const MONTH_NAMES = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

// Each sim tick = 10 minutes of game time
const MINUTES_PER_TICK = 10;
const HOURS_PER_DAY = 24;
const DAYS_PER_MONTH = 30;
const MONTHS_PER_YEAR = 12;

export class TimeSystem {
  private time: GameTime;

  constructor(startYear: number = 2024) {
    this.time = {
      hour: 8,
      minute: 0,
      day: 1,
      month: 1,
      year: startYear,
    };
  }

  getTime(): Readonly<GameTime> {
    return this.time;
  }

  setTime(t: GameTime): void {
    this.time = { ...t };
  }

  advanceTick(): void {
    this.time.minute += MINUTES_PER_TICK;

    if (this.time.minute >= 60) {
      this.time.hour += Math.floor(this.time.minute / 60);
      this.time.minute %= 60;
    }

    if (this.time.hour >= HOURS_PER_DAY) {
      this.time.day += Math.floor(this.time.hour / HOURS_PER_DAY);
      this.time.hour %= HOURS_PER_DAY;
    }

    if (this.time.day > DAYS_PER_MONTH) {
      this.time.month += Math.floor((this.time.day - 1) / DAYS_PER_MONTH);
      this.time.day = ((this.time.day - 1) % DAYS_PER_MONTH) + 1;
    }

    if (this.time.month > MONTHS_PER_YEAR) {
      this.time.year += Math.floor((this.time.month - 1) / MONTHS_PER_YEAR);
      this.time.month = ((this.time.month - 1) % MONTHS_PER_YEAR) + 1;
    }
  }

  /** Returns normalized time of day 0.0 (midnight) to 1.0 (next midnight) */
  getNormalizedTime(): number {
    return (this.time.hour + this.time.minute / 60) / 24;
  }

  formatTime(): string {
    const h = this.time.hour.toString().padStart(2, '0');
    const m = this.time.minute.toString().padStart(2, '0');
    return `${h}:${m}`;
  }

  formatDate(): string {
    const d = this.time.day.toString().padStart(2, '0');
    const mon = MONTH_NAMES[this.time.month - 1] ?? 'Jan';
    return `${d} ${mon} ${this.time.year}`;
  }

  /** Serialize for save */
  toJSON(): GameTime {
    return { ...this.time };
  }
}
