import { BONUS_CONFIG, GAME_CONFIG, SNAKE_MODE_CONFIG, SPAWN_CONFIG } from '../config.js?v=20260724s';
import { t } from '../data/i18n.js?v=20260724s';
import { MUTATIONS, RIFT_CONFIG, chooseMutationCards, getMutation } from '../data/rifts.js?v=20260724s';
import { getSkinPaint, getSkinVisual } from '../data/skins.js?v=20260724s';
import { drawSnakeEyes } from '../render/eyes.js?v=20260724s';

const DIRECTIONS = Object.freeze({
  up: Object.freeze({ x: 0, y: -1 }),
  down: Object.freeze({ x: 0, y: 1 }),
  left: Object.freeze({ x: -1, y: 0 }),
  right: Object.freeze({ x: 1, y: 0 }),
});
const key = (x, y) => `${x}:${y}`;
const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (from, to, progress) => from + (to - from) * clamp(progress, 0, 1);


export class GameEngine {
  constructor({
    root, canvas, getData, onUpdate, onHit, onNotify, onProgress,
    onMutationChoice = () => {}, onRiftComplete = () => {}, onWin = () => {},
  }) {
    Object.assign(this, {
      root, canvas, getData, onUpdate, onHit, onNotify, onProgress,
      onMutationChoice, onRiftComplete, onWin,
    });
    this.ctx = canvas.getContext('2d');
    this.cssWidth = this.cssHeight = this.dpr = this.cell = 1;
    this.columns = this.rows = 1;
    this.offsetX = this.offsetY = 0;
    this.trail = [];
    this.occupied = new Set();
    this.bonuses = [];
    this.particles = [];
    this.direction = this.queuedDirection = DIRECTIONS.right;
    this.turnQueued = false;
    this.running = this.paused = this.runStarted = false;
    this.mode = 'mutations';
    this.score = 0;
    this.scoreRemainder = 0;
    this.speed = 1;
    this.snakeTargetSpeed = SNAKE_MODE_CONFIG.defaultTargetSpeed;
    this.snakeSelectedSpeed = null;
    this.snakeGridLayout = null;
    this.startBoostRemainingMs = this.coinBoostRemainingMs = 0;
    this.shield = false;
    this.accumulator = this.lastFrame = 0;
    this.revivesUsed = 0;
    this.coinSpawnRemainingMs = 0;
    this.nextTrim = 25;
    this.nextShield = 100;
    this.nextSlow = 180;
    this.runActiveMs = 0;
    this.pendingGrowth = 0;
    this.snakeGoldenAppleRemainingMs = 0;
    this.appleSpawnTimers = [];
    this.snakeVictory = false;
    this.resetRiftRuntime();
    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.root);
    } else {
      this.resizeObserver = null;
      window.addEventListener('resize', () => this.resize(), { passive: true });
    }
    this.resize();
  }

  resetRiftRuntime() {
    this.riftState = 'normal';
    this.activeRift = null;
    this.riftStageRemainingMs = 0;
    this.riftStageTotalMs = 0;
    this.riftActiveRemainingMs = 0;
    this.riftSpawnRemainingMs = 0;
    this.riftGeneratedCount = 0;
    this.riftCollectedCount = 0;
    this.riftTransitionStartSpeed = 1;
    this.triggeredRifts = new Set();
    this.selectedMutations = [];
    this.seenMutationIds = new Set();
    this.pendingMutationChoices = [];
    this.suspendedShield = false;
    this.fangsCooldownMs = 0;
    this.orbitalPulseMs = 20_000;
    this.driverRampMs = 0;
    this.nextShortMemoryScore = Infinity;
    this.nextTrimWeak = false;
    this.runStats = {
      starRiftsSurvived: 0,
      starOrbsBest: 0,
      starOrbsCollected: 0,
      moneyCoinsBest: 0,
      fangsUses: 0,
      teleports: 0,
      snakeApplesCollected: 0,
      snakeGoldenApplesCollected: 0,
    };
  }

  get snapshot() {
    return {
      mode: this.mode,
      score: this.score,
      speed: this.speed,
      snakeTargetSpeed: this.snakeTargetSpeed,
      snakeSelectedSpeed: this.snakeSelectedSpeed,
      startBoostRemainingMs: this.startBoostRemainingMs,
      coinBoostRemainingMs: this.coinBoostRemainingMs,
      shield: this.shield,
      running: this.running,
      paused: this.paused,
      revivesUsed: this.revivesUsed,
      coinSpawnRemainingMs: this.coinSpawnRemainingMs,
      riftState: this.riftState,
      riftType: this.activeRift?.type || null,
      riftTimeMs: this.riftActiveRemainingMs,
      mutations: [...this.selectedMutations],
      fangsCooldownMs: this.fangsCooldownMs,
      runStats: { ...this.runStats },
      snakeVictory: this.snakeVictory,
      pendingAppleSpawns: this.appleSpawnTimers.length,
    };
  }

  get maxRevives() {
    return GAME_CONFIG.maxBaseRevives + this.getData().reviveLevel * GAME_CONFIG.revivesPerLevel;
  }
  get remainingRevives() {
    return Math.max(0, this.maxRevives - this.revivesUsed);
  }
  hasMutation(id) {
    return this.riftState === 'normal' && this.selectedMutations.includes(id);
  }
  hasRiftVisuals() {
    return Boolean(this.activeRift && ['decelerating', 'title', 'accelerating', 'active'].includes(this.riftState));
  }

  setMode(mode = 'mutations') {
    const nextMode = ['mutations', 'classic', 'snake'].includes(mode) ? mode : 'mutations';
    if (nextMode !== 'snake') this.snakeGridLayout = null;
    this.mode = nextMode;
  }
  isMutationMode() {
    return this.mode === 'mutations';
  }
  isClassicMode() {
    return this.mode === 'classic';
  }
  isSnakeMode() {
    return this.mode === 'snake';
  }

  setSnakeSpeed(value) {
    const requested = Number(value);
    const option = SNAKE_MODE_CONFIG.speedOptions.find((item) => item.speed === requested);
    if (!this.isSnakeMode() || !option) return false;
    this.snakeSelectedSpeed = option.speed;
    this.snakeTargetSpeed = option.speed;
    this.emitUpdate();
    return true;
  }

  getSnakeAppleExperience() {
    const option = SNAKE_MODE_CONFIG.speedOptions.find((item) => item.speed === this.snakeSelectedSpeed);
    return option?.appleExperience ?? SNAKE_MODE_CONFIG.defaultAppleExperience;
  }

  getSnakeGoldenAppleScore() {
    const speed = Number(this.snakeSelectedSpeed ?? this.snakeTargetSpeed ?? this.speed);
    return SNAKE_MODE_CONFIG.goldenAppleSpeedRewards.find((item) => speed <= item.maxSpeed)?.score ?? 150;
  }

  chooseSnakeGridLayout(availableWidth, availableHeight) {
    const layouts = SNAKE_MODE_CONFIG.gridLayouts;
    return layouts.reduce((best, layout) => {
      const cell = Math.min(availableWidth / layout.columns, availableHeight / layout.rows);
      const aspectDifference = Math.abs(
        Math.log((layout.columns / layout.rows) / Math.max(0.01, availableWidth / availableHeight)),
      );
      if (!best || cell > best.cell + 0.01 || (Math.abs(cell - best.cell) <= 0.01 && aspectDifference < best.aspectDifference)) {
        return { ...layout, cell, aspectDifference };
      }
      return best;
    }, null);
  }

  rotateSnakeState(clockwise, oldColumns, oldRows) {
    const rotatePoint = (point) => {
      const rotated = clockwise
        ? { x: oldRows - 1 - point.y, y: point.x }
        : { x: point.y, y: oldColumns - 1 - point.x };
      if (point.teleportBreak) rotated.teleportBreak = true;
      if (point.teleportDirection) {
        rotated.teleportDirection = clockwise
          ? { x: -point.teleportDirection.y, y: point.teleportDirection.x }
          : { x: point.teleportDirection.y, y: -point.teleportDirection.x };
      }
      if (Number.isFinite(point.bornAt)) rotated.bornAt = point.bornAt;
      return rotated;
    };
    const rotateDirection = (direction) => clockwise
      ? { x: -direction.y, y: direction.x }
      : { x: direction.y, y: -direction.x };

    this.trail = this.trail.map(rotatePoint);
    this.bonuses = this.bonuses.map((bonus) => ({ ...bonus, ...rotatePoint(bonus) }));
    this.direction = rotateDirection(this.direction);
    this.queuedDirection = rotateDirection(this.queuedDirection);
    this.occupied = new Set(this.trail.map((point) => key(point.x, point.y)));
  }

  getPlayfieldInsets() {
    const mobile = this.cssWidth <= 900 || this.cssHeight > this.cssWidth * GAME_CONFIG.portraitRatio;
    const compactLandscape = mobile && this.cssWidth > this.cssHeight && this.cssHeight <= 420;
    const side = mobile ? clamp(this.cssWidth * 0.025, 7, 14) : 12;
    let top = mobile ? (compactLandscape ? 48 : 96) : 64;
    const bottom = mobile ? (compactLandscape ? 7 : clamp(this.cssHeight * 0.02, 8, 14)) : 12;

    if (typeof this.root.querySelector === 'function') {
      const rootBounds = this.root.getBoundingClientRect();
      const selectors = ['.hud', '.top-actions', '.mutation-hud'];
      for (const selector of selectors) {
        const element = this.root.querySelector(selector);
        if (!element || element.classList?.contains('hidden') || typeof element.getBoundingClientRect !== 'function') continue;
        const rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        top = Math.max(top, rect.bottom - rootBounds.top + (compactLandscape ? 6 : 8));
      }
    }

    const maximumTop = Math.max(48, this.cssHeight * (compactLandscape ? 0.34 : 0.38));
    top = Math.min(top, maximumTop);
    return { top, right: side, bottom, left: side };
  }

  resize(prepareIfIdle = true) {
    const bounds = this.root.getBoundingClientRect();
    const oldColumns = this.columns;
    const oldRows = this.rows;
    const oldOffsetX = this.offsetX;
    const oldOffsetY = this.offsetY;
    this.cssWidth = Math.max(1, Math.round(bounds.width));
    this.cssHeight = Math.max(1, Math.round(bounds.height));
    this.dpr = Math.min(
      window.devicePixelRatio || 1,
      GAME_CONFIG.maxDevicePixelRatio,
      Math.sqrt(GAME_CONFIG.maxCanvasPixels / (this.cssWidth * this.cssHeight)),
    );
    this.canvas.width = Math.round(this.cssWidth * this.dpr);
    this.canvas.height = Math.round(this.cssHeight * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const insets = this.getPlayfieldInsets();
    const availableWidth = Math.max(96, this.cssWidth - insets.left - insets.right);
    const availableHeight = Math.max(96, this.cssHeight - insets.top - insets.bottom);
    let stateRotated = false;

    if (this.isSnakeMode()) {
      const desired = this.chooseSnakeGridLayout(availableWidth, availableHeight);
      const current = this.snakeGridLayout;
      const orientationFlipped = current
        && (current.columns > current.rows) !== (availableWidth > availableHeight);
      const transposed = current
        ? SNAKE_MODE_CONFIG.gridLayouts.find(
            (layout) => layout.columns === current.rows && layout.rows === current.columns,
          )
        : null;
      if (this.runStarted && current && orientationFlipped && transposed && current.columns !== current.rows) {
        const clockwise = current.rows > current.columns && transposed.columns > transposed.rows;
        this.rotateSnakeState(clockwise, current.columns, current.rows);
        this.snakeGridLayout = { columns: transposed.columns, rows: transposed.rows };
        stateRotated = true;
      } else if (!this.runStarted || !current) {
        this.snakeGridLayout = { columns: desired.columns, rows: desired.rows };
      }

      const layout = this.snakeGridLayout || desired;
      this.columns = layout.columns;
      this.rows = layout.rows;
      this.cell = Math.min(availableWidth / this.columns, availableHeight / this.rows);
    } else {
      const portrait = this.cssHeight > this.cssWidth * GAME_CONFIG.portraitRatio;
      const target = portrait ? GAME_CONFIG.portraitGrid : GAME_CONFIG.desktopGrid;
      const desiredCell = Math.min(availableWidth / target.columns, availableHeight / target.rows);
      this.cell = Math.max(4.5, desiredCell);
      this.columns = Math.max(12, Math.floor(availableWidth / this.cell));
      this.rows = Math.max(12, Math.floor(availableHeight / this.cell));
      if (this.columns * this.cell > availableWidth || this.rows * this.cell > availableHeight) {
        this.cell = Math.min(availableWidth / this.columns, availableHeight / this.rows);
      }
    }

    this.offsetX = insets.left + (availableWidth - this.columns * this.cell) / 2;
    this.offsetY = insets.top + (availableHeight - this.rows * this.cell) / 2;
    this.playfieldInsets = insets;
    const gridChanged = oldColumns !== this.columns || oldRows !== this.rows;
    const geometryChanged = gridChanged || Math.abs(oldOffsetX - this.offsetX) > 0.5 || Math.abs(oldOffsetY - this.offsetY) > 0.5;

    if (gridChanged && !stateRotated) {
      this.bonuses = this.bonuses.filter((item) => item.x >= 0 && item.x < this.columns && item.y >= 0 && item.y < this.rows);
    }
    if (geometryChanged) this.particles = [];
    if (prepareIfIdle && !this.running && !this.runStarted) this.prepareNewRun();
    else if (
      gridChanged
      && !stateRotated
      && this.trail.some((point) => point.x < 0 || point.x >= this.columns || point.y < 0 || point.y >= this.rows)
    ) {
      this.buildMinimalTrail(this.isSnakeMode() ? SNAKE_MODE_CONFIG.initialLength : undefined);
      if (this.isSnakeMode()) this.ensureSnakeAppleCount();
      this.onNotify(t('Поле адаптировано', 'Field adapted'));
    }
  }


  prepareNewRun() {
    const data = this.getData();
    this.trail = [];
    this.occupied.clear();
    this.bonuses = [];
    this.particles = [];
    this.direction = this.queuedDirection = DIRECTIONS.right;
    this.turnQueued = false;
    this.score = this.scoreRemainder = 0;
    this.speed = this.isSnakeMode() ? SNAKE_MODE_CONFIG.baseSpeed : 1 + data.startSpeedLevel * 0.1;
    this.snakeSelectedSpeed = null;
    this.snakeTargetSpeed = SNAKE_MODE_CONFIG.defaultTargetSpeed;
    this.startBoostRemainingMs = this.coinBoostRemainingMs = 0;
    this.shield = false;
    this.accumulator = 0;
    this.revivesUsed = 0;
    this.runActiveMs = 0;
    this.pendingGrowth = 0;
    this.appleSpawnTimers = [];
    this.snakeVictory = false;
    this.snakeGoldenAppleRemainingMs = randomInt(...SNAKE_MODE_CONFIG.goldenAppleIntervalMs);
    this.coinSpawnRemainingMs = randomInt(...SPAWN_CONFIG.coin.normalIntervalMs);
    this.nextTrim = randomInt(...SPAWN_CONFIG.trim.first);
    this.nextShield = randomInt(...SPAWN_CONFIG.shield.first);
    this.nextSlow = randomInt(...(data.slowBoost ? SPAWN_CONFIG.slow.first.boosted : SPAWN_CONFIG.slow.first.normal));
    this.resetRiftRuntime();
    this.buildMinimalTrail(this.isSnakeMode() ? SNAKE_MODE_CONFIG.initialLength : undefined);

    if (this.isSnakeMode()) {
      this.ensureSnakeAppleCount();
    } else {
      for (let index = 0; index < BONUS_CONFIG.trim.initialCount; index += 1) this.spawn('trim');
      for (let index = 0; index < BONUS_CONFIG.shield.initialCount; index += 1) this.spawn('shield');
    }
    this.emitUpdate();
  }

  play({ startBoost = false, mode = this.mode } = {}) {
    this.setMode(mode);
    this.resize(false);
    this.prepareNewRun();
    this.startBoostRemainingMs = startBoost ? GAME_CONFIG.startBoostDurationMs : 0;
    this.coinBoostRemainingMs = startBoost ? GAME_CONFIG.startCoinBoostDurationMs : 0;
    if (startBoost && !this.isSnakeMode()) this.coinSpawnRemainingMs = randomInt(...SPAWN_CONFIG.coin.boostedIntervalMs);
    this.running = true;
    this.paused = false;
    this.runStarted = true;
  }
  endRun() {
    this.running = this.paused = this.runStarted = false;
    this.prepareNewRun();
  }
  pause() {
    if (!this.running) return false;
    this.paused = true;
    return true;
  }
  resume() {
    if (!this.running || this.riftState === 'reward') return false;
    this.paused = false;
    return true;
  }
  togglePause() {
    if (!this.running || this.riftState === 'reward') return false;
    this.paused = !this.paused;
    return true;
  }
  setDirection(name) {
    if (!this.running || this.paused || this.turnQueued || ['decelerating', 'title'].includes(this.riftState)) return;
    const next = DIRECTIONS[name];
    if (!next || (next.x === -this.direction.x && next.y === -this.direction.y) ||
      (next.x === this.direction.x && next.y === this.direction.y)) return;
    this.queuedDirection = next;
    this.turnQueued = true;
  }

  buildMinimalTrail(length = GAME_CONFIG.minLength) {
    const safeLength = Math.max(3, Math.floor(length || GAME_CONFIG.minLength));
    const headX = clamp(Math.floor(this.columns / 2), safeLength, this.columns - 3);
    const y = clamp(Math.floor(this.rows / 2), 3, this.rows - 4);
    this.trail = [];
    this.occupied.clear();
    this.direction = this.queuedDirection = DIRECTIONS.right;
    for (let index = 0; index < safeLength; index += 1) {
      const point = { x: headX - (safeLength - 1 - index), y, bornAt: this.runActiveMs };
      this.trail.push(point);
      this.occupied.add(key(point.x, point.y));
    }
  }

  isSafe(x, y, clearance = 2) {
    if (x < clearance || x >= this.columns - clearance || y < clearance || y >= this.rows - clearance) return false;
    for (let dy = -clearance; dy <= clearance; dy += 1) {
      for (let dx = -clearance; dx <= clearance; dx += 1) {
        if (this.occupied.has(key(x + dx, y + dy))) return false;
      }
    }
    return !this.bonuses.some((item) => Math.hypot(item.x - x, item.y - y) < 6);
  }
  findPosition() {
    const head = this.trail[this.trail.length - 1];
    const side = { x: -this.direction.y, y: this.direction.x };
    for (let attempt = 0; attempt < 90; attempt += 1) {
      const forward = randomInt(9, 24);
      const sideways = randomInt(-8, 8);
      const position = { x: head.x + this.direction.x * forward + side.x * sideways, y: head.y + this.direction.y * forward + side.y * sideways };
      if (this.isSafe(position.x, position.y)) return position;
    }
    for (let attempt = 0; attempt < 220; attempt += 1) {
      const position = { x: randomInt(3, this.columns - 4), y: randomInt(3, this.rows - 4) };
      if (this.isSafe(position.x, position.y)) return position;
    }
    return null;
  }
  findApplePosition() {
    const bonusKeys = new Set(this.bonuses.map((item) => key(item.x, item.y)));
    const free = [];
    for (let y = 0; y < this.rows; y += 1) {
      for (let x = 0; x < this.columns; x += 1) {
        const positionKey = key(x, y);
        if (!this.occupied.has(positionKey) && !bonusKeys.has(positionKey)) free.push({ x, y });
      }
    }
    return free.length ? free[randomInt(0, free.length - 1)] : null;
  }

  spawnApple() {
    if (!this.isSnakeMode() || this.snakeVictory) return false;
    const active = this.bonuses.filter((item) => item.type === 'apple').length;
    if (active >= SNAKE_MODE_CONFIG.fieldAppleCount) return true;
    const position = this.findApplePosition();
    if (!position) {
      this.completeSnakeVictory();
      return false;
    }
    this.bonuses.push({ ...position, type: 'apple', phase: Math.random() * Math.PI * 2 });
    return true;
  }

  ensureSnakeAppleCount() {
    if (!this.isSnakeMode() || this.snakeVictory) return;
    while (
      this.bonuses.filter((item) => item.type === 'apple').length + this.appleSpawnTimers.length
      < SNAKE_MODE_CONFIG.fieldAppleCount
    ) {
      if (!this.spawnApple()) break;
    }
  }

  scheduleAppleRespawn() {
    if (!this.isSnakeMode() || this.snakeVictory) return;
    this.appleSpawnTimers.push(SNAKE_MODE_CONFIG.appleRespawnDelayMs);
  }

  spawnGoldenApple() {
    if (!this.isSnakeMode() || this.snakeVictory) return false;
    if (this.bonuses.some((item) => item.type === 'goldenApple')) return true;
    const position = this.findApplePosition();
    if (!position) {
      this.completeSnakeVictory();
      return false;
    }
    this.bonuses.push({ ...position, type: 'goldenApple', phase: Math.random() * Math.PI * 2 });
    return true;
  }

  completeSnakeVictory() {
    if (!this.isSnakeMode() || this.snakeVictory) return false;
    this.snakeVictory = true;
    this.running = false;
    this.paused = true;
    this.appleSpawnTimers = [];
    this.onWin(this.snapshot);
    this.emitUpdate();
    return true;
  }

  spawn(type) {
    if (type === 'apple') return this.spawnApple();
    if (type === 'goldenApple') return this.spawnGoldenApple();
    if (this.bonuses.length >= GAME_CONFIG.maxFieldBonuses && !['star', 'riftCoin'].includes(type)) return false;
    const maxActive = BONUS_CONFIG[type]?.maxActive;
    if (Number.isFinite(maxActive) && this.bonuses.filter((item) => item.type === type).length >= maxActive) return false;
    const position = this.findPosition();
    if (!position) return false;
    this.bonuses.push({ ...position, type, phase: Math.random() * Math.PI * 2 });
    return true;
  }

  scheduleBonuses() {
    const data = this.getData();
    if (!this.hasMutation('short_memory') && this.score >= this.nextTrim) {
      this.spawn('trim');
      this.nextTrim = this.score + randomInt(...SPAWN_CONFIG.trim.interval);
    }
    if (this.score >= this.nextShield) {
      this.spawn('shield');
      this.nextShield = this.score + randomInt(...SPAWN_CONFIG.shield.interval);
    }
    if (this.score >= this.nextSlow) {
      this.spawn('slow');
      const interval = data.slowBoost ? SPAWN_CONFIG.slow.interval.boosted : SPAWN_CONFIG.slow.interval.normal;
      this.nextSlow = this.score + randomInt(...interval);
    }
    if (!this.hasMutation('short_memory') && this.bonuses.filter((item) => item.type === 'trim').length < 2) this.spawn('trim');
  }
  getCoinIntervalRange() {
    return this.coinBoostRemainingMs > 0 ? SPAWN_CONFIG.coin.boostedIntervalMs : SPAWN_CONFIG.coin.normalIntervalMs;
  }
  resetCoinSpawnTimer() {
    this.coinSpawnRemainingMs = randomInt(...this.getCoinIntervalRange());
  }
  updateCoinSpawnTimer(delta) {
    const boostWasActive = this.coinBoostRemainingMs > 0;
    this.coinBoostRemainingMs = Math.max(0, this.coinBoostRemainingMs - delta);
    if (boostWasActive && this.coinBoostRemainingMs === 0) {
      this.coinSpawnRemainingMs = randomInt(...SPAWN_CONFIG.coin.normalIntervalMs);
      return;
    }
    this.coinSpawnRemainingMs -= delta;
    if (this.coinSpawnRemainingMs > 0) return;
    this.spawn('coin');
    this.resetCoinSpawnTimer();
  }
  shorten(fraction = 0.35) {
    const target = Math.max(GAME_CONFIG.minLength, Math.ceil(this.trail.length * fraction));
    while (this.trail.length > target) {
      const point = this.trail.shift();
      this.occupied.delete(key(point.x, point.y));
    }
  }

  addScore(amount, { passive = true } = {}) {
    let value = amount;
    if (passive && this.startBoostRemainingMs > 0) value *= 2;
    if (passive && this.hasMutation('stabilizer')) value *= 0.95;
    if (passive && this.hasMutation('overload')) value *= 1.15;
    if (this.hasMutation('slow_and_steady')) value *= 0.85;
    this.scoreRemainder += value;
    const whole = Math.floor(this.scoreRemainder);
    if (whole) {
      this.score += whole;
      this.scoreRemainder -= whole;
    }
  }

  collect(index) {
    const bonus = this.bonuses.splice(index, 1)[0];
    if (!bonus) return;
    const data = this.getData();
    this.emitParticles(bonus);
    if (bonus.type === 'apple') {
      const experience = this.getSnakeAppleExperience();
      this.pendingGrowth += 1;
      this.score += experience;
      data.snakeApplesCollectedTotal += 1;
      this.runStats.snakeApplesCollected = (this.runStats.snakeApplesCollected || 0) + 1;
      if (this.runStats.snakeApplesCollected % SNAKE_MODE_CONFIG.coinEveryApples === 0) {
        data.coins += 1;
        data.coinsEarned += 1;
        this.onNotify(t(`+${experience} опыта и +1 монета`, `+${experience} XP and +1 coin`));
      } else {
        this.onNotify(t(`+${experience} опыта`, `+${experience} XP`));
      }
      this.scheduleAppleRespawn();
      this.onProgress({ save: true });
    } else if (bonus.type === 'goldenApple') {
      const reward = this.getSnakeGoldenAppleScore();
      this.pendingGrowth += SNAKE_MODE_CONFIG.goldenAppleGrowth;
      this.score += reward;
      data.snakeGoldenApplesCollectedTotal = Math.max(0, Number(data.snakeGoldenApplesCollectedTotal) || 0) + 1;
      this.runStats.snakeGoldenApplesCollected = (this.runStats.snakeGoldenApplesCollected || 0) + 1;
      this.onNotify(t(`+${reward} очков и огромный рост!`, `+${reward} score and huge growth!`));
      this.onProgress({ save: true });
    } else if (bonus.type === 'star') {
      this.riftCollectedCount += 1;
      this.runStats.starOrbsCollected += 1;
      this.addScore(RIFT_CONFIG.starScore, { passive: false });
      this.riftSpawnRemainingMs = randomInt(...RIFT_CONFIG.starSpawnMs);
      this.onNotify(t('+25 звёздных очков', '+25 star points'));
    } else if (bonus.type === 'riftCoin') {
      data.coins += 1;
      data.coinsEarned += 1;
      this.riftCollectedCount += 1;
      this.onNotify(t('+1 монета', '+1 coin'));
      this.onProgress({ save: true });
    } else if (bonus.type === 'trim') {
      const fraction = this.hasMutation('deep_cut') ? 0.2 : this.nextTrimWeak ? 0.5 : 0.35;
      this.shorten(fraction);
      if (this.hasMutation('deep_cut')) this.speed += 0.1;
      this.nextTrimWeak = false;
      this.onNotify(t('Хвост сокращён', 'Trail shortened'));
    } else if (bonus.type === 'slow') {
      if (!this.hasMutation('driver')) this.speed = Math.max(1, this.speed * (this.hasMutation('slow_exchange') ? 0.45 : 0.57));
      if (this.hasMutation('slow_exchange')) this.nextTrimWeak = true;
      this.onNotify(t('Время замедлено', 'Time slowed'));
    } else if (bonus.type === 'shield') {
      if (this.shield) {
        data.coins += 1;
        data.coinsEarned += 1;
        this.onNotify(t('+1 монета', '+1 coin'));
        this.onProgress({ save: true });
      } else {
        this.shield = true;
        this.onNotify(t('Щит активирован', 'Shield active'));
      }
    } else if (bonus.type === 'coin') {
      const amount = this.hasMutation('coin_appetite') ? 2 : 1;
      data.coins += amount;
      data.coinsEarned += amount;
      if (this.hasMutation('coin_appetite')) this.speed += 0.2;
      if (this.hasMutation('coin_resonance')) this.coinSpawnRemainingMs = Math.max(1_000, this.coinSpawnRemainingMs * 0.8);
      this.onNotify(t(`+${amount} монет${amount === 1 ? 'а' : 'ы'}`, `+${amount} coin${amount === 1 ? '' : 's'}`));
      this.onProgress({ save: true });
    }
    this.emitUpdate();
  }
  collectNearby(head) {
    let radius = GAME_CONFIG.pickupRadius + this.getData().magnetLevel * 0.2;
    if (this.hasMutation('magnet')) radius *= 1.25;
    for (let index = this.bonuses.length - 1; index >= 0; index -= 1) {
      if (Math.hypot(head.x - this.bonuses[index].x, head.y - this.bonuses[index].y) <= radius) this.collect(index);
    }
  }

  findTriggeredRift() {
    return RIFT_CONFIG.stages.find((stage) => this.score >= stage.score && !this.triggeredRifts.has(stage.score));
  }
  beginRift(stage) {
    if (!stage || this.riftState !== 'normal') return false;
    this.triggeredRifts.add(stage.score);
    this.activeRift = stage;
    this.suspendedShield = this.shield;
    this.shield = false;
    this.bonuses = [];
    this.riftTransitionStartSpeed = this.speed;
    this.riftState = 'decelerating';
    this.riftStageTotalMs = this.riftStageRemainingMs = RIFT_CONFIG.decelerationMs;
    this.accumulator = 0;
    this.emitUpdate();
    return true;
  }
  enterRiftStage(state, duration) {
    this.riftState = state;
    this.riftStageTotalMs = this.riftStageRemainingMs = duration;
    if (state === 'title') this.speed = 0;
    if (state === 'accelerating') {
      this.buildMinimalTrail(this.activeRift.tailLength);
      this.speed = 1;
      this.riftGeneratedCount = 0;
      this.riftCollectedCount = 0;
      this.bonuses = [];
    }
    if (state === 'active') {
      this.speed = 4;
      this.riftActiveRemainingMs = RIFT_CONFIG.durationMs;
      if (this.activeRift.type === 'star') {
        this.spawn('star');
        this.riftGeneratedCount = 1;
        this.riftSpawnRemainingMs = randomInt(...RIFT_CONFIG.starSpawnMs);
      } else {
        this.spawnRiftBonuses('riftCoin', RIFT_CONFIG.moneyInitial, RIFT_CONFIG.moneyLimit);
        this.riftSpawnRemainingMs = randomInt(...RIFT_CONFIG.moneySpawnMs);
      }
    }
    this.emitUpdate();
  }
  spawnRiftBonuses(type, count, limit) {
    let spawned = 0;
    while (spawned < count && this.riftGeneratedCount < limit) {
      if (!this.spawn(type)) break;
      this.riftGeneratedCount += 1;
      spawned += 1;
    }
    return spawned;
  }
  updateRift(delta) {
    if (this.riftState === 'decelerating') {
      this.riftStageRemainingMs -= delta;
      this.speed = lerp(0, this.riftTransitionStartSpeed, this.riftStageRemainingMs / this.riftStageTotalMs);
      if (this.riftStageRemainingMs <= 0) this.enterRiftStage('title', RIFT_CONFIG.titleMs);
      return;
    }
    if (this.riftState === 'title') {
      this.riftStageRemainingMs -= delta;
      if (this.riftStageRemainingMs <= 0) this.enterRiftStage('accelerating', RIFT_CONFIG.accelerationMs);
      return;
    }
    if (this.riftState === 'accelerating') {
      this.riftStageRemainingMs -= delta;
      this.speed = lerp(4, 1, this.riftStageRemainingMs / this.riftStageTotalMs);
      if (this.riftStageRemainingMs <= 0) this.enterRiftStage('active', RIFT_CONFIG.durationMs);
      return;
    }
    if (this.riftState === 'active') {
      this.riftActiveRemainingMs = Math.max(0, this.riftActiveRemainingMs - delta);
      this.riftSpawnRemainingMs -= delta;
      const type = this.activeRift.type;
      const maxGenerated = type === 'star' ? RIFT_CONFIG.starLimit : RIFT_CONFIG.moneyLimit;
      const bonusType = type === 'star' ? 'star' : 'riftCoin';
      if (this.riftSpawnRemainingMs <= 0 && this.riftGeneratedCount < maxGenerated) {
        const waveSize = type === 'star' ? 1 : RIFT_CONFIG.moneySpawnCount;
        this.spawnRiftBonuses(bonusType, waveSize, maxGenerated);
        this.riftSpawnRemainingMs = randomInt(...(type === 'star' ? RIFT_CONFIG.starSpawnMs : RIFT_CONFIG.moneySpawnMs));
      }
      if (this.riftActiveRemainingMs <= 0) this.completeRift(true);
      return;
    }
    if (this.riftState === 'returning') {
      this.riftStageRemainingMs -= delta;
      this.speed = lerp(this.activeRift.returnSpeed, 1, this.riftStageRemainingMs / this.riftStageTotalMs);
      if (this.riftStageRemainingMs <= 0) {
        const returnSpeed = this.activeRift.returnSpeed;
        this.activeRift = null;
        this.riftState = 'normal';
        this.speed = returnSpeed;
        this.shield = this.suspendedShield;
        this.suspendedShield = false;
        if (this.selectedMutations.includes('driver')) this.driverRampMs = 2_000;
        this.applyMutationSpeedLimits();
        this.emitUpdate();
      }
    }
  }
  completeRift(success) {
    const result = {
      type: this.activeRift.type,
      score: this.activeRift.score,
      success,
      collected: this.riftCollectedCount,
      runStats: this.runStats,
    };
    this.bonuses = [];
    if (!success) {
      this.riftState = 'failed';
      this.onRiftComplete(result);
      this.hit({ riftFailure: true });
      return;
    }
    if (result.type === 'star') {
      this.runStats.starRiftsSurvived += 1;
      this.runStats.starOrbsBest = Math.max(this.runStats.starOrbsBest, result.collected);
    } else {
      this.runStats.moneyCoinsBest = Math.max(this.runStats.moneyCoinsBest, result.collected);
    }
    this.onRiftComplete(result);
    if (result.type === 'star') {
      const choices = chooseMutationCards(this.selectedMutations, this.seenMutationIds);
      choices.forEach(({ id }) => this.seenMutationIds.add(id));
      this.pendingMutationChoices = choices.map(({ id }) => id);
      this.riftState = 'reward';
      this.paused = true;
      this.onMutationChoice(choices);
      this.emitUpdate();
    } else {
      this.startReturn();
    }
  }
  chooseMutation(id) {
    if (this.riftState !== 'reward' || !this.pendingMutationChoices.includes(id)) return false;
    this.selectedMutations.push(id);
    this.pendingMutationChoices = [];
    if (id === 'short_memory') {
      this.bonuses = this.bonuses.filter((item) => item.type !== 'trim');
      this.nextShortMemoryScore = this.score + 600;
    }
    if (id === 'fangs') this.fangsCooldownMs = 0;
    if (id === 'orbital_pulse') this.orbitalPulseMs = 20_000;
    this.paused = false;
    this.startReturn();
    return true;
  }
  startReturn() {
    this.riftState = 'returning';
    this.buildMinimalTrail();
    this.speed = 1;
    this.riftStageTotalMs = this.riftStageRemainingMs = RIFT_CONFIG.returnMs;
    this.accumulator = 0;
    this.emitUpdate();
  }

  applyMutationSpeedLimits() {
    if (this.hasMutation('slow_and_steady')) this.speed = 3;
    else if (this.hasMutation('low_gear')) this.speed = Math.min(6, this.speed);
  }

  updateModeTimers(delta) {
    this.runActiveMs += delta;
    if (this.isSnakeMode()) {
      const maxStep = SNAKE_MODE_CONFIG.speedTransitionPerSecond * delta / 1_000;
      const difference = this.snakeTargetSpeed - this.speed;
      if (Math.abs(difference) <= maxStep) this.speed = this.snakeTargetSpeed;
      else this.speed += Math.sign(difference) * maxStep;
      this.snakeGoldenAppleRemainingMs -= delta;
      if (this.snakeGoldenAppleRemainingMs <= 0) {
        this.spawn('goldenApple');
        this.snakeGoldenAppleRemainingMs = randomInt(...SNAKE_MODE_CONFIG.goldenAppleIntervalMs);
      }

      const remainingTimers = [];
      for (const timer of this.appleSpawnTimers) {
        const remaining = timer - delta;
        if (remaining > 0) remainingTimers.push(remaining);
        else if (!this.spawnApple()) return;
      }
      this.appleSpawnTimers = remainingTimers;
      this.ensureSnakeAppleCount();
      return;
    }
    this.updateMutationTimers(delta);
  }

  updateMutationTimers(delta) {
    if (this.riftState !== 'normal' || !this.isMutationMode()) return;
    this.fangsCooldownMs = Math.max(0, this.fangsCooldownMs - delta);
    if (this.hasMutation('driver')) {
      if (this.driverRampMs > 0) {
        this.driverRampMs = Math.max(0, this.driverRampMs - delta);
        this.speed += (6 - this.speed) * Math.min(1, delta / 350);
      } else this.speed = 6;
    }
    if (this.hasMutation('hot_trail')) {
      this.speed = Math.max(5, this.speed);
      while (this.trail.length > GAME_CONFIG.minLength && this.runActiveMs - (this.trail[0].bornAt || 0) > 30_000) {
        const point = this.trail.shift();
        this.occupied.delete(key(point.x, point.y));
      }
    }
    if (this.hasMutation('orbital_pulse')) {
      this.orbitalPulseMs -= delta;
      if (this.orbitalPulseMs <= 0) {
        this.pullNearestBonus();
        this.orbitalPulseMs = 20_000;
      }
    }
    this.applyMutationSpeedLimits();
  }
  pullNearestBonus() {
    const head = this.trail[this.trail.length - 1];
    const bonus = [...this.bonuses].sort((a, b) => Math.hypot(a.x - head.x, a.y - head.y) - Math.hypot(b.x - head.x, b.y - head.y))[0];
    if (!bonus) return;
    const x = clamp(bonus.x + Math.sign(head.x - bonus.x) * Math.min(6, Math.abs(head.x - bonus.x)), 2, this.columns - 3);
    const y = clamp(bonus.y + Math.sign(head.y - bonus.y) * Math.min(6, Math.abs(head.y - bonus.y)), 2, this.rows - 3);
    if (!this.occupied.has(key(x, y))) Object.assign(bonus, { x, y });
  }

  resolveSelfCollision(next) {
    const collisionIndex = this.trail.findIndex((point) => point.x === next.x && point.y === next.y);
    if (collisionIndex < 0) return false;
    if (
      this.hasMutation('fangs') &&
      this.fangsCooldownMs <= 0 &&
      collisionIndex <= this.trail.length - GAME_CONFIG.minLength - 1
    ) {
      while (this.trail.length && this.occupied.has(key(next.x, next.y))) {
        const removed = this.trail.shift();
        this.occupied.delete(key(removed.x, removed.y));
      }
      this.fangsCooldownMs = 15_000;
      this.runStats.fangsUses += 1;
      this.onProgress({ save: false });
      this.onNotify(t('Клыки откусили хвост', 'Fangs bit the tail'));
      return true;
    }
    if (this.hasMutation('emergency_molt')) {
      this.selectedMutations = this.selectedMutations.filter((id) => id !== 'emergency_molt');
      while (this.trail.length > GAME_CONFIG.minLength && this.occupied.has(key(next.x, next.y))) {
        const removed = this.trail.shift();
        this.occupied.delete(key(removed.x, removed.y));
      }
      if (!this.occupied.has(key(next.x, next.y))) {
        this.onNotify(t('Экстренная линька спасла забег', 'Emergency Molt saved the run'));
        return true;
      }
    }
    return false;
  }
  getNextPoint() {
    const head = this.trail[this.trail.length - 1];
    const next = { x: head.x + this.direction.x, y: head.y + this.direction.y, bornAt: this.runActiveMs };
    const out = next.x < 0 || next.x >= this.columns || next.y < 0 || next.y >= this.rows;
    if (out && (this.isSnakeMode() || this.hasMutation('teleport'))) {
      next.x = (next.x + this.columns) % this.columns;
      next.y = (next.y + this.rows) % this.rows;
      next.teleportBreak = true;
      next.teleportDirection = { x: this.direction.x, y: this.direction.y };
      if (!this.isSnakeMode()) {
        this.speed += 0.15;
        this.runStats.teleports += 1;
        this.onProgress({ save: false });
      }
      return { next, wallCrash: false };
    }
    return { next, wallCrash: out };
  }
  hit() {
    this.running = false;
    this.paused = true;
    this.onHit(this.snapshot, this.remainingRevives);
  }
  move() {
    const data = this.getData();
    this.direction = this.queuedDirection;
    this.turnQueued = false;
    const { next, wallCrash } = this.getNextPoint();
    const tail = this.trail[0];
    const tailKey = tail ? key(tail.x, tail.y) : '';
    const nextKey = key(next.x, next.y);
    const selfCrash = this.occupied.has(nextKey)
      && !(this.isSnakeMode() && this.pendingGrowth === 0 && nextKey === tailKey);
    let crash = wallCrash || selfCrash;
    if (selfCrash && !wallCrash && this.riftState === 'normal') crash = !this.resolveSelfCollision(next);
    if (crash) {
      if (this.riftState === 'active') {
        this.completeRift(false);
        return;
      }
      if (this.shield && this.riftState === 'normal') {
        this.shield = false;
        this.shorten(0.2);
        if (this.hasMutation('shield_echo')) this.shorten(0.85);
        this.speed = Math.max(1, this.speed * 0.82);
        this.applyMutationSpeedLimits();
        this.accumulator = 0;
        this.onNotify(t('Щит поглотил удар', 'Shield absorbed the hit'));
        this.emitUpdate();
        return;
      }
      this.hit();
      return;
    }
    this.trail.push(next);
    this.occupied.add(nextKey);

    if (this.isSnakeMode()) {
      this.collectNearby(next);
      if (this.pendingGrowth > 0) this.pendingGrowth -= 1;
      else {
        const removed = this.trail.shift();
        if (removed) this.occupied.delete(key(removed.x, removed.y));
      }
      data.maxSpeed = Math.max(data.maxSpeed, this.speed);
      this.onProgress({ save: false });
      this.emitUpdate();
      return;
    }

    if (this.riftState === 'active') {
      while (this.trail.length > this.activeRift.tailLength) {
        const point = this.trail.shift();
        this.occupied.delete(key(point.x, point.y));
      }
      if (this.activeRift.type === 'money') this.addScore(1);
    } else {
      this.addScore(1);
      const threshold = Math.max(2, 4 - data.earlyControlLevel * 0.2);
      const control = this.speed >= threshold ? Math.pow(0.9, data.speedControlLevel) : 1;
      const stabilizer = this.hasMutation('stabilizer') ? 0.88 : 1;
      const overload = this.hasMutation('overload') ? 1.25 : 1;
      if (!this.hasMutation('driver')) this.speed += (0.0062 + this.score * 0.0000018) * control * stabilizer * overload;
      this.applyMutationSpeedLimits();
      data.maxSpeed = Math.max(data.maxSpeed, this.speed);
      if (this.hasMutation('short_memory') && this.score >= this.nextShortMemoryScore) {
        this.shorten(0.95);
        this.nextShortMemoryScore += 600;
      }
    }
    this.collectNearby(next);
    if (this.riftState === 'normal') {
      this.applyMutationSpeedLimits();
      this.scheduleBonuses();
      if (this.isMutationMode()) {
        const stage = this.findTriggeredRift();
        if (stage) this.beginRift(stage);
      }
    }
    this.onProgress({ save: false });
    this.emitUpdate();
  }


  revive() {
    const data = this.getData();
    this.revivesUsed += 1;
    data.totalRevivesUsed += 1;
    this.onProgress({ save: true });

    if (this.isSnakeMode()) {
      this.activeRift = null;
      this.riftState = 'normal';
      this.speed = SNAKE_MODE_CONFIG.baseSpeed;
      this.snakeSelectedSpeed = null;
      this.snakeTargetSpeed = SNAKE_MODE_CONFIG.defaultTargetSpeed;
      this.snakeGoldenAppleRemainingMs = randomInt(...SNAKE_MODE_CONFIG.goldenAppleIntervalMs);
      this.shield = false;
      this.suspendedShield = false;
      this.bonuses = [];
      this.appleSpawnTimers = [];
      this.pendingGrowth = 0;
      this.snakeVictory = false;
      this.buildMinimalTrail(SNAKE_MODE_CONFIG.initialLength);
      this.ensureSnakeAppleCount();
      this.running = true;
      this.paused = false;
      this.emitUpdate();
      return;
    }

    const wasRiftFailure = this.riftState === 'failed';
    const returnSpeed = wasRiftFailure ? this.activeRift?.returnSpeed || 2 : Math.max(1, this.speed / 2);
    this.activeRift = null;
    this.riftState = 'normal';
    this.speed = returnSpeed;
    this.shield = this.suspendedShield;
    this.suspendedShield = false;
    this.bonuses = [];
    this.buildMinimalTrail();
    this.running = true;
    this.paused = false;
    if (this.selectedMutations.includes('driver')) this.driverRampMs = 2_000;
    this.applyMutationSpeedLimits();
    this.emitUpdate();
  }

  emitParticles(bonus) {
    for (let index = 0; index < 14; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const force = 25 + Math.random() * 55;
      this.particles.push({
        x: this.offsetX + (bonus.x + 0.5) * this.cell,
        y: this.offsetY + (bonus.y + 0.5) * this.cell,
        vx: Math.cos(angle) * force,
        vy: Math.sin(angle) * force,
        life: 1,
        color: BONUS_CONFIG[bonus.type]?.color || '#fff',
      });
    }
  }
  updateParticles(deltaSeconds) {
    for (const particle of this.particles) {
      particle.x += particle.vx * deltaSeconds;
      particle.y += particle.vy * deltaSeconds;
      particle.vx *= 0.96;
      particle.vy *= 0.96;
      particle.life -= deltaSeconds * 1.9;
    }
    this.particles = this.particles.filter((item) => item.life > 0);
  }
  createSkinPaint() {
    if (this.activeRift?.type === 'star' && this.hasRiftVisuals()) return '#ffffff';
    const paint = getSkinPaint(this.getData().selectedSkin);
    if (!paint.startsWith('linear-gradient')) return paint;
    const gradient = this.ctx.createLinearGradient(this.offsetX, 0, this.offsetX + this.columns * this.cell, 0);
    const colors = paint.match(/#[0-9a-fA-F]{6}/g) || ['#536bdf', '#8b5cf6'];
    colors.forEach((color, index) => gradient.addColorStop(index / Math.max(1, colors.length - 1), color));
    return gradient;
  }

  drawBackground(ctx) {
    if (this.isSnakeMode()) {
      ctx.fillStyle = '#eef7ea';
      ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);
      const boardX = this.offsetX;
      const boardY = this.offsetY;
      const boardW = this.columns * this.cell;
      const boardH = this.rows * this.cell;
      ctx.fillStyle = '#88c64f';
      ctx.fillRect(boardX, boardY, boardW, boardH);
      for (let y = 0; y < this.rows; y += 1) {
        for (let x = 0; x < this.columns; x += 1) {
          const px = boardX + x * this.cell;
          const py = boardY + y * this.cell;
          ctx.fillStyle = (x + y) % 2 === 0 ? '#97d55b' : '#8ccc53';
          ctx.fillRect(px, py, this.cell, this.cell);
          if ((x + y) % 3 === 0) {
            ctx.fillStyle = 'rgba(70,140,45,.16)';
            ctx.fillRect(px + this.cell * 0.58, py + this.cell * 0.12, this.cell * 0.08, this.cell * 0.56);
            ctx.fillRect(px + this.cell * 0.36, py + this.cell * 0.22, this.cell * 0.08, this.cell * 0.42);
          }
          if ((x * 2 + y) % 5 === 0) {
            ctx.fillStyle = 'rgba(210,244,166,.16)';
            ctx.fillRect(px + this.cell * 0.14, py + this.cell * 0.16, this.cell * 0.06, this.cell * 0.34);
          }
        }
      }
      ctx.fillStyle = 'rgba(255,255,255,.11)';
      ctx.fillRect(boardX, boardY, boardW, this.cell * 1.2);
      ctx.strokeStyle = 'rgba(99,155,55,.68)';
      ctx.lineWidth = Math.max(2, this.cell * 0.08);
      ctx.strokeRect(boardX + ctx.lineWidth / 2, boardY + ctx.lineWidth / 2, boardW - ctx.lineWidth, boardH - ctx.lineWidth);
      return;
    }

    const star = this.activeRift?.type === 'star' && this.hasRiftVisuals();
    const money = this.activeRift?.type === 'money' && this.hasRiftVisuals();
    const fade = this.riftState === 'decelerating'
      ? 1 - this.riftStageRemainingMs / Math.max(1, this.riftStageTotalMs)
      : 1;
    ctx.fillStyle = '#fafbfc';
    ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);
    if (star || money) {
      ctx.globalAlpha = clamp(fade, 0, 1);
      ctx.fillStyle = star ? '#050711' : '#ffffff';
      ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#fff';
    ctx.fillRect(this.offsetX, this.offsetY, this.columns * this.cell, this.rows * this.cell);
    if (star) {
      ctx.globalAlpha = clamp(fade, 0, 1);
      ctx.fillStyle = '#080b18';
      ctx.fillRect(this.offsetX, this.offsetY, this.columns * this.cell, this.rows * this.cell);
      ctx.globalAlpha = 1;
    }
    if (star) {
      ctx.globalAlpha = clamp(fade, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      for (let index = 0; index < 75; index += 1) {
        const x = (index * 97 % 997) / 997 * this.cssWidth;
        const y = (index * 193 % 991) / 991 * this.cssHeight;
        ctx.fillRect(x, y, index % 7 ? 1 : 2, index % 7 ? 1 : 2);
      }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = star ? 'rgba(255,255,255,.08)' : money ? 'rgba(20,25,35,.08)' : 'rgba(45,59,86,.042)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.columns; x += 1) {
      const px = this.offsetX + x * this.cell + 0.5;
      ctx.beginPath(); ctx.moveTo(px, this.offsetY); ctx.lineTo(px, this.offsetY + this.rows * this.cell); ctx.stroke();
    }
    for (let y = 0; y <= this.rows; y += 1) {
      const py = this.offsetY + y * this.cell + 0.5;
      ctx.beginPath(); ctx.moveTo(this.offsetX, py); ctx.lineTo(this.offsetX + this.columns * this.cell, py); ctx.stroke();
    }
  }
  drawBonuses(ctx, now) {
    for (const bonus of this.bonuses) {
      const pulse = 1 + Math.sin(now * 0.0045 + bonus.phase) * 0.07;
      const x = this.offsetX + (bonus.x + 0.5) * this.cell;
      const y = this.offsetY + (bonus.y + 0.5) * this.cell;
      const radius = this.cell * 0.66 * pulse;
      const color = BONUS_CONFIG[bonus.type]?.color || '#fff';

      if (bonus.type === 'apple' || bonus.type === 'goldenApple' || bonus.type === 'riftCoin') {
        const golden = bonus.type === 'goldenApple' || bonus.type === 'riftCoin';
        ctx.globalAlpha = golden ? 0.24 : 0.18;
        ctx.fillStyle = golden ? '#c58a05' : '#b91c1c';
        ctx.beginPath();
        ctx.ellipse(x, y + this.cell * 0.08, radius * 1.15, radius * 1.05, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (golden) {
          const grad = this.ctx.createRadialGradient(x - this.cell * 0.1, y - this.cell * 0.16, this.cell * 0.05, x, y, radius);
          grad.addColorStop(0, '#fff4b3');
          grad.addColorStop(0.28, '#ffd95c');
          grad.addColorStop(0.72, '#f4c430');
          grad.addColorStop(1, '#d29400');
          ctx.fillStyle = grad;
        } else ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y + this.cell * 0.02, radius * 0.88, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(x - this.cell * 0.04, y - this.cell * 0.78, this.cell * 0.08, this.cell * 0.34);
        ctx.fillStyle = golden ? '#9bdd63' : '#7ac943';
        ctx.beginPath();
        ctx.ellipse(x + this.cell * 0.18, y - this.cell * 0.5, this.cell * 0.18, this.cell * 0.11, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = golden ? 'rgba(255,250,210,.7)' : 'rgba(255,255,255,.32)';
        ctx.beginPath();
        ctx.arc(x - this.cell * 0.22, y - this.cell * 0.14, this.cell * 0.09, 0, Math.PI * 2);
        ctx.fill();
        if (golden) {
          ctx.strokeStyle = 'rgba(255,237,130,.85)';
          ctx.lineWidth = Math.max(1, this.cell * 0.08);
          ctx.beginPath();
          ctx.arc(x, y + this.cell * 0.02, radius * 1.12, 0, Math.PI * 2);
          ctx.stroke();
        }
        continue;
      }

      ctx.globalAlpha = 0.16; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, radius * 2.1, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = bonus.type === 'star' ? '#a9c9ff' : '#fff'; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.arc(x, y, radius * 0.38, 0, Math.PI * 2); ctx.stroke();
    }
  }
  drawDecorations(ctx, paint) {
    if (!this.trail.length) return;
    const starRift = this.activeRift?.type === 'star' && this.hasRiftVisuals();
    const visual = starRift ? { stars: true, outline: '#ffffff', eyes: true, eyeStyle: 'surprised', eyeShine: true } : getSkinVisual(this.getData().selectedSkin);
    const head = this.trail[this.trail.length - 1];
    const hx = this.offsetX + (head.x + 0.5) * this.cell;
    const hy = this.offsetY + (head.y + 0.5) * this.cell;
    const side = { x: -this.direction.y, y: this.direction.x };
    if (visual.stars || visual.scales || visual.rings) {
      if (visual.rings) {
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = Math.max(1, this.cell * 0.08);
      }
      this.trail.filter((_, index) => index % 5 === 1).forEach((point, index) => {
        const x = this.offsetX + (point.x + 0.5) * this.cell;
        const y = this.offsetY + (point.y + 0.5) * this.cell;
        ctx.fillStyle = visual.stars ? '#fff' : visual.scales ? 'rgba(255,255,255,.55)' : '#67e8f9';
        ctx.beginPath(); ctx.arc(x, y, this.cell * (visual.rings ? 0.18 : 0.07), 0, Math.PI * 2);
        visual.rings ? ctx.stroke() : ctx.fill();
      });
    }
    if (visual.embers || visual.coinDisks || visual.armor || visual.chevrons || visual.portalNodes || visual.spotsColor) {
      this.trail.forEach((point, index) => {
        if (index === 0 || index === this.trail.length - 1 || index % 5 !== 2) return;
        const x = this.offsetX + (point.x + 0.5) * this.cell;
        const y = this.offsetY + (point.y + 0.5) * this.cell;
        if (visual.embers) {
          ctx.fillStyle = index % 10 === 2 ? '#ffb000' : '#ff4d00';
          ctx.beginPath(); ctx.arc(x, y, this.cell * 0.12, 0, Math.PI * 2); ctx.fill();
        }
        if (visual.coinDisks) {
          ctx.fillStyle = '#ffd447'; ctx.strokeStyle = '#8a5200'; ctx.lineWidth = Math.max(1, this.cell * 0.05);
          ctx.beginPath(); ctx.arc(x, y, this.cell * 0.17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        if (visual.armor) {
          ctx.strokeStyle = visual.outline || '#ffffff'; ctx.lineWidth = Math.max(1, this.cell * 0.09);
          ctx.beginPath(); ctx.arc(x, y, this.cell * 0.24, -0.8, 0.8); ctx.stroke();
        }
        if (visual.chevrons) {
          ctx.fillStyle = visual.outline || '#ffffff';
          ctx.beginPath();
          ctx.moveTo(x + this.direction.x * this.cell * 0.19, y + this.direction.y * this.cell * 0.19);
          ctx.lineTo(x + side.x * this.cell * 0.17, y + side.y * this.cell * 0.17);
          ctx.lineTo(x - side.x * this.cell * 0.17, y - side.y * this.cell * 0.17);
          ctx.fill();
        }
        if (visual.portalNodes) {
          ctx.strokeStyle = index % 10 === 2 ? '#67e8f9' : '#a78bfa';
          ctx.lineWidth = Math.max(1, this.cell * 0.08);
          ctx.beginPath(); ctx.arc(x, y, this.cell * 0.25, 0, Math.PI * 2); ctx.stroke();
        }
        if (visual.spotsColor) {
          ctx.fillStyle = visual.spotsColor;
          ctx.beginPath(); ctx.arc(x - this.cell * 0.08, y, this.cell * 0.07, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(x + this.cell * 0.1, y - this.cell * 0.06, this.cell * 0.05, 0, Math.PI * 2); ctx.fill();
        }
      });
    }
    if (visual.bladeScales) {
      ctx.fillStyle = visual.outline || '#ffffff';
      this.trail.forEach((point, index) => {
        if (index < 2 || index >= this.trail.length - 2 || index % 4 !== 1 || point.teleportBreak || this.trail[index + 1]?.teleportBreak) return;
        const previous = this.trail[index - 1];
        const following = this.trail[index + 1];
        const dx = following.x - previous.x;
        const dy = following.y - previous.y;
        const magnitude = Math.max(1, Math.hypot(dx, dy));
        const tangent = { x: dx / magnitude, y: dy / magnitude };
        const normal = { x: -tangent.y, y: tangent.x };
        const x = this.offsetX + (point.x + 0.5) * this.cell;
        const y = this.offsetY + (point.y + 0.5) * this.cell;
        for (const sign of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(x - tangent.x * this.cell * 0.28, y - tangent.y * this.cell * 0.28);
          ctx.lineTo(x + normal.x * sign * this.cell * 0.22, y + normal.y * sign * this.cell * 0.22);
          ctx.lineTo(x - tangent.x * this.cell * 0.02, y - tangent.y * this.cell * 0.02);
          ctx.closePath();
          ctx.fill();
        }
      });
    }
    if (visual.spikes) {
      ctx.fillStyle = visual.outline || '#fff';
      this.trail.forEach((point, index) => {
        if (
          index % 6 !== 2 ||
          index === 0 ||
          index === this.trail.length - 1 ||
          point.teleportBreak ||
          this.trail[index + 1]?.teleportBreak
        ) return;
        const previous = this.trail[index - 1];
        const following = this.trail[index + 1];
        const dx = following.x - previous.x;
        const dy = following.y - previous.y;
        const magnitude = Math.max(1, Math.hypot(dx, dy));
        const tangent = { x: dx / magnitude, y: dy / magnitude };
        const spikeSide = index % 12 === 2 ? 1 : -1;
        const normal = { x: -tangent.y * spikeSide, y: tangent.x * spikeSide };
        const x = this.offsetX + (point.x + 0.5) * this.cell;
        const y = this.offsetY + (point.y + 0.5) * this.cell;
        ctx.beginPath();
        ctx.moveTo(x + normal.x * this.cell * 0.34, y + normal.y * this.cell * 0.34);
        ctx.lineTo(x - tangent.x * this.cell * 0.13, y - tangent.y * this.cell * 0.13);
        ctx.lineTo(x + tangent.x * this.cell * 0.13, y + tangent.y * this.cell * 0.13);
        ctx.fill();
      });
    }
    if (visual.aura) {
      ctx.strokeStyle = visual.glow || visual.outline || '#ffffff';
      ctx.lineWidth = Math.max(1, this.cell * 0.08);
      ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.arc(hx, hy, this.cell * 0.58, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (visual.orbitalGems) {
      const gemColors = [visual.glow || '#ffffff', '#ffffff', visual.outline || '#fbbf24'];
      gemColors.forEach((color, index) => {
        const angle = performance.now() * 0.002 + index * (Math.PI * 2 / gemColors.length);
        const gx = hx + Math.cos(angle) * this.cell * 0.52;
        const gy = hy + Math.sin(angle) * this.cell * 0.52;
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(gx, gy, this.cell * 0.075, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = visual.outline || '#ffffff';
        ctx.lineWidth = Math.max(1, this.cell * 0.04);
        ctx.stroke();
      });
    }
    if (visual.crown) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(hx - this.direction.x * this.cell * 0.1 + side.x * this.cell * 0.34, hy - this.direction.y * this.cell * 0.1 + side.y * this.cell * 0.34);
      ctx.lineTo(hx + this.direction.x * this.cell * 0.32, hy + this.direction.y * this.cell * 0.32);
      ctx.lineTo(hx - this.direction.x * this.cell * 0.1 - side.x * this.cell * 0.34, hy - this.direction.y * this.cell * 0.1 - side.y * this.cell * 0.34);
      ctx.lineTo(hx - this.direction.x * this.cell * 0.36, hy - this.direction.y * this.cell * 0.36);
      ctx.fill();
    }
    drawSnakeEyes(ctx, {
      headX: hx,
      headY: hy,
      forwardX: this.direction.x,
      forwardY: this.direction.y,
      cell: this.cell,
      visual,
    });
    if (visual.tongue) {
      const tx = hx + this.direction.x * this.cell * 0.62;
      const ty = hy + this.direction.y * this.cell * 0.62;
      ctx.strokeStyle = '#ef233c'; ctx.lineWidth = Math.max(1, this.cell * 0.08); ctx.beginPath();
      ctx.moveTo(hx + this.direction.x * this.cell * 0.38, hy + this.direction.y * this.cell * 0.38); ctx.lineTo(tx, ty); ctx.stroke();
    }
    if (visual.horns || visual.fangs) {
      ctx.strokeStyle = visual.horns ? '#f4e8c8' : '#fff'; ctx.lineWidth = Math.max(1, this.cell * 0.1);
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(hx + side.x * sign * this.cell * 0.24, hy + side.y * sign * this.cell * 0.24);
        ctx.lineTo(hx - this.direction.x * this.cell * 0.26 + side.x * sign * this.cell * 0.4, hy - this.direction.y * this.cell * 0.26 + side.y * sign * this.cell * 0.4);
        ctx.stroke();
      }
    }
    if (visual.fishTail || visual.splitTail || visual.cometTail || visual.tailBlade) {
      const tail = this.trail[0];
      const nextTail = this.trail[1] || tail;
      const tailDx = nextTail.teleportBreak ? nextTail.teleportDirection?.x || 1 : nextTail.x - tail.x;
      const tailDy = nextTail.teleportBreak ? nextTail.teleportDirection?.y || 0 : nextTail.y - tail.y;
      const tailMagnitude = Math.max(1, Math.hypot(tailDx, tailDy));
      const tailDirection = { x: tailDx / tailMagnitude, y: tailDy / tailMagnitude };
      const tailSide = { x: -tailDirection.y, y: tailDirection.x };
      const x = this.offsetX + (tail.x + 0.5) * this.cell;
      const y = this.offsetY + (tail.y + 0.5) * this.cell;
      ctx.fillStyle = visual.cometTail ? '#fff' : paint;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x - tailDirection.x * this.cell * 0.55 + tailSide.x * this.cell * 0.35, y - tailDirection.y * this.cell * 0.55 + tailSide.y * this.cell * 0.35);
      ctx.lineTo(x - tailDirection.x * this.cell * 0.35, y - tailDirection.y * this.cell * 0.35);
      ctx.lineTo(x - tailDirection.x * this.cell * 0.55 - tailSide.x * this.cell * 0.35, y - tailDirection.y * this.cell * 0.55 - tailSide.y * this.cell * 0.35);
      ctx.fill();
      if (visual.tailBlade) {
        ctx.strokeStyle = visual.outline || '#ffffff';
        ctx.lineWidth = Math.max(1, this.cell * 0.08);
        ctx.beginPath();
        ctx.moveTo(x - tailDirection.x * this.cell * 0.58, y - tailDirection.y * this.cell * 0.58);
        ctx.lineTo(x - tailDirection.x * this.cell * 0.9, y - tailDirection.y * this.cell * 0.9);
        ctx.stroke();
      }
    }
  }

  traceTrail(ctx) {
    this.trail.forEach((point, index) => {
      const x = this.offsetX + (point.x + 0.5) * this.cell;
      const y = this.offsetY + (point.y + 0.5) * this.cell;
      if (index === 0 || point.teleportBreak) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
  }

  drawTeleportMarkers(ctx) {
    if (!this.hasMutation('teleport')) return;
    ctx.save();
    ctx.lineWidth = Math.max(1.5, this.cell * 0.13);
    this.trail.forEach((point, index) => {
      if (!point.teleportBreak || index === 0) return;
      const entry = this.trail[index - 1];
      for (const [portalPoint, color] of [[entry, '#7c3aed'], [point, '#06b6d4']]) {
        const x = this.offsetX + (portalPoint.x + 0.5) * this.cell;
        const y = this.offsetY + (portalPoint.y + 0.5) * this.cell;
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = this.cell * 0.55;
        ctx.beginPath();
        ctx.arc(x, y, this.cell * 0.46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(x, y, this.cell * 0.29, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    });
    ctx.restore();
  }

  draw() {
    const ctx = this.ctx;
    this.drawBackground(ctx);
    const now = performance.now();
    this.drawBonuses(ctx, now);
    if (this.trail.length > 1) {
      const paint = this.createSkinPaint();
      const starRift = this.activeRift?.type === 'star' && this.hasRiftVisuals();
      const moneyRift = this.activeRift?.type === 'money' && this.hasRiftVisuals();
      const visual = getSkinVisual(this.getData().selectedSkin);
      if (starRift || moneyRift || visual.outline) {
        ctx.strokeStyle = starRift ? 'rgba(255,255,255,.4)' : moneyRift ? '#202636' : visual.outline;
        ctx.lineWidth = this.cell * 0.82; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        this.traceTrail(ctx);
        ctx.stroke();
      }
      ctx.strokeStyle = paint; ctx.lineWidth = this.cell * 0.64; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.shadowColor = starRift ? '#ffffff' : visual.glow || 'transparent';
      ctx.shadowBlur = starRift ? this.cell * 1.2 : visual.glow ? this.cell * 0.9 : 0;
      ctx.beginPath();
      this.traceTrail(ctx);
      ctx.stroke(); ctx.shadowBlur = 0;
      this.drawTeleportMarkers(ctx);
      this.drawDecorations(ctx, paint);
      const head = this.trail[this.trail.length - 1];
      const x = this.offsetX + (head.x + 0.5) * this.cell;
      const y = this.offsetY + (head.y + 0.5) * this.cell;
      if (this.shield) {
        ctx.strokeStyle = BONUS_CONFIG.shield.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, this.cell * 0.75, 0, Math.PI * 2); ctx.stroke();
      }
    }
    for (const particle of this.particles) {
      ctx.globalAlpha = Math.max(0, particle.life); ctx.fillStyle = particle.color;
      ctx.beginPath(); ctx.arc(particle.x, particle.y, 2.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  frame = (timestamp) => {
    const delta = Math.min(80, Math.max(0, timestamp - this.lastFrame));
    this.lastFrame = timestamp;
    if (this.running && !this.paused) {
      const freezeBoost = this.isMutationMode()
        && this.riftState !== 'normal'
        && !(this.riftState === 'active' && this.activeRift?.type === 'money');
      if (!freezeBoost) {
        this.startBoostRemainingMs = Math.max(0, this.startBoostRemainingMs - delta);
        if (!this.isSnakeMode()) {
          if (this.riftState === 'normal') this.updateCoinSpawnTimer(delta);
          else this.coinBoostRemainingMs = Math.max(0, this.coinBoostRemainingMs - delta);
        }
      }
      this.updateModeTimers(delta);
      if (this.isMutationMode() && this.riftState !== 'normal') this.updateRift(delta);
      if (this.isMutationMode() && this.riftState !== 'normal' && this.riftState !== 'reward') this.emitUpdate();
      const movable = this.isMutationMode() ? (this.riftState === 'normal' || this.riftState === 'active') : true;
      if (movable) {
        this.accumulator += delta;
        let steps = 0;
        while (this.running && !this.paused && steps < 35) {
          const stepMs = GAME_CONFIG.baseStepMs / Math.max(0.1, this.speed);
          if (this.accumulator < stepMs) break;
          this.move();
          this.accumulator -= stepMs;
          steps += 1;
        }
      } else this.accumulator = 0;
      this.updateParticles(delta / 1_000);
    }
    this.draw();
    requestAnimationFrame(this.frame);
  };
  startLoop() {
    requestAnimationFrame(this.frame);
  }
  emitUpdate() {
    this.onUpdate(this.snapshot);
  }
}
