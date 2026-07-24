import {
  GAME_CONFIG,
  LEVEL_UPGRADES,
  REWARDED_COINS_CONFIG,
  STORE_CONFIG,
  WEEKLY_REWARDS_CONFIG,
  getLevelUpgradeCost,
} from './config.js?v=20260724s';
import { RIFT_ACHIEVEMENTS } from './data/achievements.js?v=20260724s';
import { getLanguage, t, coinWord } from './data/i18n.js?v=20260724s';
import { getMutation, getMutationName } from './data/rifts.js?v=20260724s';
import { getAchievementSkins, getShopSkins, getSkinName } from './data/skins.js?v=20260724s';
import { calculateSkillInvestment } from './services/storage.js?v=20260724s';
import { drawSnakeEyes } from './render/eyes.js?v=20260724s';


const parseSkinPaint = (ctx, paint, startX, endX) => {
  if (!paint?.startsWith('linear-gradient')) return paint || '#536bdf';
  const gradient = ctx.createLinearGradient(startX, 0, endX, 0);
  const colors = paint.match(/#[0-9a-fA-F]{6}/g) || ['#536bdf', '#8b5cf6'];
  colors.forEach((color, index) => gradient.addColorStop(index / Math.max(1, colors.length - 1), color));
  return gradient;
};

const drawPreviewStar = (ctx, x, y, radius) => {
  ctx.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const angle = -Math.PI / 2 + point * Math.PI / 5;
    const length = point % 2 === 0 ? radius : radius * 0.42;
    const px = x + Math.cos(angle) * length;
    const py = y + Math.sin(angle) * length;
    if (point === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
};

const drawSkinPreviewCanvas = (canvas, skin) => {
  if (!canvas || !skin) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const width = 250;
  const height = 82;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const visual = skin.visual || {};
  const points = Array.from({ length: 13 }, (_, index) => ({
    x: 25 + index * 16.5,
    y: 43 + Math.sin(index * 0.55) * 4,
  }));
  const head = points.at(-1);
  const tail = points[0];
  const paint = parseSkinPaint(ctx, skin.paint, tail.x, head.x + 16);
  const cell = 22;

  const trace = () => {
    ctx.beginPath();
    points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
  };

  if (visual.aura) {
    ctx.strokeStyle = visual.glow || visual.outline || '#fff';
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 25;
    ctx.lineCap = 'round';
    trace();
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (visual.outline) {
    ctx.strokeStyle = visual.outline;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    trace();
    ctx.stroke();
  }
  ctx.strokeStyle = paint;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = visual.glow || 'transparent';
  ctx.shadowBlur = visual.glow ? 10 : 0;
  trace();
  ctx.stroke();
  ctx.shadowBlur = 0;

  points.forEach((point, index) => {
    if (index === 0 || index === points.length - 1) return;
    if (visual.stars && index % 3 === 1) {
      ctx.fillStyle = '#fff';
      drawPreviewStar(ctx, point.x, point.y, 3.2);
    }
    if (visual.scales && index % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath();
      ctx.moveTo(point.x, point.y - 4);
      ctx.lineTo(point.x + 4, point.y);
      ctx.lineTo(point.x, point.y + 4);
      ctx.lineTo(point.x - 4, point.y);
      ctx.closePath();
      ctx.fill();
    }
    if (visual.rings && index % 3 === 0) {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(point.x, point.y, 4.2, 0, Math.PI * 2); ctx.stroke();
    }
    if (visual.embers && index % 3 === 2) {
      ctx.fillStyle = index % 6 === 2 ? '#ffb000' : '#ff4d00';
      ctx.beginPath(); ctx.arc(point.x, point.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    if (visual.coinDisks && index % 3 === 2) {
      ctx.fillStyle = '#ffd447'; ctx.strokeStyle = '#8a5200'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(point.x, point.y, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    if (visual.armor && index % 3 === 2) {
      ctx.strokeStyle = visual.outline || '#fff'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(point.x, point.y, 5, -0.9, 0.9); ctx.stroke();
    }
    if (visual.chevrons && index % 3 === 2) {
      ctx.fillStyle = visual.outline || '#fff';
      ctx.beginPath(); ctx.moveTo(point.x + 4, point.y); ctx.lineTo(point.x - 3, point.y - 4); ctx.lineTo(point.x - 3, point.y + 4); ctx.closePath(); ctx.fill();
    }
    if (visual.portalNodes && index % 3 === 2) {
      ctx.strokeStyle = index % 6 === 2 ? '#67e8f9' : '#a78bfa'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(point.x, point.y, 5, 0, Math.PI * 2); ctx.stroke();
    }
    if (visual.spotsColor && index % 2 === 0) {
      ctx.fillStyle = visual.spotsColor;
      ctx.beginPath(); ctx.arc(point.x - 2, point.y, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(point.x + 2.5, point.y - 1.5, 1.2, 0, Math.PI * 2); ctx.fill();
    }
    if (visual.bladeScales && index % 2 === 1) {
      ctx.fillStyle = visual.outline || '#fff';
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(point.x - 4, point.y);
        ctx.lineTo(point.x + 1, point.y + sign * 5);
        ctx.lineTo(point.x - 1, point.y);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (visual.spikes && index % 3 === 1) {
      ctx.fillStyle = visual.outline || '#fff';
      ctx.beginPath(); ctx.moveTo(point.x, point.y - 8); ctx.lineTo(point.x - 4, point.y - 3); ctx.lineTo(point.x + 4, point.y - 3); ctx.closePath(); ctx.fill();
    }
  });

  if (visual.fishTail || visual.splitTail || visual.cometTail || visual.tailBlade) {
    ctx.fillStyle = visual.cometTail ? '#fff' : paint;
    ctx.beginPath();
    ctx.moveTo(tail.x + 2, tail.y);
    ctx.lineTo(tail.x - 13, tail.y - 10);
    ctx.lineTo(tail.x - 8, tail.y);
    ctx.lineTo(tail.x - 13, tail.y + 10);
    ctx.closePath();
    ctx.fill();
    if (visual.tailBlade) {
      ctx.strokeStyle = visual.outline || '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tail.x - 13, tail.y); ctx.lineTo(tail.x - 19, tail.y); ctx.stroke();
    }
  }

  if (visual.aura) {
    ctx.strokeStyle = visual.glow || visual.outline || '#fff';
    ctx.lineWidth = 1.8;
    ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.arc(head.x, head.y, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (visual.orbitalGems) {
    ['#ffffff', visual.glow || '#fff', visual.outline || '#fbbf24'].forEach((color, index) => {
      const angle = -1.1 + index * 2.1;
      const gx = head.x + Math.cos(angle) * 12;
      const gy = head.y + Math.sin(angle) * 12;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(gx, gy, 2.2, 0, Math.PI * 2); ctx.fill();
    });
  }
  if (visual.crown) {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(head.x - 6, head.y - 8);
    ctx.lineTo(head.x - 3, head.y - 17);
    ctx.lineTo(head.x + 1, head.y - 10);
    ctx.lineTo(head.x + 6, head.y - 18);
    ctx.lineTo(head.x + 9, head.y - 7);
    ctx.closePath(); ctx.fill();
  }
  if (visual.horns || visual.fangs) {
    ctx.strokeStyle = visual.horns ? '#f4e8c8' : '#fff';
    ctx.lineWidth = 2.4;
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(head.x + 1, head.y + sign * 5);
      ctx.lineTo(head.x - 8, head.y + sign * 11);
      ctx.stroke();
    }
  }
  drawSnakeEyes(ctx, {
    headX: head.x,
    headY: head.y,
    forwardX: 1,
    forwardY: 0,
    cell,
    visual,
  });
  if (visual.tongue) {
    ctx.strokeStyle = '#ef233c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(head.x + 8, head.y); ctx.lineTo(head.x + 18, head.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(head.x + 18, head.y); ctx.lineTo(head.x + 22, head.y - 3); ctx.moveTo(head.x + 18, head.y); ctx.lineTo(head.x + 22, head.y + 3); ctx.stroke();
  }
};

export class GameUI {
  constructor() {
    this.$ = (id) => document.getElementById(id);
    this.root = this.$('game');
    this.startScreen = this.$('startScreen');
    this.deathScreen = this.$('deathScreen');
    this.snakeVictoryScreen = this.$('snakeVictoryScreen');
    this.pauseScreen = this.$('pauseScreen');
    this.shopPanel = this.$('shopPanel');
    this.upgradePanel = this.$('upgradePanel');
    this.leadersPanel = this.$('leadersPanel');
    this.achievementsPanel = this.$('achievementsPanel');
    this.modePanel = this.$('modeSelectPanel');
    this.toast = this.$('toast');
    this.achievementQueue = [];
    this.achievementBusy = false;
    this.toastTimer = 0;
    this.achievementTimer = 0;
    this.productPrices = new Map();
    this.catalogRequired = false;
    this.weeklyCountdownMs = 0;
    this.lastOwnershipKey = '';
    this.lastSelectedSkinKey = '';
    this.lastCoinBalanceKey = '';
    this.lastRiftKey = '';
    this.lastMutationHudKey = '';
  }

  setProductCatalog(products = [], catalogRequired = false) {
    this.catalogRequired = catalogRequired;
    this.productPrices.clear();
    this.lastOwnershipKey = '';
    for (const product of products) {
      if (!product?.id) continue;
      let currencyImage = '';
      try {
        currencyImage = product.getPriceCurrencyImage?.('small') || '';
      } catch {
        currencyImage = '';
      }
      this.productPrices.set(product.id, {
        price: product.price || '',
        priceValue: product.priceValue || '',
        currencyCode: product.priceCurrencyCode || '',
        currencyImage,
      });
    }
  }

  setProductPrice(button, product, prefix = '') {
    const portalPrice = this.productPrices.get(product.id);
    button.replaceChildren();
    if (this.catalogRequired && !portalPrice) {
      button.textContent = t('Недоступно', 'Unavailable');
      button.disabled = true;
      return false;
    }
    if (prefix) {
      const prefixNode = document.createElement('span');
      prefixNode.textContent = prefix;
      button.append(prefixNode);
    }
    const priceNode = document.createElement('span');
    priceNode.textContent = portalPrice
      ? portalPrice.currencyImage
        ? portalPrice.priceValue || portalPrice.price
        : portalPrice.price || `${portalPrice.priceValue} ${portalPrice.currencyCode}`.trim()
      : product.priceLabel;
    button.append(priceNode);
    if (portalPrice?.currencyImage) {
      const image = document.createElement('img');
      image.src = portalPrice.currencyImage;
      image.alt = '';
      image.width = 16;
      image.height = 16;
      button.append(image);
    }
    return true;
  }

  setLanguageSwitcher(language) {
    this.root.querySelectorAll('[data-language]').forEach((button) => {
      const selected = button.dataset.language === language;
      button.setAttribute('aria-pressed', String(selected));
    });
  }

  setWeeklyCountdown(milliseconds) {
    this.weeklyCountdownMs = Math.max(0, Number(milliseconds) || 0);
    const totalSeconds = Math.max(0, Math.ceil(this.weeklyCountdownMs / 1_000));
    const days = Math.floor(totalSeconds / 86_400);
    const hours = Math.floor((totalSeconds % 86_400) / 3_600);
    const minutes = Math.floor((totalSeconds % 3_600) / 60);
    const seconds = totalSeconds % 60;
    const clock = [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':');
    const shortClock = [hours, minutes].map((value) => String(value).padStart(2, '0')).join(':');
    const remaining = days
      ? t(`${days}д ${clock}`, `${days}d ${clock}`)
      : clock;
    const fullText = totalSeconds
      ? t(`До розыгрыша: ${remaining}`, `Draw in: ${remaining}`)
      : t('Подведение итогов…', 'Finalizing results…');
    const compactText = totalSeconds
      ? days
        ? t(`${days}д ${shortClock}`, `${days}d ${shortClock}`)
        : shortClock
      : t('Итоги…', 'Results…');
    this.root.querySelectorAll('[data-weekly-timer]').forEach((node) => {
      node.textContent = node.dataset.weeklyTimer === 'compact' ? compactText : fullText;
    });
  }

  notify(text) {
    this.toast.textContent = text;
    this.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.classList.remove('show'), 1_200);
  }

  queueAchievement(title, text) {
    this.achievementQueue.push({ title, text });
    this.showNextAchievement();
  }

  showNextAchievement() {
    if (this.achievementBusy || !this.achievementQueue.length) return;
    const box = this.$('achievementToast');
    const title = this.$('achievementTitle');
    const text = this.$('achievementText');
    if (!box || !title || !text) {
      this.achievementQueue.length = 0;
      this.achievementBusy = false;
      return;
    }

    this.achievementBusy = true;
    const item = this.achievementQueue.shift();
    title.textContent = item.title;
    text.textContent = item.text;
    box.classList.add('show');
    clearTimeout(this.achievementTimer);
    this.achievementTimer = setTimeout(() => {
      if (!box.isConnected) {
        this.achievementQueue.length = 0;
        this.achievementBusy = false;
        return;
      }
      box.classList.remove('show');
      this.achievementTimer = setTimeout(() => {
        this.achievementBusy = false;
        this.showNextAchievement();
      }, 260);
    }, GAME_CONFIG.achievementToastMs);
  }

  destroy() {
    clearTimeout(this.toastTimer);
    clearTimeout(this.achievementTimer);
    this.achievementQueue.length = 0;
    this.achievementBusy = false;
  }

  updateCoinBalances(value) {
    const coins = Math.max(0, Math.floor(Number(value) || 0));
    const coinBalanceKey = `${getLanguage()}:${coins}`;
    if (coinBalanceKey === this.lastCoinBalanceKey) return false;
    this.lastCoinBalanceKey = coinBalanceKey;
    const formattedCoins = coins.toLocaleString(getLanguage() === 'ru' ? 'ru-RU' : 'en-US');
    this.root.querySelectorAll('[data-coin-balance]').forEach((node) => { node.textContent = formattedCoins; });
    return true;
  }

  update(data, snapshot) {
    this.$('score').textContent = snapshot.score;
    this.$('speed').textContent = `${snapshot.speed.toFixed(2)}×`;
    this.$('best').textContent = data.best;
    this.updateCoinBalances(data.coins);
    this.$('shieldChip').classList.toggle('active', snapshot.shield);
    this.$('shieldChip').textContent = snapshot.shield ? '⬡' : '◇';

    const snakeSpeedControl = this.$('snakeSpeedControl');
    const showSnakeSpeed = snapshot.mode === 'snake' && snapshot.running && !snapshot.snakeVictory;
    snakeSpeedControl.classList.toggle('hidden', !showSnakeSpeed);
    this.$('shopBtn').classList.toggle('hidden', showSnakeSpeed);
    this.$('snakeSpeedValue').textContent = `${Number(snapshot.snakeSelectedSpeed ?? snapshot.snakeTargetSpeed ?? snapshot.speed).toFixed(1).replace('.0', '')}×`;
    snakeSpeedControl.querySelectorAll('[data-snake-speed]').forEach((button) => {
      button.classList.toggle('active', Number(button.dataset.snakeSpeed) === snapshot.snakeSelectedSpeed);
    });
    if (!showSnakeSpeed || snapshot.paused) this.closeSnakeSpeedMenu();

    const ownershipKey = `${getLanguage()}:${data.noAds}:${data.slowBoost}:${this.catalogRequired}:${this.productPrices.size}`;
    if (ownershipKey !== this.lastOwnershipKey) {
      this.lastOwnershipKey = ownershipKey;
      const noAdsButton = this.$('noAdsBtn');
      noAdsButton.classList.toggle('owned', data.noAds);
      if (data.noAds) noAdsButton.textContent = t('Куплено', 'Owned');
      else noAdsButton.disabled = !this.setProductPrice(noAdsButton, STORE_CONFIG.noAds);
      if (data.noAds) noAdsButton.disabled = true;

      const slowBoostButton = this.$('slowBoostBtn');
      slowBoostButton.classList.toggle('owned', data.slowBoost);
      if (data.slowBoost) slowBoostButton.textContent = t('Куплено', 'Owned');
      else slowBoostButton.disabled = !this.setProductPrice(slowBoostButton, STORE_CONFIG.slowBoost);
      if (data.slowBoost) slowBoostButton.disabled = true;
    }
    this.$('reviveLevelLabel').textContent = data.reviveLevel;
    const selectedSkinKey = `${getLanguage()}:${data.selectedSkin}`;
    if (selectedSkinKey !== this.lastSelectedSkinKey) {
      this.lastSelectedSkinKey = selectedSkinKey;
      this.$('selectedSkinName').textContent = getSkinName(data.selectedSkin, getLanguage());
    }
    this.updateRift(snapshot);
    this.renderMutationHud(snapshot);
  }

  updateRift(snapshot) {
    const overlay = this.$('riftOverlay');
    if (snapshot.mode && snapshot.mode !== 'mutations') {
      overlay.classList.add('hidden');
      return;
    }
    const riftKey = `${getLanguage()}:${snapshot.riftType}:${snapshot.riftState}:${Math.max(0, Math.ceil(snapshot.riftTimeMs / 1_000))}`;
    if (riftKey === this.lastRiftKey) return;
    this.lastRiftKey = riftKey;
    if (!snapshot.riftType || snapshot.riftState === 'normal' || snapshot.riftState === 'reward' || snapshot.riftState === 'failed') {
      overlay.classList.add('hidden');
      return;
    }
    overlay.classList.remove('hidden', 'money');
    overlay.classList.toggle('money', snapshot.riftType === 'money');
    const showTitle = snapshot.riftState === 'title';
    this.$('riftTitle').textContent = showTitle
      ? snapshot.riftType === 'star'
        ? t('Звёздное событие', 'Star Event')
: t('Золотая лихорадка', 'Gold Rush')
      : '';
    this.$('riftTimer').hidden = snapshot.riftState !== 'active';
    this.$('riftTimer').textContent = `${Math.max(0, Math.ceil(snapshot.riftTimeMs / 1_000))}`;
  }

  renderMutationHud(snapshot) {
    const hud = this.$('mutationHud');
    if (snapshot.mode && snapshot.mode !== 'mutations') {
      hud.innerHTML = '';
      this.lastMutationHudKey = '';
      return;
    }
    const hudKey = `${getLanguage()}:${snapshot.mutations.join(',')}:${Math.max(0, Math.ceil(snapshot.fangsCooldownMs / 1_000))}`;
    if (hudKey === this.lastMutationHudKey) return;
    this.lastMutationHudKey = hudKey;
    hud.innerHTML = snapshot.mutations.map((id) => {
      const item = getMutation(id);
      if (!item) return '';
      const cooldown = id === 'fangs' && snapshot.fangsCooldownMs > 0
        ? ` ${Math.ceil(snapshot.fangsCooldownMs / 1_000)}s`
        : '';
      return `<span class="mutation-chip${cooldown ? ' cooling' : ''}" title="${getLanguage() === 'ru' ? item.description : item.descriptionEn}">
        <span aria-hidden="true">${item.icon}</span><span class="mutation-label">${getMutationName(id, getLanguage())}${cooldown}</span>
      </span>`;
    }).join('');
  }

  showMutationChoices(choices, onChoose) {
    this.$('mutationChoices').innerHTML = choices.map((item) => `<button class="mutation-card" type="button" data-mutation="${item.id}">
      <span class="mutation-icon">${item.icon}</span>
      <strong>${getLanguage() === 'ru' ? item.name : item.nameEn}</strong>
      <p>${getLanguage() === 'ru' ? item.description : item.descriptionEn}</p>
      <span>${t('Выбрать', 'Choose')}</span>
    </button>`).join('');
    this.root.querySelectorAll('[data-mutation]').forEach((button) => {
      button.onclick = () => onChoose(button.dataset.mutation);
    });
    this.$('mutationPanel').classList.remove('hidden');
  }

  hideMutationChoices() {
    this.$('mutationPanel').classList.add('hidden');
  }

  updateAchievementBadge(count) {
    const badge = this.$('achievementBadge');
    badge.hidden = count <= 0;
    badge.textContent = String(count);
  }

  renderAchievements(data, tab = 'all') {
    this.root.querySelectorAll('[data-achievement-tab]').forEach((button) => {
      button.classList.toggle('active', button.dataset.achievementTab === tab);
    });
    const persistent = RIFT_ACHIEVEMENTS
      .filter((item) => tab === 'all' || tab === item.category)
      .map((item) => ({
        ...item,
        unlocked: data.unlockedAchievements.includes(item.id),
        reward: item.skinId
          ? getSkinName(item.skinId, getLanguage())
          : getLanguage() === 'ru'
            ? item.rewardText
            : item.rewardTextEn,
      }));
    const classic = getAchievementSkins()
      .filter((skin) => {
        if (skin.achievement.custom) return false;
        const modeSkin = ['snakeApplesCollectedTotal', 'snakeGoldenApplesCollectedTotal', 'snakeRewardedAdsWatched'].includes(skin.achievement.stat);
        return tab === 'all' || tab === 'skins' || (tab === 'modes' && modeSkin);
      })
      .map((skin) => ({
        id: `skin_${skin.id}`,
        icon: '◆',
        name: getLanguage() === 'ru'
          ? skin.achievement.title || getSkinName(skin.id, getLanguage())
          : skin.achievement.titleEn || getSkinName(skin.id, getLanguage()),
        description: getLanguage() === 'ru' ? skin.achievement.text : skin.achievement.textEn,
        descriptionEn: skin.achievement.textEn,
        unlocked: data.ownedSkins.includes(skin.id),
        reward: getSkinName(skin.id, getLanguage()),
      }));
    const items = [...persistent, ...classic];
    this.$('achievementGrid').innerHTML = items.length
      ? items.map((item) => `<article class="achievement-card ${item.unlocked ? 'unlocked' : 'locked'}">
          <span class="achievement-symbol">${item.unlocked ? item.icon : '◇'}</span>
          <div><strong>${getLanguage() === 'ru' ? item.name : item.nameEn || item.name}</strong>
          <span>${getLanguage() === 'ru' ? item.description : item.descriptionEn}</span>
          <em>${item.unlocked ? t('Выполнено', 'Completed') : t('Награда', 'Reward')}: ${item.reward}</em></div>
        </article>`).join('')
      : `<div class="muted">${t('В этой категории пока нет достижений.', 'No achievements in this category yet.')}</div>`;
  }

  renderCoinPacks(onBuy) {
    this.$('coinPacks').innerHTML = STORE_CONFIG.coinPacks
      .map(
        (pack) => `<article class="coin-pack">
          <strong>● ${pack.coins} ${t('монет', 'coins')}</strong>
          <span>${pack.coins === 100 ? t('Для скинов и прокачки', 'For skins and upgrades') : t('Выгодный большой набор', 'Best value pack')}</span>
          <button type="button" data-coin-pack="${pack.coins}">${pack.priceLabel}</button>
        </article>`,
      )
      .join('');
    this.root.querySelectorAll('[data-coin-pack]').forEach((button) => {
      const coins = Number(button.dataset.coinPack);
      const pack = STORE_CONFIG.coinPacks.find((item) => item.coins === coins);
      if (pack) button.disabled = !this.setProductPrice(button, pack);
      button.onclick = button.disabled ? null : () => onBuy(coins);
    });
  }

  renderRewardedCoins(data, { now, available, busy = false } = {}) {
    const watched = Math.min(
      REWARDED_COINS_CONFIG.adsPerCycle,
      Math.max(0, Math.floor(Number(data.rewardedCoinAdsWatched) || 0)),
    );
    const cooldownUntil = Math.max(0, Number(data.rewardedCoinAdsCooldownUntil) || 0);
    const cooldownRemaining = Math.max(0, cooldownUntil - (Number(now) || Date.now()));
    const coolingDown = cooldownRemaining > 0;
    const progress = watched / REWARDED_COINS_CONFIG.adsPerCycle;
    const progressBar = this.$('rewardedCoinsProgressBar');
    const progressRoot = progressBar?.parentElement;
    if (progressBar) progressBar.style.width = `${Math.round(progress * 100)}%`;
    if (progressRoot) progressRoot.setAttribute('aria-valuenow', String(watched));
    this.$('rewardedCoinsProgressText').textContent = `${watched} / ${REWARDED_COINS_CONFIG.adsPerCycle}`;

    const button = this.$('rewardedCoinsBtn');
    const status = this.$('rewardedCoinsStatus');
    if (coolingDown) {
      const totalSeconds = Math.ceil(cooldownRemaining / 1_000);
      const hours = Math.floor(totalSeconds / 3_600);
      const minutes = Math.floor((totalSeconds % 3_600) / 60);
      const seconds = totalSeconds % 60;
      const timer = [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':');
      button.textContent = t('Бонус уже получен', 'Bonus already claimed');
      status.textContent = t(`Новые просмотры через ${timer}`, `More ads in ${timer}`);
      button.disabled = true;
      return;
    }

    if (!available) {
      button.textContent = t('Доступно в Яндекс Играх', 'Available in Yandex Games');
      status.textContent = t('Rewarded-реклама сейчас недоступна.', 'Rewarded ads are currently unavailable.');
      button.disabled = true;
      return;
    }

    button.textContent = busy
      ? t('Открываем рекламу…', 'Opening ad…')
      : t(`Смотреть рекламу · +${REWARDED_COINS_CONFIG.coinsPerAd} ●`, `Watch ad · +${REWARDED_COINS_CONFIG.coinsPerAd} ●`);
    status.textContent = watched === REWARDED_COINS_CONFIG.adsPerCycle - 1
      ? t(`Следующий просмотр даст ещё +${REWARDED_COINS_CONFIG.cycleBonus} монет`, `The next view also gives +${REWARDED_COINS_CONFIG.cycleBonus} coins`)
      : t(
          `До бонуса: ${REWARDED_COINS_CONFIG.adsPerCycle - watched} просмотр(а)`,
          `${REWARDED_COINS_CONFIG.adsPerCycle - watched} view(s) until the bonus`,
        );
    button.disabled = busy;
  }

  renderSkins(data, tab, { onSelect, onBuy }) {
    const list = getShopSkins(tab);
    const weeklyRanks = Object.freeze({ weekly_gold: 1, weekly_silver: 2, weekly_bronze: 3 });
    this.$('skinGrid').innerHTML = list
      .map((skin) => {
        const owned = data.ownedSkins.includes(skin.id);
        const selected = data.selectedSkin === skin.id;
        const achievement = skin.category === 'achievement';
        const achievementText = achievement
          ? getLanguage() === 'ru'
            ? skin.achievement.text
            : skin.achievement.textEn
          : '';
        const meta = achievement
          ? achievementText
          : skin.starter
            ? t('Стартовый скин', 'Starter skin')
            : t(`${skin.coinPrice} монет`, `${skin.coinPrice} coins`);

        const weeklyRank = weeklyRanks[skin.id] || 0;
        const previewClasses = [skin.visual?.glow ? 'glowing' : '', weeklyRank ? `weekly-skin-card place-${weeklyRank}` : '']
          .filter(Boolean)
          .join(' ');
        const weeklyBadge = weeklyRank
          ? `<span class="weekly-skin-rank">${t(`ТОП ${weeklyRank}`, `TOP ${weeklyRank}`)}</span>`
          : '';
        return `<article class="skin-card ${previewClasses}">
          ${weeklyBadge}
          <div class="skin-preview"><canvas data-skin-preview="${skin.id}" aria-label="${getSkinName(skin.id, getLanguage())}"></canvas></div>
          <h3>${getSkinName(skin.id, getLanguage())}</h3>
          <div class="skin-meta">${meta}</div>
          <div class="skin-actions">
            ${
              owned
                ? `<button class="select" data-select-skin="${skin.id}">${selected ? t('Выбран', 'Selected') : t('Выбрать', 'Select')}</button>`
                : achievement
                  ? `<button disabled style="grid-column:1/-1">${achievementText}</button>`
                  : `<button data-buy-skin="${skin.id}" style="grid-column:1/-1">${skin.coinPrice} ●</button>`
            }
          </div>
        </article>`;
      })
      .join('');

    const skinById = new Map(list.map((skin) => [skin.id, skin]));
    this.root.querySelectorAll('[data-skin-preview]').forEach((canvas) => {
      drawSkinPreviewCanvas(canvas, skinById.get(canvas.dataset.skinPreview));
    });

    this.root.querySelectorAll('[data-select-skin]').forEach((button) => {
      button.onclick = () => onSelect(button.dataset.selectSkin);
    });
    this.root.querySelectorAll('[data-buy-skin]').forEach((button) => {
      button.onclick = () => onBuy(button.dataset.buySkin);
    });
  }

  renderLevelUpgrades(data, onBuy) {
    this.$('levelUpgrades').innerHTML = LEVEL_UPGRADES.map((upgrade) => {
      const level = Math.min(upgrade.maxLevel, Math.floor(data[upgrade.id] || 0));
      const maxed = level >= upgrade.maxLevel;
      const cost = getLevelUpgradeCost(upgrade, level);
      return `<article class="level-card">
        <div class="upgrade-icon">${upgrade.icon}</div>
        <div class="upgrade-copy">
          <strong>${getLanguage() === 'ru' ? upgrade.name : upgrade.nameEn} · ${t('ур.', 'lv.')} ${level}</strong>
          <p>${getLanguage() === 'ru' ? upgrade.description : upgrade.descriptionEn}</p>
        </div>
        <button class="level-buy" data-level-up="${upgrade.id}" ${maxed ? 'disabled' : ''}>
          ${maxed ? t('Макс.', 'Max') : `${cost} ●`}
        </button>
      </article>`;
    }).join('');

    this.root.querySelectorAll('[data-level-up]').forEach((button) => {
      button.onclick = () => onBuy(button.dataset.levelUp);
    });
    this.updateResetSkills(data);
  }

  updateResetSkills(data) {
    const invested = calculateSkillInvestment(data);
    const refund = Math.max(0, invested - GAME_CONFIG.skillResetFee);
    this.$('resetSkillsBtn').disabled = invested === 0;
    this.$('resetSkillsRefund').textContent = t(
      `Возврат: ${refund} ${coinWord(refund)}`,
      `Refund: ${refund} ${refund === 1 ? 'coin' : 'coins'}`,
    );
  }

  showResetDetails(data) {
    const invested = calculateSkillInvestment(data);
    const net = invested - GAME_CONFIG.skillResetFee;
    this.$('resetSkillsDetails').textContent =
      net >= 0
        ? t(
            `Вложено ${invested} монет. Комиссия: ${GAME_CONFIG.skillResetFee}. Вернётся ${net} ${coinWord(net)}.`,
            `Invested: ${invested} coins. Fee: ${GAME_CONFIG.skillResetFee}. You will receive ${net} ${net === 1 ? 'coin' : 'coins'}.`,
          )
        : t(
            `Вложено ${invested} монет. Для комиссии дополнительно спишется ${-net} ${coinWord(-net)}.`,
            `Invested: ${invested} coins. The fee requires ${-net} more ${-net === 1 ? 'coin' : 'coins'} from your balance.`,
          );
  }

  renderReviveUpgrade(data, requestedQuantity) {
    const remainingLevels = Math.max(0, 4 - data.reviveLevel);
    if (remainingLevels === 0) {
      this.$('upgradeCount').textContent = t('Максимум достигнут', 'Maximum reached');
      this.$('buyReviveUpgrade').textContent = t('Все уровни куплены', 'All levels owned');
      this.$('buyReviveUpgrade').disabled = true;
      this.$('upgradePlus').disabled = true;
      this.$('upgradeMinus').disabled = true;
      return 0;
    }

    const quantity = Math.max(1, Math.min(remainingLevels, requestedQuantity));
    const bundle = STORE_CONFIG.reviveBundles[quantity - 1];
    this.$('upgradeCount').textContent = `${quantity} × +${bundle.revives / bundle.levels}`;
    const buyButton = this.$('buyReviveUpgrade');
    buyButton.disabled = !this.setProductPrice(buyButton, bundle, t('Купить за', 'Buy for'));
    this.$('upgradePlus').disabled = quantity >= remainingLevels;
    this.$('upgradeMinus').disabled = quantity <= 1;
    return quantity;
  }

  showCoinsNeeded(missing) {
    this.$('coinsNeededText').textContent = t(
      `Не хватает ${missing} ${coinWord(missing)}. Можно вернуться или пополнить баланс.`,
      `You need ${missing} more ${missing === 1 ? 'coin' : 'coins'}. Go back or top up your balance.`,
    );
    this.showPanel(this.$('coinsNeededPanel'));
  }

  showDeath(snapshot, remainingRevives) {
    this.$('deathScore').textContent = snapshot.score;
    this.$('deathSpeed').textContent = `${snapshot.speed.toFixed(2)}×`;
    this.$('reviveBtn').hidden = remainingRevives <= 0;
    this.$('reviveNote').hidden = remainingRevives <= 0;
    this.$('reviveNote').textContent = t(`Возрождений осталось: ${remainingRevives}`, `Revives left: ${remainingRevives}`);
    this.$('deathText').textContent = remainingRevives
      ? t(
          'Очки и скорость сохранятся. После рекламы линия появится в центре с минимальной длиной.',
          'Score and speed stay. After the ad, the line returns to the center at minimum length.',
        )
      : t('Возрождения закончились.', 'No revives left.');
    this.deathScreen.classList.remove('hidden');
  }

  showSnakeVictory(alreadyClaimed = false) {
    const button = this.$('snakeVictoryRewardBtn');
    button.querySelector('span').textContent = alreadyClaimed
      ? t('На главный экран', 'Back to main menu')
      : t('Получить 1000 монет.', 'Claim 1000 coins.');
    this.snakeVictoryScreen.classList.remove('hidden');
  }

  hideSnakeVictory() {
    this.snakeVictoryScreen.classList.add('hidden');
  }

  showStart() {
    this.startScreen.classList.remove('hidden');
  }

  hideStart() {
    this.startScreen.classList.add('hidden');
  }

  hideDeath() {
    this.deathScreen.classList.add('hidden');
  }

  showPanel(panel) {
    panel.classList.remove('hidden');
  }

  hidePanel(panel) {
    panel.classList.add('hidden');
  }

  hasOpenPanel() {
    return [...document.querySelectorAll('.panel-overlay')].some((panel) => !panel.classList.contains('hidden'));
  }

  showPause() {
    this.closeSnakeSpeedMenu();
    this.pauseScreen.classList.remove('hidden');
  }

  hidePause() {
    this.pauseScreen.classList.add('hidden');
  }

  toggleSnakeSpeedMenu() {
    const options = this.$('snakeSpeedOptions');
    const opening = options.classList.contains('hidden');
    options.classList.toggle('hidden', !opening);
    this.$('snakeSpeedToggle').setAttribute('aria-expanded', String(opening));
  }

  closeSnakeSpeedMenu() {
    this.$('snakeSpeedOptions').classList.add('hidden');
    this.$('snakeSpeedToggle').setAttribute('aria-expanded', 'false');
  }

  setPauseButton(paused) {
    this.$('pauseBtn').textContent = paused ? '▶' : 'Ⅱ';
    this.$('pauseBtn').setAttribute('aria-label', paused ? t('Возобновить', 'Resume') : t('Пауза', 'Pause'));
  }

  showModeMenu() {
    this.modePanel.classList.remove('hidden');
  }

  hideModeMenu() {
    this.modePanel.classList.add('hidden');
  }

  showLeaderboardLoading() {
    const body = this.prepareLeaderboardBody();
    const loading = document.createElement('div');
    loading.className = 'muted';
    loading.textContent = t('Загрузка…', 'Loading…');
    body.append(loading);
  }

  showLeaderboardUnavailable() {
    const body = this.prepareLeaderboardBody();
    const unavailable = document.createElement('div');
    unavailable.className = 'muted';
    unavailable.textContent = t(
      'Онлайн-рейтинг и недельные награды доступны внутри Яндекс Игр.',
      'Online ranking and weekly rewards are available in Yandex Games.',
    );
    body.append(unavailable);
  }

  createWeeklyLeaderboardIntro() {
    const intro = document.createElement('section');
    intro.className = 'weekly-leader-intro';

    const title = document.createElement('strong');
    title.textContent = t(
      'Еженедельные награды топ-3',
      'Weekly top-3 rewards',
    );
    const schedule = document.createElement('span');
    schedule.textContent = t(
      'Итоги каждую субботу в 20:30 МСК. Награду получают авторизованные игроки, оставшиеся в игре до конца таймера.',
      'Results every Saturday at 20:30 Moscow time. Rewards go to signed-in players who stay in the game until the timer ends.',
    );
    const timer = document.createElement('b');
    timer.dataset.weeklyTimer = '';

    const prizes = document.createElement('div');
    prizes.className = 'weekly-prizes';
    const medals = ['🥇', '🥈', '🥉'];
    WEEKLY_REWARDS_CONFIG.prizes.forEach((reward, index) => {
      const prize = document.createElement('span');
      prize.className = `weekly-prize place-${index + 1}`;
      prize.textContent = t(
        `${medals[index]} ${reward} ● + эксклюзивный скин`,
        `${medals[index]} ${reward} ● + exclusive skin`,
      );
      prizes.append(prize);
    });

    intro.append(title, schedule, prizes, timer);
    return intro;
  }

  prepareLeaderboardBody() {
    const body = this.$('leadersBody');
    body.replaceChildren(this.createWeeklyLeaderboardIntro());
    this.setWeeklyCountdown(this.weeklyCountdownMs);
    return body;
  }

  showLeaderboard(entries, { authorized = false, onAuthorize = null } = {}) {
    const body = this.prepareLeaderboardBody();

    if (!authorized && onAuthorize) {
      const notice = document.createElement('div');
      notice.className = 'leader-auth';
      notice.textContent = t(
        'Войдите в Яндекс, чтобы сохранить свой рекорд и увидеть своё место.',
        'Sign in to Yandex to save your best score and see your position.',
      );
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = t('Войти и сохранить рекорд', 'Sign in and save score');
      button.onclick = onAuthorize;
      notice.append(button);
      body.append(notice);
    }

    if (!entries.length) {
      const empty = document.createElement('div');
      empty.className = 'muted';
      empty.textContent = t('Пока нет результатов.', 'No results yet.');
      body.append(empty);
      return;
    }

    for (const entry of entries.slice(0, WEEKLY_REWARDS_CONFIG.leaderboardSize)) {
      const row = document.createElement('div');
      row.className = 'leader-row';
      const rank = document.createElement('b');
      const identity = document.createElement('div');
      identity.className = 'leader-identity';
      const name = document.createElement('span');
      const score = document.createElement('b');
      const rankIndex = Math.max(0, Math.floor(Number(entry.rank) || 0));
      const medal = ['🥇', '🥈', '🥉'][rankIndex];
      if (medal) {
        row.classList.add('top-three', `place-${rankIndex + 1}`);
        rank.className = 'leader-medal';
        rank.textContent = medal;
      } else {
        rank.textContent = String(rankIndex + 1);
      }
      let playerName = '';
      try {
        playerName = entry.player?.getName?.() || entry.player?.publicName || '';
      } catch {
        playerName = '';
      }
      name.textContent = String(playerName || t('Игрок', 'Player'));
      let avatarUrl = '';
      try {
        avatarUrl = String(entry.player?.getAvatarSrc?.('small') || '');
      } catch {
        avatarUrl = '';
      }
      if (/^(https?:)?\/\//i.test(avatarUrl)) {
        const avatar = document.createElement('img');
        avatar.className = 'leader-avatar';
        avatar.src = avatarUrl;
        avatar.alt = '';
        avatar.loading = 'lazy';
        avatar.referrerPolicy = 'no-referrer';
        avatar.onerror = () => avatar.remove();
        identity.append(avatar);
      }
      identity.append(name);
      score.textContent = String(Math.floor(Number(entry.score) || 0));
      row.append(rank, identity, score);
      body.append(row);
    }
  }

  showLeaderboardError() {
    const body = this.prepareLeaderboardBody();
    const error = document.createElement('div');
    error.className = 'muted';
    error.textContent = t(
      'Не удалось загрузить bestScore. Проверьте лидерборд в консоли.',
      'Could not load bestScore. Check the leaderboard in the console.',
    );
    body.append(error);
  }
}
