import { DEFAULT_PLAYER_DATA, GAME_CONFIG, LEVEL_UPGRADES, WEEKLY_REWARDS_CONFIG, getLevelUpgradeInvestment } from '../config.js?v=20260724s';
import { RIFT_ACHIEVEMENTS } from '../data/achievements.js?v=20260724s';
import { SKINS } from '../data/skins.js?v=20260724s';

const VALID_SKIN_IDS = new Set(SKINS.map((skin) => skin.id));
const NUMERIC_FIELDS = Object.freeze([
  'coins',
  'coinsEarned',
  'totalRevivesUsed',
  'maxSpeed',
  'reviveLevel',
  'startSpeedLevel',
  'speedControlLevel',
  'earlyControlLevel',
  'magnetLevel',
  'best',
  'starRiftsCompletedTotal',
  'bestStarOrbs',
  'bestMoneyRiftCoins',
  'rewardedCoinAdsWatched',
  'rewardedCoinAdsCooldownUntil',
  'snakeApplesCollectedTotal',
  'snakeGoldenApplesCollectedTotal',
  'snakeRewardedAdsWatched',
  'weeklyGoldWins',
  'weeklySilverWins',
  'weeklyBronzeWins',
]);

export const createDefaultPlayerData = () => ({
  ...DEFAULT_PLAYER_DATA,
  ownedSkins: [...DEFAULT_PLAYER_DATA.ownedSkins],
  processedPurchaseTokens: [...DEFAULT_PLAYER_DATA.processedPurchaseTokens],
  weeklyRewardClaims: [...DEFAULT_PLAYER_DATA.weeklyRewardClaims],
  unlockedAchievements: [...DEFAULT_PLAYER_DATA.unlockedAchievements],
  unseenAchievements: [...DEFAULT_PLAYER_DATA.unseenAchievements],
});

export const normalizePlayerData = (rawData = {}) => {
  const data = { ...createDefaultPlayerData(), ...rawData };
  for (const runtimeField of [
    'mutations',
    'selectedMutations',
    'seenMutationIds',
    'pendingMutationChoices',
    'riftState',
    'activeRift',
    'triggeredRifts',
    'runStats',
  ]) {
    delete data[runtimeField];
  }

  for (const field of NUMERIC_FIELDS) {
    const value = Number(data[field]);
    data[field] = Number.isFinite(value) && value >= 0 ? value : DEFAULT_PLAYER_DATA[field];
  }

  data.noAds = Boolean(data.noAds);
  data.slowBoost = Boolean(data.slowBoost);
  data.snakeVictoryRewardClaimed = Boolean(data.snakeVictoryRewardClaimed);
  data.reviveLevel = Math.min(4, Math.floor(data.reviveLevel));
  data.rewardedCoinAdsWatched = Math.min(4, Math.floor(data.rewardedCoinAdsWatched));
  data.rewardedCoinAdsCooldownUntil = Math.floor(data.rewardedCoinAdsCooldownUntil);

  for (const upgrade of LEVEL_UPGRADES) {
    data[upgrade.id] = Math.min(upgrade.maxLevel, Math.floor(data[upgrade.id] || 0));
  }

  const savedSkins = Array.isArray(data.ownedSkins) ? data.ownedSkins : [];
  data.ownedSkins = [...new Set(['blue', ...savedSkins.filter((id) => VALID_SKIN_IDS.has(id))])];
  if (!data.ownedSkins.includes(data.selectedSkin)) data.selectedSkin = 'blue';

  const savedTokens = Array.isArray(data.processedPurchaseTokens) ? data.processedPurchaseTokens : [];
  data.processedPurchaseTokens = [...new Set(
    savedTokens
      .filter((token) => typeof token === 'string' && token.length > 0 && token.length <= 256)
      .slice(-GAME_CONFIG.processedPurchaseLimit),
  )];

  const savedClaims = Array.isArray(data.weeklyRewardClaims) ? data.weeklyRewardClaims : [];
  data.weeklyRewardClaims = [...new Set(
    savedClaims
      .filter((drawId) => typeof drawId === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(drawId))
      .slice(-WEEKLY_REWARDS_CONFIG.storedClaimLimit),
  )];

  const validAchievementIds = new Set(RIFT_ACHIEVEMENTS.map(({ id }) => id));
  const unlocked = Array.isArray(data.unlockedAchievements) ? data.unlockedAchievements : [];
  data.unlockedAchievements = [...new Set(unlocked.filter((id) => validAchievementIds.has(id)))];
  const unseen = Array.isArray(data.unseenAchievements) ? data.unseenAchievements : [];
  data.unseenAchievements = [...new Set(unseen.filter((id) => data.unlockedAchievements.includes(id)))];

  return data;
};

export const loadLocalData = () => {
  try {
    return JSON.parse(localStorage.getItem(GAME_CONFIG.storageKey) || 'null');
  } catch {
    return null;
  }
};

export const saveLocalData = (data) => {
  try {
    localStorage.setItem(GAME_CONFIG.storageKey, JSON.stringify(data));
  } catch {
    // The game can continue even when local storage is unavailable.
  }
};

export const calculateSkillInvestment = (data) =>
  LEVEL_UPGRADES.reduce((sum, upgrade) => sum + getLevelUpgradeInvestment(upgrade, data[upgrade.id]), 0);
