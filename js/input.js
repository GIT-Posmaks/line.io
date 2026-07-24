import { STORE_CONFIG } from './config.js?v=20260724s';

const KEY_DIRECTIONS = Object.freeze({
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
});

export const bindAppEvents = (app) => {
  const { ui } = app;
  let touchStart = { x: 0, y: 0 };

  ui.$('playBtn').onclick = () => app.openModeMenu();
  ui.$('modeMenuClose').onclick = () => app.closeModeMenu();
  ui.root.querySelectorAll('[data-play-mode]').forEach((button) => {
    if (button.disabled) return;
    button.onclick = () => app.playMode(button.dataset.playMode);
  });
  ui.$('x2PlayBtn').onclick = () => app.startBoostedRun();
  ui.$('reviveBtn').onclick = () => app.revive();
  ui.$('finishBtn').onclick = () => app.finishRun();
  ui.$('snakeVictoryRewardBtn').onclick = () => app.claimSnakeVictoryReward();
  ui.$('snakeSpeedToggle').onclick = () => ui.toggleSnakeSpeedMenu();
  ui.root.querySelectorAll('[data-snake-speed]').forEach((button) => {
    button.onclick = () => {
      app.setSnakeSpeed(Number(button.dataset.snakeSpeed));
      ui.closeSnakeSpeedMenu();
    };
  });
  ui.$('pauseBtn').onclick = () => app.togglePause();
  ui.$('resumeRunBtn').onclick = () => app.resumeRun();
  ui.$('restartRunBtn').onclick = () => app.restartRun();
  ui.$('exitRunBtn').onclick = () => app.exitRun();
  ui.$('shopBtn').onclick = () => {
    app.renderSkins();
    app.openPanel(ui.shopPanel);
  };
  ui.$('leadersBtn').onclick = () => app.loadLeaders();
  ui.$('startLeadersBtn').onclick = () => app.loadLeaders();
  ui.$('weeklyTimerButton').onclick = () => app.loadLeaders();
  ui.$('achievementsBtn').onclick = () => app.openAchievements();
  ui.$('startShopBtn').onclick = () => {
    app.renderSkins();
    app.openPanel(ui.shopPanel);
  };
  ui.$('startUpgradesBtn').onclick = () => app.openUpgrades();
  ui.root.querySelectorAll('[data-language]').forEach((button) => {
    button.onclick = () => app.changeLanguage(button.dataset.language);
  });

  document.querySelectorAll('[data-close]').forEach((button) => {
    button.onclick = () => app.closePanel(ui.$(button.dataset.close));
  });
  document.querySelectorAll('[data-skin-tab]').forEach((button) => {
    button.onclick = () => {
      app.currentSkinTab = button.dataset.skinTab;
      document.querySelectorAll('[data-skin-tab]').forEach((tab) => {
        tab.classList.toggle('active', tab === button);
      });
      app.renderSkins();
    };
  });
  document.querySelectorAll('[data-achievement-tab]').forEach((button) => {
    button.onclick = () => {
      app.currentAchievementTab = button.dataset.achievementTab;
      ui.renderAchievements(app.data, app.currentAchievementTab);
    };
  });

  ui.$('noAdsBtn').onclick = () => {
    if (app.data.noAds) return;
    app.buyProduct(STORE_CONFIG.noAds);
  };
  ui.$('slowBoostBtn').onclick = () => {
    if (app.data.slowBoost) return;
    app.buyProduct(STORE_CONFIG.slowBoost);
  };
  ui.$('resetSkillsBtn').onclick = () => app.openResetSkills();
  ui.$('resetSkillsCancel').onclick = () => app.closePanel(ui.$('resetSkillsPanel'));
  ui.$('resetSkillsConfirm').onclick = () => app.resetSkills();
  ui.$('coinsNeededBack').onclick = () => app.closePanel(ui.$('coinsNeededPanel'));
  ui.$('coinsNeededBuy').onclick = () => {
    ui.hidePanel(ui.$('coinsNeededPanel'));
    ui.hidePanel(ui.shopPanel);
    app.openUpgrades();
  };
  ui.$('upgradeMinus').onclick = () => {
    app.reviveUpgradeQuantity -= 1;
    app.reviveUpgradeQuantity = ui.renderReviveUpgrade(app.data, app.reviveUpgradeQuantity);
  };
  ui.$('upgradePlus').onclick = () => {
    app.reviveUpgradeQuantity += 1;
    app.reviveUpgradeQuantity = ui.renderReviveUpgrade(app.data, app.reviveUpgradeQuantity);
  };
  ui.$('buyReviveUpgrade').onclick = () => app.buyReviveBundle();
  ui.$('rewardedCoinsBtn').onclick = () => app.watchRewardedCoinAd();

  document.addEventListener('keydown', (event) => {
    if (KEY_DIRECTIONS[event.code]) {
      event.preventDefault();
      app.game.setDirection(KEY_DIRECTIONS[event.code]);
    }
    if (event.code === 'Space' && app.game.snapshot.running) {
      event.preventDefault();
      app.togglePause();
    }
    if (event.code === 'Escape') {
      if (!ui.$('snakeSpeedOptions').classList.contains('hidden')) {
        ui.closeSnakeSpeedMenu();
      } else if (!ui.$('pauseScreen').classList.contains('hidden')) {
        app.resumeRun();
      } else if (!ui.$('modeSelectPanel').classList.contains('hidden')) {
        app.closeModeMenu();
      }
    }
  });

  const canvas = ui.$('canvas');
  canvas.addEventListener('pointerdown', (event) => {
    ui.closeSnakeSpeedMenu();
    touchStart = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointerup', (event) => {
    const deltaX = event.clientX - touchStart.x;
    const deltaY = event.clientY - touchStart.y;
    if (Math.hypot(deltaX, deltaY) < 18) return;
    app.game.setDirection(
      Math.abs(deltaX) > Math.abs(deltaY)
        ? deltaX > 0
          ? 'right'
          : 'left'
        : deltaY > 0
          ? 'down'
          : 'up',
    );
  });

  ui.root.addEventListener('contextmenu', (event) => event.preventDefault());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) app.handlePlatformPause();
    else app.handlePlatformResume();
  });
};
