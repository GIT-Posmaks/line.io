import {
  GAME_CONFIG,
  LEVEL_UPGRADES,
  REWARDED_COINS_CONFIG,
  SNAKE_MODE_CONFIG,
  STORE_CONFIG,
  WEEKLY_REWARDS_CONFIG,
  getLevelUpgradeCost,
  getStoreProduct,
} from './config.js?v=20260724s';
import { applyDocumentLanguage, coinWord, getLanguage, getPreferredLanguage, t } from './data/i18n.js?v=20260724s';
import { getRiftAchievement } from './data/achievements.js?v=20260724s';
import { getAchievementSkins, getSkin, getSkinName } from './data/skins.js?v=20260724s';
import { GameEngine } from './core/game-engine.js?v=20260724s';
import { bindAppEvents } from './input.js?v=20260724s';
import {
  calculateSkillInvestment,
  createDefaultPlayerData,
  loadLocalData,
  normalizePlayerData,
  saveLocalData,
} from './services/storage.js?v=20260724s';
import { YandexService } from './services/yandex.js?v=20260724s';
import {
  WeeklyRewardTimer,
  getWeeklyDrawId,
  isWeeklyLeaderboardFrozen,
} from './services/weekly-rewards.js?v=20260724s';
import { GameUI } from './ui.js?v=20260724s';

export class GameApp {
  constructor() {
    this.ui = new GameUI();
    this.platform = new YandexService();
    this.data = createDefaultPlayerData();
    this.game = null;
    this.currentSkinTab = 'solid';
    this.currentAchievementTab = 'all';
    this.reviveUpgradeQuantity = 1;
    this.panelPausedGame = false;
    this.platformPausedGame = false;
    this.weeklyTimer = null;
    this.weeklyRewardInFlight = false;
    this.weeklyRetryDraws = new Set();
    this.weeklyRetryTimers = new Set();
    this.weeklyNoticeTimer = 0;
    this.rewardedCoinAdInFlight = false;
    this.rewardedCoinsTimer = 0;
    this.currentMode = 'mutations';
    this.lastPlayfieldLayoutKey = '';
  }

  async init() {
    try {
      await this.platform.init();
    } catch (error) {
      console.warn('Yandex SDK initialization failed', error);
    }

    applyDocumentLanguage(getPreferredLanguage(this.platform.portalLanguage));
    this.ui.setLanguageSwitcher(getLanguage());
    this.ui.setProductCatalog(await this.platform.getCatalog(), this.platform.paymentsAvailable);
    const localData = loadLocalData();
    const cloudData = await this.platform.loadCloudData();
    this.data = normalizePlayerData({ ...(localData || {}), ...(cloudData || {}) });
    await this.recoverPurchases();
    this.checkAchievements();

    this.game = new GameEngine({
      root: this.ui.root,
      canvas: this.ui.$('canvas'),
      getData: () => this.data,
      onUpdate: (snapshot) => {
        this.ui.update(this.data, snapshot);
        const layoutKey = `${snapshot.mode}:${snapshot.running}:${snapshot.mutations.length}`;
        if (layoutKey !== this.lastPlayfieldLayoutKey) {
          this.lastPlayfieldLayoutKey = layoutKey;
          requestAnimationFrame(() => this.game?.resize());
        }
      },
      onHit: (snapshot, remainingRevives) => this.handleHit(snapshot, remainingRevives),
      onNotify: (message) => this.ui.notify(message),
      onProgress: ({ save }) => {
        this.checkAchievements();
        this.checkRunAchievements();
        if (save) this.saveData();
      },
      onMutationChoice: (choices) => {
        this.platform.gameplayStop();
        this.ui.showMutationChoices(choices, (id) => this.chooseMutation(id));
      },
      onRiftComplete: (result) => this.handleRiftComplete(result),
      onWin: (snapshot) => this.handleSnakeVictory(snapshot),
    });
    this.platform.bindGameEvents({
      onPause: () => this.handlePlatformPause(),
      onResume: () => this.handlePlatformResume(),
    });

    this.game.setMode(this.currentMode);

    bindAppEvents(this);
    this.ui.renderCoinPacks((coins) => this.buyCoinPack(coins));
    this.ui.renderLevelUpgrades(this.data, (id) => this.buyLevelUpgrade(id));
    this.refreshRewardedCoins();
    this.ui.update(this.data, this.game.snapshot);
    this.ui.updateAchievementBadge(this.data.unseenAchievements.length);
    this.game.startLoop();
    this.platform.loadingReady();
    this.startWeeklyRewards();
    this.weeklyNoticeTimer = setTimeout(() => {
      if (this.game?.snapshot.running) return;
      this.ui.queueAchievement(
        t('Еженедельный турнир', 'Weekly tournament'),
        t(
          'Каждую субботу в 20:30 МСК топ-3 получает 1000, 500 и 250 монет.',
          'Every Saturday at 20:30 Moscow time, the top 3 receive 1000, 500, and 250 coins.',
        ),
      );
    }, 750);
    this.weeklyNoticeTimer?.unref?.();
    window.__lineGameApp = this;
    return this;
  }

  async saveData() {
    saveLocalData(this.data);
    await this.platform.saveCloudData(this.data);
  }

  openModeMenu() {
    this.ui.showModeMenu();
  }

  closeModeMenu() {
    this.ui.hideModeMenu();
  }

  playMode(mode = 'mutations') {
    this.closeModeMenu();
    this.play({ mode });
  }

  setSnakeSpeed(speed) {
    if (!this.game.setSnakeSpeed(speed)) return false;
    this.ui.update(this.data, this.game.snapshot);
    return true;
  }

  handleSnakeVictory() {
    this.platform.gameplayStop();
    this.ui.showSnakeVictory(this.data.snakeVictoryRewardClaimed);
  }

  async claimSnakeVictoryReward() {
    if (!this.game?.snapshot.snakeVictory) return;
    if (!this.data.snakeVictoryRewardClaimed) {
      this.data.snakeVictoryRewardClaimed = true;
      this.data.coins += SNAKE_MODE_CONFIG.victoryRewardCoins;
      this.data.coinsEarned += SNAKE_MODE_CONFIG.victoryRewardCoins;
      this.unlockRiftAchievement('insanity');
      await this.saveData();
    }
    this.game.endRun();
    this.ui.hideSnakeVictory();
    this.ui.showStart();
    this.ui.update(this.data, this.game.snapshot);
  }

  async trackSnakeRewardedAd() {
    if (this.currentMode !== 'snake') return;
    this.data.snakeRewardedAdsWatched += 1;
    this.checkAchievements();
    await this.saveData();
    this.ui.update(this.data, this.game.snapshot);
  }

  checkAchievements() {
    let changed = false;
    const currentScore = this.game?.snapshot.score || 0;
    for (const skin of getAchievementSkins()) {
      if (skin.achievement.custom) continue;
      const value =
        skin.achievement.stat === 'score'
          ? Math.max(this.data.best, currentScore)
          : Number(this.data[skin.achievement.stat] || 0);
      if (value < skin.achievement.target || this.data.ownedSkins.includes(skin.id)) continue;

      this.data.ownedSkins.push(skin.id);
      const condition = getLanguage() === 'ru' ? skin.achievement.text : skin.achievement.textEn;
      this.ui.queueAchievement(
        t('Достижение выполнено', 'Achievement completed'),
        t(
          `${condition}. Открыт скин «${getSkinName(skin.id, getLanguage())}»`,
          `${condition}. Unlocked “${getSkinName(skin.id, getLanguage())}” skin`,
        ),
      );
      changed = true;
    }
    if (changed) {
      this.saveData();
      if (!this.ui.shopPanel.classList.contains('hidden')) this.renderSkins();
    }
    return changed;
  }

  unlockRiftAchievement(id) {
    if (this.data.unlockedAchievements.includes(id)) return false;
    const achievement = getRiftAchievement(id);
    if (!achievement) return false;
    this.data.unlockedAchievements.push(id);
    this.data.unseenAchievements.push(id);
    if (achievement.skinId && !this.data.ownedSkins.includes(achievement.skinId)) {
      this.data.ownedSkins.push(achievement.skinId);
    }
    this.ui.updateAchievementBadge(this.data.unseenAchievements.length);
    const rewardRu = achievement.skinId
      ? `Открыт скин «${getSkinName(achievement.skinId, 'ru')}»`
      : achievement.rewardText || '';
    const rewardEn = achievement.skinId
      ? `Unlocked “${getSkinName(achievement.skinId, 'en')}” skin`
      : achievement.rewardTextEn || '';
    this.ui.queueAchievement(
      t('Новое достижение', 'New achievement'),
      t(
        `${achievement.name}${rewardRu ? `. ${rewardRu}` : ''}`,
        `${achievement.nameEn}${rewardEn ? `. ${rewardEn}` : ''}`,
      ),
    );
    this.saveData();
    return true;
  }

  handleRiftComplete(result) {
    if (!result.success) return;
    if (result.type === 'star') {
      this.data.starRiftsCompletedTotal += 1;
      this.data.bestStarOrbs = Math.max(this.data.bestStarOrbs, result.collected);
      this.unlockRiftAchievement('first_contact');
      if (result.runStats.starRiftsSurvived >= 3) this.unlockRiftAchievement('star_absorption');
    } else {
      this.data.bestMoneyRiftCoins = Math.max(this.data.bestMoneyRiftCoins, result.collected);
      if (result.collected >= 15) this.unlockRiftAchievement('golden_flow');
    }
    this.saveData();
  }

  checkRunAchievements() {
    if (!this.game) return false;
    const snapshot = this.game.snapshot;
    let changed = false;
    if (snapshot.runStats.starOrbsCollected >= 25) changed = this.unlockRiftAchievement('supernova') || changed;
    if (snapshot.mutations.length >= 3 && snapshot.score >= 16_000) changed = this.unlockRiftAchievement('chimera') || changed;
    if (snapshot.runStats.fangsUses >= 3) changed = this.unlockRiftAchievement('fanged') || changed;
    if (snapshot.runStats.teleports >= 10) changed = this.unlockRiftAchievement('portal_master') || changed;
    return changed;
  }

  chooseMutation(id) {
    if (!this.game.chooseMutation(id)) return;
    this.ui.hideMutationChoices();
    this.ui.update(this.data, this.game.snapshot);
    this.platform.gameplayStart();
  }

  openAchievements(tab = this.currentAchievementTab) {
    this.currentAchievementTab = tab;
    this.data.unseenAchievements = [];
    this.ui.updateAchievementBadge(0);
    this.ui.renderAchievements(this.data, tab);
    this.saveData();
    this.openPanel(this.ui.achievementsPanel);
  }

  unlockSkin(id, source) {
    if (this.data.ownedSkins.includes(id)) return false;
    const skin = getSkin(id);
    this.data.ownedSkins.push(skin.id);
    const titles = {
      achievement: t('Достижение выполнено', 'Achievement completed'),
      coins: t('Скин куплен за монеты', 'Skin bought with coins'),
      purchase: t('Покупка получена', 'Purchase received'),
    };
    this.ui.queueAchievement(
      titles[source] || t('Новый скин', 'New skin'),
      t(
        `Открыт скин «${getSkinName(skin.id, getLanguage())}»`,
        `Unlocked “${getSkinName(skin.id, getLanguage())}” skin`,
      ),
    );
    this.saveData();
    return true;
  }

  async recoverPurchases() {
    const purchases = await this.platform.getPurchases();
    for (const purchase of purchases) {
      try {
        await this.applyPurchase(purchase, { restored: true });
      } catch (error) {
        console.warn('Unprocessed purchase recovery failed', error);
      }
    }
    this.data = normalizePlayerData(this.data);
    await this.saveData();
  }

  skinFromLegacyProduct(productId) {
    const match = /^skin_(.+)_(10|20)$/.exec(productId || '');
    if (!match) return null;
    const skin = getSkin(match[1]);
    return skin.id === match[1] ? skin.id : null;
  }

  async applyPurchase(purchase, { restored = false } = {}) {
    const productId = purchase?.productID || purchase?.productId || '';
    const product = getStoreProduct(productId);

    if (product?.consumable === false) {
      if (product.reward === 'noAds') this.data.noAds = true;
      if (product.reward === 'slowBoost') this.data.slowBoost = true;
      await this.saveData();
      return true;
    }

    const legacySkinId = product ? null : this.skinFromLegacyProduct(productId);
    if (!product && !legacySkinId) return false;

    const token = purchase?.purchaseToken;
    if (!token) throw new Error('purchase_token_missing');
    const alreadyProcessed = this.data.processedPurchaseTokens.includes(token);

    if (!alreadyProcessed) {
      if (product?.reward === 'coins') this.data.coins += product.coins;
      if (product?.reward === 'revives') this.data.reviveLevel += product.levels;
      if (legacySkinId && !this.data.ownedSkins.includes(legacySkinId)) {
        this.data.ownedSkins.push(legacySkinId);
        this.ui.queueAchievement(
          restored ? t('Покупка восстановлена', 'Purchase restored') : t('Покупка получена', 'Purchase received'),
          t(
            `Открыт скин «${getSkinName(legacySkinId, getLanguage())}»`,
            `Unlocked “${getSkinName(legacySkinId, getLanguage())}” skin`,
          ),
        );
      }

      this.data.processedPurchaseTokens.push(token);
      this.data = normalizePlayerData(this.data);
      await this.saveData();
    }

    try {
      await this.platform.consumePurchase(token);
    } catch (error) {
      console.warn('Purchase will be consumed on the next launch', error);
    }
    return true;
  }

  async buyProduct(product) {
    this.platform.gameplayStop();
    try {
      const purchase = await this.platform.purchase(product.id);
      const applied = await this.applyPurchase(purchase);
      if (!applied) throw new Error('unknown_product');
      this.ui.update(this.data, this.game.snapshot);
      this.ui.notify(t('Покупка получена', 'Purchase received'));
      return true;
    } catch (error) {
      if (error.message === 'payments_unavailable') {
        this.ui.notify(t('Покупки доступны внутри Яндекс Игр', 'Purchases are available in Yandex Games'));
      } else {
        console.info(error);
        this.ui.notify(t('Покупка не завершена', 'Purchase not completed'));
      }
      return false;
    }
  }

  renderSkins() {
    this.ui.renderSkins(this.data, this.currentSkinTab, {
      onSelect: (id) => this.selectSkin(id),
      onBuy: (id) => this.buySkinWithCoins(id),
    });
  }

  selectSkin(id) {
    this.data.selectedSkin = id;
    this.saveData();
    this.ui.update(this.data, this.game.snapshot);
    this.ui.updateAchievementBadge(this.data.unseenAchievements.length);
    this.renderSkins();
  }

  buySkinWithCoins(id) {
    const skin = getSkin(id);
    if (this.data.coins < skin.coinPrice) {
      this.ui.showCoinsNeeded(skin.coinPrice - this.data.coins);
      return;
    }
    this.data.coins -= skin.coinPrice;
    this.unlockSkin(id, 'coins');
    this.data.selectedSkin = id;
    this.saveData();
    this.ui.update(this.data, this.game.snapshot);
    this.renderSkins();
  }

  buyLevelUpgrade(id) {
    const upgrade = LEVEL_UPGRADES.find((item) => item.id === id);
    if (!upgrade) return;
    const level = Math.min(upgrade.maxLevel, Math.floor(this.data[id] || 0));
    if (level >= upgrade.maxLevel) return;
    const cost = getLevelUpgradeCost(upgrade, level);
    if (this.data.coins < cost) {
      this.ui.showCoinsNeeded(cost - this.data.coins);
      return;
    }

    this.data.coins -= cost;
    this.data[id] = level + 1;
    this.saveData();
    this.ui.update(this.data, this.game.snapshot);
    this.ui.renderLevelUpgrades(this.data, (upgradeId) => this.buyLevelUpgrade(upgradeId));
    this.ui.notify(t(`${upgrade.name}: уровень ${level + 1}`, `${upgrade.nameEn}: level ${level + 1}`));
  }

  openResetSkills() {
    if (!calculateSkillInvestment(this.data)) return;
    this.ui.showResetDetails(this.data);
    this.openPanel(this.ui.$('resetSkillsPanel'));
  }

  resetSkills() {
    const invested = calculateSkillInvestment(this.data);
    if (!invested) {
      this.closePanel(this.ui.$('resetSkillsPanel'));
      return;
    }
    const finalCoins = this.data.coins + invested - GAME_CONFIG.skillResetFee;
    if (finalCoins < 0) {
      this.ui.hidePanel(this.ui.$('resetSkillsPanel'));
      this.ui.showCoinsNeeded(-finalCoins);
      return;
    }

    this.data.coins = finalCoins;
    for (const upgrade of LEVEL_UPGRADES) this.data[upgrade.id] = 0;
    this.saveData();
    this.ui.update(this.data, this.game.snapshot);
    this.ui.renderLevelUpgrades(this.data, (id) => this.buyLevelUpgrade(id));
    this.closePanel(this.ui.$('resetSkillsPanel'));
    this.ui.notify(t('Навыки сброшены', 'Skills reset'));
  }

  async buyCoinPack(amount) {
    const pack = STORE_CONFIG.coinPacks.find((item) => item.coins === amount);
    if (!pack) return;
    await this.buyProduct(pack);
    this.ui.renderLevelUpgrades(this.data, (id) => this.buyLevelUpgrade(id));
    if (!this.ui.shopPanel.classList.contains('hidden')) this.renderSkins();
    if (!this.ui.achievementsPanel.classList.contains('hidden')) this.ui.renderAchievements(this.data, this.currentAchievementTab);
  }

  async buyReviveBundle() {
    const bundle = STORE_CONFIG.reviveBundles[this.reviveUpgradeQuantity - 1];
    if (!bundle) return;
    await this.buyProduct(bundle);
    this.reviveUpgradeQuantity = 1;
    this.reviveUpgradeQuantity = this.ui.renderReviveUpgrade(this.data, this.reviveUpgradeQuantity);
  }

  normalizeRewardedCoinAdCycle(now = this.platform.serverTime()) {
    const cooldownUntil = Math.max(0, Number(this.data.rewardedCoinAdsCooldownUntil) || 0);
    if (!cooldownUntil || now < cooldownUntil) return false;
    this.data.rewardedCoinAdsWatched = 0;
    this.data.rewardedCoinAdsCooldownUntil = 0;
    this.saveData();
    return true;
  }

  refreshRewardedCoins() {
    const now = this.platform.serverTime();
    this.normalizeRewardedCoinAdCycle(now);
    this.ui.renderRewardedCoins(this.data, {
      now,
      available: this.platform.rewardedAvailable,
      busy: this.rewardedCoinAdInFlight || this.platform.adBusy,
    });
  }

  startRewardedCoinsTimer() {
    clearInterval(this.rewardedCoinsTimer);
    this.refreshRewardedCoins();
    this.rewardedCoinsTimer = setInterval(() => {
      if (this.ui.upgradePanel.classList.contains('hidden')) return;
      this.refreshRewardedCoins();
    }, 1_000);
    this.rewardedCoinsTimer?.unref?.();
  }

  async watchRewardedCoinAd() {
    if (this.rewardedCoinAdInFlight || this.platform.adBusy) return;
    const now = this.platform.serverTime();
    this.normalizeRewardedCoinAdCycle(now);
    if (this.data.rewardedCoinAdsCooldownUntil > now) {
      this.refreshRewardedCoins();
      return;
    }
    if (!this.platform.rewardedAvailable) {
      this.ui.notify(t('Реклама доступна внутри Яндекс Игр', 'Ads are available in Yandex Games'));
      this.refreshRewardedCoins();
      return;
    }

    this.rewardedCoinAdInFlight = true;
    this.refreshRewardedCoins();
    try {
      const rewarded = await this.platform.showRewarded();
      if (!rewarded) {
        this.ui.notify(t('Досмотрите рекламу для получения монет', 'Watch the full ad to receive coins'));
        return;
      }

      const watched = Math.min(
        REWARDED_COINS_CONFIG.adsPerCycle,
        Math.max(0, Math.floor(this.data.rewardedCoinAdsWatched || 0)) + 1,
      );
      let reward = REWARDED_COINS_CONFIG.coinsPerAd;
      this.data.rewardedCoinAdsWatched = watched;
      if (watched >= REWARDED_COINS_CONFIG.adsPerCycle) {
        reward += REWARDED_COINS_CONFIG.cycleBonus;
        this.data.rewardedCoinAdsCooldownUntil = this.platform.serverTime() + REWARDED_COINS_CONFIG.cooldownMs;
      }
      this.data.coins += reward;
      this.data.coinsEarned += reward;
      if (this.currentMode === 'snake') this.data.snakeRewardedAdsWatched += 1;
      await this.saveData();
      this.checkAchievements();
      this.ui.update(this.data, this.game.snapshot);
      this.ui.renderLevelUpgrades(this.data, (id) => this.buyLevelUpgrade(id));
      this.ui.notify(
        watched >= REWARDED_COINS_CONFIG.adsPerCycle
          ? t(`+${reward} монет: награда и бонус серии!`, `+${reward} coins: ad reward and streak bonus!`)
          : t(`+${reward} монет за рекламу`, `+${reward} coins for the ad`),
      );
    } finally {
      this.rewardedCoinAdInFlight = false;
      this.refreshRewardedCoins();
    }
  }

  openPanel(panel) {
    this.ui.closeSnakeSpeedMenu();
    if (this.game.snapshot.running && !this.game.snapshot.paused) {
      this.game.pause();
      this.panelPausedGame = true;
      this.ui.setPauseButton(true);
    }
    this.platform.gameplayStop();
    this.ui.showPanel(panel);
  }

  closePanel(panel) {
    this.ui.hidePanel(panel);
    if (panel === this.ui.upgradePanel) {
      clearInterval(this.rewardedCoinsTimer);
      this.rewardedCoinsTimer = 0;
    }
    if (!this.ui.hasOpenPanel() && this.panelPausedGame) {
      this.game.resume();
      this.panelPausedGame = false;
      this.ui.setPauseButton(false);
      this.platform.gameplayStart();
    }
  }

  play({ startBoost = false, mode = this.currentMode } = {}) {
    this.currentMode = mode;
    this.game.play({ startBoost, mode });
    this.ui.hideModeMenu();
    this.ui.hideStart();
    this.ui.hideDeath();
    this.ui.hideSnakeVictory();
    this.ui.hidePause();
    this.ui.closeSnakeSpeedMenu();
    this.ui.hidePause();
    this.ui.closeSnakeSpeedMenu();
    this.ui.setPauseButton(false);
    this.ui.update(this.data, this.game.snapshot);
    this.platform.gameplayStart();
  }

  async startBoostedRun() {
    if (this.platform.adBusy) return;
    const button = this.ui.$('x2PlayBtn');
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    try {
      const rewarded = await this.platform.showRewarded();
      if (!rewarded) {
        this.ui.notify(t('Досмотрите рекламу для бонуса ×2', 'Watch the full ad to activate ×2'));
        return;
      }
      this.play({ startBoost: true, mode: 'mutations' });
      this.ui.notify(t(
        '×2 очки и больше монет на первые 2 минуты',
        '×2 points and more coins for the first 2 minutes',
      ));
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  }

  handleHit(snapshot, remainingRevives) {
    this.platform.gameplayStop();
    this.ui.showDeath(snapshot, remainingRevives);
  }

  async revive() {
    if (this.platform.adBusy) return;
    const button = this.ui.$('reviveBtn');
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    try {
      const rewarded = await this.platform.showRewarded();
      if (!rewarded) {
        this.ui.notify(t('Досмотрите рекламу для возрождения', 'Watch the full ad to revive'));
        return;
      }
      this.game.revive();
      if (this.currentMode === 'snake') {
        this.data.snakeRewardedAdsWatched += 1;
        this.checkAchievements();
        await this.saveData();
      }
      this.ui.hideDeath();
      this.ui.update(this.data, this.game.snapshot);
      this.platform.gameplayStart();
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  }

  async finishRun() {
    const { score } = this.game.snapshot;
    const oldBest = this.data.best;
    this.data.best = Math.max(this.data.best, score);
    if (this.data.best > oldBest && !isWeeklyLeaderboardFrozen(this.platform.serverTime())) {
      await this.platform.submitScore(this.data.best);
    }
    await this.saveData();
    this.ui.hideDeath();
    this.ui.hideSnakeVictory();
    this.ui.hidePause();
    this.ui.closeSnakeSpeedMenu();
    await this.platform.showInterstitial(this.data.noAds);
    this.game.endRun();
    this.ui.showStart();
    this.ui.update(this.data, this.game.snapshot);
  }

  togglePause() {
    if (!this.game?.snapshot.running) return;
    if (this.game.snapshot.paused) {
      this.resumeRun();
      return;
    }
    if (!this.game.pause()) return;
    this.ui.setPauseButton(true);
    this.ui.showPause();
    this.platform.gameplayStop();
  }

  resumeRun() {
    if (!this.game?.snapshot.running) return false;
    if (!this.game.snapshot.paused) {
      this.ui.hidePause();
      return false;
    }
    if (!this.game.resume()) return false;
    this.ui.hidePause();
    this.ui.setPauseButton(false);
    this.platform.gameplayStart();
    return true;
  }

  restartRun() {
    if (!this.game?.snapshot.running) return false;
    this.game.play({ mode: this.currentMode });
    this.ui.hidePause();
    this.ui.hideDeath();
    this.ui.hideSnakeVictory();
    this.ui.closeSnakeSpeedMenu();
    this.ui.setPauseButton(false);
    this.ui.update(this.data, this.game.snapshot);
    this.platform.gameplayStart();
    return true;
  }

  async exitRun() {
    if (!this.game?.snapshot.running) return false;
    this.ui.hidePause();
    await this.finishRun();
    return true;
  }

  handlePlatformPause() {
    if (!this.game?.snapshot.running || this.game.snapshot.paused) return;
    if (!this.game.pause()) return;
    this.platformPausedGame = true;
    this.ui.setPauseButton(true);
    this.platform.gameplayStop();
  }

  handlePlatformResume() {
    if (!this.platformPausedGame || this.ui.hasOpenPanel()) return;
    if (!this.game.resume()) return;
    this.platformPausedGame = false;
    this.ui.setPauseButton(false);
    this.platform.gameplayStart();
  }

  async loadLeaders() {
    this.openPanel(this.ui.leadersPanel);
    this.ui.showLeaderboardLoading();
    if (!this.platform.leaderboardsAvailable) {
      this.ui.showLeaderboardUnavailable();
      return;
    }
    try {
      if (
        this.platform.isAuthorized() &&
        this.data.best > 0 &&
        !isWeeklyLeaderboardFrozen(this.platform.serverTime())
      ) {
        await this.platform.submitScore(this.data.best);
      }
      const response = await this.platform.loadLeaderboard();
      this.ui.showLeaderboard(response?.entries || [], {
        authorized: this.platform.isAuthorized(),
        onAuthorize: () => this.authorizeLeaderboard(),
      });
    } catch {
      this.ui.showLeaderboardError();
    }
  }

  async authorizeLeaderboard() {
    try {
      const authorized = await this.platform.authorize();
      if (!authorized) {
        this.ui.notify(t('Вход не выполнен', 'Sign-in was not completed'));
        return;
      }
      await this.loadLeaders();
    } catch {
      this.ui.notify(t('Вход не выполнен', 'Sign-in was not completed'));
    }
  }

  changeLanguage(language) {
    applyDocumentLanguage(language, true);
    this.ui.setLanguageSwitcher(getLanguage());
    this.ui.renderCoinPacks((coins) => this.buyCoinPack(coins));
    this.ui.renderLevelUpgrades(this.data, (id) => this.buyLevelUpgrade(id));
    this.ui.update(this.data, this.game.snapshot);
    if (!this.ui.shopPanel.classList.contains('hidden')) this.renderSkins();
    if (!this.ui.achievementsPanel.classList.contains('hidden')) this.ui.renderAchievements(this.data, this.currentAchievementTab);
    if (!this.ui.upgradePanel.classList.contains('hidden')) {
      this.reviveUpgradeQuantity = this.ui.renderReviveUpgrade(this.data, this.reviveUpgradeQuantity);
      this.refreshRewardedCoins();
    }
    this.weeklyTimer?.refresh();
  }

  openUpgrades() {
    this.reviveUpgradeQuantity = 1;
    this.reviveUpgradeQuantity = this.ui.renderReviveUpgrade(this.data, this.reviveUpgradeQuantity);
    this.ui.renderLevelUpgrades(this.data, (id) => this.buyLevelUpgrade(id));
    this.openPanel(this.ui.upgradePanel);
    this.startRewardedCoinsTimer();
  }

  startWeeklyRewards() {
    this.weeklyTimer?.stop();
    this.weeklyTimer = new WeeklyRewardTimer({
      getNow: () => this.platform.serverTime(),
      onTick: ({ now, nextDrawAt }) => this.ui.setWeeklyCountdown(nextDrawAt - now),
      onDraw: (drawAt) => this.handleWeeklyDraw(drawAt),
    });
    this.weeklyTimer.start();
  }

  scheduleWeeklyRewardRetry(drawAt) {
    const drawId = getWeeklyDrawId(drawAt);
    if (this.weeklyRetryDraws.has(drawId)) return;
    const elapsed = this.platform.serverTime() - drawAt;
    if (elapsed < 0 || elapsed >= WEEKLY_REWARDS_CONFIG.claimWindowMs) return;

    this.weeklyRetryDraws.add(drawId);
    const timer = setTimeout(() => {
      this.weeklyRetryTimers.delete(timer);
      this.weeklyRetryDraws.delete(drawId);
      this.handleWeeklyDraw(drawAt);
    }, 30_000);
    timer?.unref?.();
    this.weeklyRetryTimers.add(timer);
  }

  async handleWeeklyDraw(drawAt) {
    const drawId = getWeeklyDrawId(drawAt);
    if (this.weeklyRewardInFlight || this.data.weeklyRewardClaims.includes(drawId)) return;

    if (!this.platform.ready || !this.platform.leaderboardsAvailable) {
      this.ui.queueAchievement(
        t('Еженедельный розыгрыш', 'Weekly draw'),
        t(
          'Недельные награды доступны внутри Яндекс Игр.',
          'Weekly rewards are available inside Yandex Games.',
        ),
      );
      return;
    }

    if (!this.platform.isAuthorized()) {
      this.ui.queueAchievement(
        t('Розыгрыш завершён', 'Draw completed'),
        t(
          'Для получения награды нужно войти в Яндекс до окончания таймера.',
          'Sign in to Yandex before the timer ends to receive a reward.',
        ),
      );
      return;
    }

    this.weeklyRewardInFlight = true;
    try {
      const playerId = this.platform.getPlayerId();
      if (!playerId) throw new Error('player_id_unavailable');
      const response = await this.platform.loadLeaderboard();
      const winners = (response?.entries || []).filter((entry) => {
        const rank = Math.floor(Number(entry.rank));
        return rank >= 0 && rank < WEEKLY_REWARDS_CONFIG.prizes.length;
      });
      const playerEntry = winners.find((entry) => this.platform.getEntryPlayerId(entry) === playerId);

      if (!playerEntry) {
        this.ui.queueAchievement(
          t('Итоги недели', 'Weekly results'),
          t(
            'В этот раз вы не вошли в топ-3. Новый розыгрыш уже начался!',
            'You did not reach the top 3 this time. A new weekly draw has started!',
          ),
        );
        return;
      }

      const rank = Math.floor(Number(playerEntry.rank));
      const reward = WEEKLY_REWARDS_CONFIG.prizes[rank];
      const rewardSkinId = WEEKLY_REWARDS_CONFIG.skinRewards?.[rank] || null;
      if (!Number.isFinite(reward) || this.data.weeklyRewardClaims.includes(drawId)) return;

      this.data.coins += reward;
      const weeklyStatByRank = ['weeklyGoldWins', 'weeklySilverWins', 'weeklyBronzeWins'];
      const weeklyAchievementByRank = ['weekly_top_1', 'weekly_top_2', 'weekly_top_3'];
      const weeklyStat = weeklyStatByRank[rank] || null;
      if (weeklyStat) this.data[weeklyStat] = Math.max(0, Number(this.data[weeklyStat]) || 0) + 1;
      if (rewardSkinId && !this.data.ownedSkins.includes(rewardSkinId)) this.data.ownedSkins.push(rewardSkinId);
      this.data.weeklyRewardClaims.push(drawId);
      this.data = normalizePlayerData(this.data);
      this.checkAchievements();
      const unlockedWeeklyAchievement = this.unlockRiftAchievement(weeklyAchievementByRank[rank]);
      await this.saveData();
      this.ui.update(this.data, this.game.snapshot);
      const skinRewardText = rewardSkinId
        ? t(` и скин «${getSkinName(rewardSkinId, 'ru')}»`, ` and the "${getSkinName(rewardSkinId, 'en')}" skin`)
        : '';
      this.ui.queueAchievement(
        t('Еженедельная награда', 'Weekly reward'),
        t(
          `${rank + 1}-е место: +${reward} монет${skinRewardText}!`,
          `Place ${rank + 1}: +${reward} coins${skinRewardText}!`,
        ),
      );
      if (unlockedWeeklyAchievement) this.ui.updateAchievementBadge(this.data.unseenAchievements.length);
    } catch (error) {
      console.warn('Weekly reward check failed', error);
      this.scheduleWeeklyRewardRetry(drawAt);
    } finally {
      this.weeklyRewardInFlight = false;
    }
  }

  destroy() {
    this.weeklyTimer?.stop();
    clearTimeout(this.weeklyNoticeTimer);
    clearInterval(this.rewardedCoinsTimer);
    for (const timer of this.weeklyRetryTimers) clearTimeout(timer);
    this.weeklyRetryTimers.clear();
    this.weeklyRetryDraws.clear();
    this.platform.unbindGameEvents();
    this.ui.destroy();
  }

}

export const bootstrap = async () => {
  const app = new GameApp();
  return app.init();
};

if (typeof window !== 'undefined' && !window.__LINE_GAME_DISABLE_AUTOBOOT__) {
  bootstrap().catch((error) => console.error('Game bootstrap failed', error));
}
