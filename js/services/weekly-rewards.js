import { WEEKLY_REWARDS_CONFIG } from '../config.js?v=20260724s';

const WEEK_MS = 7 * 24 * 60 * 60 * 1_000;

const getMoscowDateParts = (timestamp) => {
  const date = new Date(timestamp + WEEKLY_REWARDS_CONFIG.moscowUtcOffsetMs);
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth(),
    date: date.getUTCDate(),
    day: date.getUTCDay(),
  };
};

export const getNextWeeklyDrawAt = (timestamp = Date.now()) => {
  const now = Number.isFinite(Number(timestamp)) ? Number(timestamp) : Date.now();
  const parts = getMoscowDateParts(now);
  const daysUntilDraw = (WEEKLY_REWARDS_CONFIG.dayOfWeek - parts.day + 7) % 7;
  let drawAt =
    Date.UTC(
      parts.year,
      parts.month,
      parts.date + daysUntilDraw,
      WEEKLY_REWARDS_CONFIG.hour,
      WEEKLY_REWARDS_CONFIG.minute,
    ) - WEEKLY_REWARDS_CONFIG.moscowUtcOffsetMs;

  if (drawAt <= now) drawAt += WEEK_MS;
  return drawAt;
};

export const getPreviousWeeklyDrawAt = (timestamp = Date.now()) =>
  getNextWeeklyDrawAt(timestamp) - WEEK_MS;

export const getWeeklyDrawId = (drawAt) => {
  const date = new Date(Number(drawAt) + WEEKLY_REWARDS_CONFIG.moscowUtcOffsetMs);
  return date.toISOString().slice(0, 10);
};

export const isWeeklyLeaderboardFrozen = (timestamp = Date.now()) => {
  const now = Number(timestamp);
  if (!Number.isFinite(now)) return false;
  const previousDrawAt = getPreviousWeeklyDrawAt(now);
  return now - previousDrawAt < WEEKLY_REWARDS_CONFIG.claimWindowMs;
};

export class WeeklyRewardTimer {
  constructor({ getNow = () => Date.now(), onTick = () => {}, onDraw = () => {} } = {}) {
    this.getNow = getNow;
    this.onTick = onTick;
    this.onDraw = onDraw;
    this.intervalId = 0;
    this.lastNow = null;
    this.nextDrawAt = null;
  }

  readNow() {
    const value = Number(this.getNow());
    return Number.isFinite(value) ? value : Date.now();
  }

  start() {
    if (this.intervalId) return;
    const now = this.readNow();
    this.lastNow = now;
    this.nextDrawAt = getNextWeeklyDrawAt(now);
    this.onTick({ now, nextDrawAt: this.nextDrawAt });
    this.intervalId = setInterval(() => this.tick(), 1_000);
    this.intervalId?.unref?.();
  }

  tick() {
    const now = this.readNow();
    if (this.lastNow === null || this.nextDrawAt === null) {
      this.lastNow = now;
      this.nextDrawAt = getNextWeeklyDrawAt(now);
    }

    const crossedDraw = this.lastNow < this.nextDrawAt && now >= this.nextDrawAt;
    const insideClaimWindow = now - this.nextDrawAt < WEEKLY_REWARDS_CONFIG.claimWindowMs;
    if (crossedDraw && insideClaimWindow) {
      const completedDrawAt = this.nextDrawAt;
      this.nextDrawAt = getNextWeeklyDrawAt(now);
      Promise.resolve(this.onDraw(completedDrawAt)).catch((error) => {
        console.warn('Weekly reward processing failed', error);
      });
    } else if (now >= this.nextDrawAt) {
      this.nextDrawAt = getNextWeeklyDrawAt(now);
    }

    this.lastNow = now;
    this.onTick({ now, nextDrawAt: this.nextDrawAt });
  }

  refresh() {
    if (this.lastNow === null || this.nextDrawAt === null) return;
    const now = this.readNow();
    this.onTick({ now, nextDrawAt: this.nextDrawAt });
  }

  stop() {
    clearInterval(this.intervalId);
    this.intervalId = 0;
  }
}
