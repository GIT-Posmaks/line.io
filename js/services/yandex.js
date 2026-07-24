import { GAME_CONFIG, WEEKLY_REWARDS_CONFIG } from '../config.js?v=20260724s';

export class YandexService {
  constructor() {
    this.sdk = null;
    this.player = null;
    this.payments = null;
    this.ready = false;
    this.adBusy = false;
    this.completedRuns = 0;
    this.gameEventCleanup = [];
  }

  async init() {
    if (!window.YaGames) return false;
    this.sdk = await window.YaGames.init();
    this.ready = true;
    try {
      this.player = await this.sdk.getPlayer();
    } catch {
      this.player = null;
    }
    try {
      this.payments = await this.sdk.getPayments();
    } catch {
      this.payments = this.sdk.payments || null;
    }
    return true;
  }

  get portalLanguage() {
    return this.sdk?.environment?.i18n?.lang || 'ru';
  }

  get paymentsAvailable() {
    return Boolean(this.payments);
  }

  get leaderboardsAvailable() {
    return Boolean(this.sdk?.leaderboards);
  }

  get rewardedAvailable() {
    return Boolean(this.ready && this.sdk?.adv?.showRewardedVideo);
  }

  isAuthorized() {
    try {
      return Boolean(this.player?.isAuthorized?.());
    } catch {
      return false;
    }
  }

  serverTime() {
    try {
      const timestamp = Number(this.sdk?.serverTime?.());
      return Number.isFinite(timestamp) ? timestamp : Date.now();
    } catch {
      return Date.now();
    }
  }

  getPlayerId() {
    try {
      return String(this.player?.getUniqueID?.() || '');
    } catch {
      return '';
    }
  }

  getEntryPlayerId(entry) {
    try {
      return String(entry?.player?.getUniqueID?.() || entry?.player?.uniqueID || entry?.player?.id || '');
    } catch {
      return '';
    }
  }

  async authorize() {
    if (!this.sdk?.auth?.openAuthDialog) return false;
    if (this.isAuthorized()) return true;
    await this.sdk.auth.openAuthDialog();
    this.player = await this.sdk.getPlayer();
    return this.isAuthorized();
  }

  async loadCloudData() {
    if (!this.player?.getData) return null;
    try {
      const cloud = await this.player.getData(['lineData']);
      return cloud?.lineData || null;
    } catch {
      return null;
    }
  }

  async saveCloudData(data) {
    if (!this.player?.setData) return;
    try {
      await this.player.setData({ lineData: data }, true);
    } catch {
      // Local storage remains the fallback.
    }
  }

  loadingReady() {
    try {
      this.sdk?.features?.LoadingAPI?.ready();
    } catch {
      // Older SDK mocks may not expose LoadingAPI.
    }
  }

  bindGameEvents({ onPause, onResume }) {
    this.unbindGameEvents();
    if (!this.sdk?.on) return;
    for (const [eventName, listener] of [
      ['game_api_pause', onPause],
      ['game_api_resume', onResume],
    ]) {
      if (typeof listener !== 'function') continue;
      try {
        const unsubscribe = this.sdk.on(eventName, listener);
        if (typeof unsubscribe === 'function') this.gameEventCleanup.push(unsubscribe);
      } catch {
        // Older SDK versions can omit platform lifecycle events.
      }
    }
  }

  unbindGameEvents() {
    for (const unsubscribe of this.gameEventCleanup.splice(0)) {
      try {
        unsubscribe();
      } catch {
        // Cleanup must not block closing the game.
      }
    }
  }

  gameplayStart() {
    if (!this.ready || this.adBusy) return;
    try {
      this.sdk?.features?.GameplayAPI?.start();
    } catch {
      // Gameplay markup is optional in older SDK versions.
    }
  }

  gameplayStop() {
    if (!this.ready) return;
    try {
      this.sdk?.features?.GameplayAPI?.stop();
    } catch {
      // Gameplay markup is optional in older SDK versions.
    }
  }

  async getPurchases() {
    if (!this.payments) return [];
    try {
      return await this.payments.getPurchases();
    } catch {
      return [];
    }
  }

  async getCatalog() {
    if (!this.payments?.getCatalog) return [];
    try {
      return await this.payments.getCatalog();
    } catch {
      return [];
    }
  }

  async purchase(productId) {
    if (!this.ready || !this.payments) throw new Error('payments_unavailable');
    return this.payments.purchase({ id: productId });
  }

  async consumePurchase(token) {
    if (!token || !this.payments) return;
    await this.payments.consumePurchase(token);
  }

  async showRewarded() {
    if (!this.rewardedAvailable || this.adBusy) return false;
    this.adBusy = true;
    this.gameplayStop();

    return new Promise((resolve) => {
      let rewarded = false;
      let closed = false;
      let timeoutId = 0;
      const finish = () => {
        if (closed) return;
        closed = true;
        clearTimeout(timeoutId);
        this.adBusy = false;
        resolve(rewarded);
      };

      timeoutId = setTimeout(finish, GAME_CONFIG.adTimeoutMs);
      try {
        this.sdk.adv.showRewardedVideo({
          callbacks: {
            onRewarded: () => {
              rewarded = true;
            },
            onClose: finish,
            onError: finish,
          },
        });
      } catch {
        finish();
      }
    });
  }

  async showInterstitial(disabled) {
    this.completedRuns += 1;
    const shouldShow =
      !disabled &&
      this.completedRuns % GAME_CONFIG.interstitialEveryRuns === 0 &&
      this.ready &&
      this.sdk?.adv;
    if (!shouldShow) return;

    this.adBusy = true;
    this.gameplayStop();
    await new Promise((resolve) => {
      let closed = false;
      let timeoutId = 0;
      const finish = () => {
        if (closed) return;
        closed = true;
        clearTimeout(timeoutId);
        this.adBusy = false;
        resolve();
      };
      timeoutId = setTimeout(finish, GAME_CONFIG.adTimeoutMs);
      try {
        this.sdk.adv.showFullscreenAdv({ callbacks: { onClose: finish, onError: finish } });
      } catch {
        finish();
      }
    });
  }

  async submitScore(score) {
    if (!this.leaderboardsAvailable) return { submitted: false, reason: 'unavailable' };
    if (!this.isAuthorized()) return { submitted: false, reason: 'authorization' };
    try {
      const available = await this.sdk.isAvailableMethod?.('leaderboards.setScore');
      if (available === false) return { submitted: false, reason: 'unavailable' };
      await this.sdk.leaderboards.setScore(GAME_CONFIG.leaderboardName, Math.floor(score));
      return { submitted: true };
    } catch {
      return { submitted: false, reason: 'error' };
    }
  }

  async loadLeaderboard() {
    if (!this.leaderboardsAvailable) return null;
    return this.sdk.leaderboards.getEntries(GAME_CONFIG.leaderboardName, {
      quantityTop: WEEKLY_REWARDS_CONFIG.leaderboardSize,
    });
  }
}
