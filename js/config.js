export const GAME_CONFIG = Object.freeze({
  buildVersion: '20260724s',
  minLength: 8,
  baseStepMs: 124,
  pickupRadius: 1.7,
  maxCanvasPixels: 8_000_000,
  maxDevicePixelRatio: 2,
  desktopGrid: Object.freeze({ columns: 80, rows: 47 }),
  portraitGrid: Object.freeze({ columns: 34, rows: 64 }),
  portraitRatio: 1.15,
  interstitialEveryRuns: 4,
  adTimeoutMs: 120_000,
  achievementToastMs: 3_200,
  startBoostDurationMs: 120_000,
  startCoinBoostDurationMs: 120_000,
  maxFieldBonuses: 7,
  maxBaseRevives: 4,
  revivesPerLevel: 2,
  skillResetFee: 10,
  leaderboardName: 'bestScore',
  storageKey: 'line_data',
  languageStorageKey: 'line_language',
  processedPurchaseLimit: 100,
});

export const REWARDED_COINS_CONFIG = Object.freeze({
  coinsPerAd: 10,
  adsPerCycle: 4,
  cycleBonus: 100,
  cooldownMs: 24 * 60 * 60 * 1_000,
});

export const WEEKLY_REWARDS_CONFIG = Object.freeze({
  dayOfWeek: 6,
  hour: 20,
  minute: 30,
  moscowUtcOffsetMs: 3 * 60 * 60 * 1_000,
  claimWindowMs: 5 * 60 * 1_000,
  leaderboardSize: 10,
  storedClaimLimit: 60,
  prizes: Object.freeze([1_000, 500, 250]),
  skinRewards: Object.freeze(['weekly_gold', 'weekly_silver', 'weekly_bronze']),
});

export const BONUS_CONFIG = Object.freeze({
  trim: Object.freeze({ color: '#e34f96', initialCount: 2 }),
  slow: Object.freeze({ color: '#279dd8' }),
  shield: Object.freeze({ color: '#e2ad28', initialCount: 1, maxActive: 1 }),
  coin: Object.freeze({ color: '#f2c744', initialCount: 0, maxActive: 1 }),
  apple: Object.freeze({ color: '#f04438', initialCount: 0, maxActive: 4 }),
  goldenApple: Object.freeze({ color: '#f4c430', initialCount: 0, maxActive: 1 }),
  star: Object.freeze({ color: '#ffffff', maxActive: 3 }),
  riftCoin: Object.freeze({ color: '#f4c430', maxActive: 15 }),
});

export const SPAWN_CONFIG = Object.freeze({
  trim: Object.freeze({ first: [20, 30], interval: [45, 65] }),
  coin: Object.freeze({
    normalIntervalMs: Object.freeze([15_000, 40_000]),
    boostedIntervalMs: Object.freeze([5_000, 15_000]),
  }),
  shield: Object.freeze({ first: [80, 120], interval: [150, 220] }),
  slow: Object.freeze({
    first: Object.freeze({ normal: [120, 180], boosted: [70, 115] }),
    interval: Object.freeze({ normal: [280, 420], boosted: [170, 260] }),
  }),
});

export const SNAKE_MODE_CONFIG = Object.freeze({
  gridCellCount: 2_304,
  gridLayouts: Object.freeze([
    Object.freeze({ columns: 72, rows: 32 }),
    Object.freeze({ columns: 64, rows: 36 }),
    Object.freeze({ columns: 48, rows: 48 }),
    Object.freeze({ columns: 36, rows: 64 }),
    Object.freeze({ columns: 32, rows: 72 }),
  ]),
  baseSpeed: 2.4,
  defaultTargetSpeed: 2.4,
  defaultAppleExperience: 15,
  speedTransitionPerSecond: 0.85,
  speedOptions: Object.freeze([
    Object.freeze({ speed: 2, appleExperience: 5 }),
    Object.freeze({ speed: 2.5, appleExperience: 15 }),
    Object.freeze({ speed: 3, appleExperience: 30 }),
  ]),
  initialLength: 4,
  fieldAppleCount: 4,
  appleRespawnDelayMs: 2_000,
  coinEveryApples: 10,
  victoryRewardCoins: 1_000,
  goldenAppleIntervalMs: Object.freeze([30_000, 52_000]),
  goldenAppleGrowth: 10,
  goldenAppleSpeedRewards: Object.freeze([
    Object.freeze({ maxSpeed: 2.24, score: 50 }),
    Object.freeze({ maxSpeed: 2.74, score: 150 }),
    Object.freeze({ maxSpeed: Infinity, score: 300 }),
  ]),
});

export const STORE_CONFIG = Object.freeze({
  noAds: Object.freeze({
    id: 'noAds',
    price: 99,
    priceLabel: '99 ₽',
    consumable: false,
    reward: 'noAds',
  }),
  slowBoost: Object.freeze({
    id: 'slowBoost',
    price: 20,
    priceLabel: '20 ₽',
    consumable: false,
    reward: 'slowBoost',
  }),
  coinPacks: Object.freeze([
    Object.freeze({ id: 'coins100', coins: 100, price: 100, priceLabel: '100 ₽', consumable: true, reward: 'coins' }),
    Object.freeze({ id: 'coins400', coins: 400, price: 200, priceLabel: '200 ₽', consumable: true, reward: 'coins' }),
  ]),
  reviveBundles: Object.freeze([
    Object.freeze({ id: 'revive1', levels: 1, revives: 2, price: 40, priceLabel: '40 ₽', consumable: true, reward: 'revives' }),
    Object.freeze({ id: 'revive2', levels: 2, revives: 4, price: 120, priceLabel: '120 ₽', consumable: true, reward: 'revives' }),
    Object.freeze({ id: 'revive3', levels: 3, revives: 6, price: 280, priceLabel: '280 ₽', consumable: true, reward: 'revives' }),
    Object.freeze({ id: 'revive4', levels: 4, revives: 8, price: 600, priceLabel: '600 ₽', consumable: true, reward: 'revives' }),
  ]),
});

export const STORE_PRODUCTS = Object.freeze([
  STORE_CONFIG.noAds,
  STORE_CONFIG.slowBoost,
  ...STORE_CONFIG.coinPacks,
  ...STORE_CONFIG.reviveBundles,
]);

const STORE_PRODUCT_BY_ID = new Map(STORE_PRODUCTS.map((product) => [product.id, product]));

export const getStoreProduct = (id) => STORE_PRODUCT_BY_ID.get(id) || null;

export const LEVEL_UPGRADES = Object.freeze([
  Object.freeze({
    id: 'startSpeedLevel',
    icon: '»',
    name: 'Ускорение змейки',
    nameEn: 'Snake boost',
    description: 'Начальная скорость +0.10× за уровень (до 2.00×).',
    descriptionEn: 'Starting speed +0.10× per level (up to 2.00×).',
    maxLevel: 10,
    costs: Object.freeze([1, 2, 4, 8, 16, 32, 64, 128, 256, 512]),
  }),
  Object.freeze({
    id: 'speedControlLevel',
    icon: '≋',
    name: 'Меньший рост скорости',
    nameEn: 'Slower speed growth',
    description: 'После порога скорость растёт на 10% медленнее за уровень.',
    descriptionEn: 'Speed grows 10% slower per level after the threshold.',
    maxLevel: 8,
    costs: Object.freeze([1, 4, 16, 64, 128, 236, 472, 512]),
  }),
  Object.freeze({
    id: 'earlyControlLevel',
    icon: '◷',
    name: 'Раннее замедление роста',
    nameEn: 'Earlier speed control',
    description: 'Порог снижается с 4.00× до 2.00×, по 0.20× за уровень.',
    descriptionEn: 'Lowers the threshold from 4.00× to 2.00× by 0.20× per level.',
    maxLevel: 10,
    costs: Object.freeze([1, 2, 4, 8, 16, 32, 64, 128, 256, 512]),
  }),
  Object.freeze({
    id: 'magnetLevel',
    icon: '⌁',
    name: 'Магнит бонусов',
    nameEn: 'Bonus magnet',
    description: 'Увеличивает радиус подбора бонусов.',
    descriptionEn: 'Increases the bonus collection radius.',
    maxLevel: 8,
    costs: Object.freeze([1, 4, 16, 64, 128, 236, 472, 512]),
  }),
]);

const LEVEL_UPGRADE_BY_ID = new Map(LEVEL_UPGRADES.map((upgrade) => [upgrade.id, upgrade]));

export const getLevelUpgradeCost = (upgradeOrId, level) => {
  const upgrade = typeof upgradeOrId === 'string' ? LEVEL_UPGRADE_BY_ID.get(upgradeOrId) : upgradeOrId;
  const safeLevel = Math.max(0, Math.floor(Number(level) || 0));
  if (!upgrade || safeLevel >= upgrade.maxLevel) return null;
  return Number(upgrade.costs?.[safeLevel] ?? Math.pow(2, safeLevel));
};

export const getLevelUpgradeInvestment = (upgradeOrId, level) => {
  const upgrade = typeof upgradeOrId === 'string' ? LEVEL_UPGRADE_BY_ID.get(upgradeOrId) : upgradeOrId;
  if (!upgrade) return 0;
  const safeLevel = Math.min(upgrade.maxLevel, Math.max(0, Math.floor(Number(level) || 0)));
  let total = 0;
  for (let index = 0; index < safeLevel; index += 1) total += getLevelUpgradeCost(upgrade, index) || 0;
  return total;
};

export const DEFAULT_PLAYER_DATA = Object.freeze({
  coins: 0,
  coinsEarned: 0,
  totalRevivesUsed: 0,
  maxSpeed: 1,
  noAds: false,
  slowBoost: false,
  reviveLevel: 0,
  startSpeedLevel: 0,
  speedControlLevel: 0,
  earlyControlLevel: 0,
  magnetLevel: 0,
  ownedSkins: Object.freeze(['blue']),
  selectedSkin: 'blue',
  best: 0,
  processedPurchaseTokens: Object.freeze([]),
  weeklyRewardClaims: Object.freeze([]),
  unlockedAchievements: Object.freeze([]),
  unseenAchievements: Object.freeze([]),
  starRiftsCompletedTotal: 0,
  bestStarOrbs: 0,
  bestMoneyRiftCoins: 0,
  rewardedCoinAdsWatched: 0,
  rewardedCoinAdsCooldownUntil: 0,
  snakeApplesCollectedTotal: 0,
  snakeGoldenApplesCollectedTotal: 0,
  snakeRewardedAdsWatched: 0,
  weeklyGoldWins: 0,
  weeklySilverWins: 0,
  weeklyBronzeWins: 0,
  snakeVictoryRewardClaimed: false,
});

export const SUPPORTED_RUSSIAN_LANGUAGE_PREFIXES = Object.freeze(['ru', 'be', 'kk', 'uk', 'uz']);
