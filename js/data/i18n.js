import { GAME_CONFIG, SUPPORTED_RUSSIAN_LANGUAGE_PREFIXES } from '../config.js?v=20260724s';

let language = 'ru';

const STATIC_EN = Object.freeze({
  'Line.io — Стань великим!': 'Line.io — Become Great!',
  'Счёт': 'Score',
  'Скорость': 'Speed',
  'Рекорд': 'Best',
  'Магазин': 'Shop',
  'Баланс': 'Balance',
  'Топ': 'Top',
  'Топ-3': 'Top 3',
  'Монеты за топ': 'Coins for top',
  'Попади в топ-3 и получай игровые монеты каждую неделю!': 'Reach the top 3 and earn in-game coins every week!',
  'Чтобы получить награду, войдите в Яндекс и оставайтесь в игре до окончания таймера.': 'To receive a reward, sign in to Yandex and stay in the game until the timer ends.',
  'До розыгрыша: —': 'Draw in: —',
  'Турнир закончится через:': 'Tournament ends in:',
  'Не врезайтесь в стены и собственный след. Скорость постоянно растёт.': 'Avoid walls and your own trail. Speed keeps increasing.',
  'Играть': 'Play',
  'Скины за монеты и достижения': 'Skins for coins and achievements',
  'Улучшения': 'Upgrades',
  'Уровни за монеты и полезные бонусы': 'Coin levels and useful bonuses',
  'WASD · стрелки · свайпы': 'WASD · arrows · swipes',
  'Столкновение': 'Collision',
  'Очки и скорость сохранятся после возрождения.': 'Your score and speed stay after reviving.',
  'Возродиться': 'Revive',
  'Закончить забег': 'End run',
  'Магазин скинов': 'Skin shop',
  'монет': 'coins',
  'Выбран:': 'Selected:',
  'Синий': 'Blue',
  'Цветные': 'Colors',
  'Градиентные': 'Gradients',
  'Купить монеты': 'Buy coins',
  'Монеты за рекламу': 'Coins for ads',
  '10 монет за просмотр': '10 coins per view',
  'Посмотрите 4 рекламы и получите ещё 100 монет. После бонуса раздел закрывается на 24 часа.': 'Watch 4 ads and get 100 extra coins. After the bonus, this section is locked for 24 hours.',
  'Прогресс': 'Progress',
  'Смотреть рекламу · +10 ●': 'Watch ad · +10 ●',
  'Для скинов и прокачки': 'For skins and upgrades',
  'Выгодный большой набор': 'Best value pack',
  'Прокачка за монеты': 'Coin upgrades',
  'Другие улучшения': 'Other upgrades',
  'Отключить рекламу': 'Disable ads',
  'Убирает обычные полноэкранные показы. Добровольная реклама за награды остаётся.': 'Removes regular fullscreen ads. Optional rewarded ads remain.',
  'Замедление ×2': 'Slowdown ×2',
  'В два раза повышает частоту появления голубых сфер.': 'Doubles the blue orb spawn rate.',
  'Больше возрождений': 'More revives',
  'Каждый уровень добавляет ещё две попытки на один забег.': 'Each level adds two more attempts per run.',
  'Уровень': 'Level',
  'Таблица лидеров': 'Leaderboard',
  'Загрузка…': 'Loading…',
  'Не хватает монет': 'Not enough coins',
  'Для покупки нужно больше монет.': 'You need more coins for this purchase.',
  'Назад': 'Back',
  'Сбросить навыки': 'Reset skills',
  'Возврат: 0 монет': 'Refund: 0 coins',
  'Все вложенные монеты вернутся за вычетом комиссии 10 монет.': 'All invested coins are returned minus a 10-coin fee.',
  'Сброс навыков': 'Reset skills',
  'Вы точно хотите сбросить все навыки?': 'Are you sure you want to reset all skills?',
  'Отмена': 'Cancel',
  'Сбросить': 'Reset',
  'Достижения': 'Achievements',
  'Достижение': 'Achievement',
  'Все': 'All',
  'Разломы': 'Rifts',
  'Мутации': 'Mutations',
  'Скины': 'Skins',
  'Звёздный разлом пройден': 'Star rift survived',
  'Выберите мутацию': 'Choose a mutation',
  'Она действует до конца этого забега. Повторений не будет.': 'It lasts until the end of this run. No repeats.',
});

const STATIC_RU = new Map(Object.entries(STATIC_EN).map(([ru, en]) => [en, ru]));

const normalizeLanguage = (requestedLanguage) => {
  const code = String(requestedLanguage || 'ru').toLowerCase();
  if (code === 'en') return 'en';
  if (code === 'ru') return 'ru';
  return SUPPORTED_RUSSIAN_LANGUAGE_PREFIXES.some((prefix) => code.startsWith(prefix)) ? 'ru' : 'en';
};

export const getPreferredLanguage = (portalLanguage) => {
  try {
    const saved = localStorage.getItem(GAME_CONFIG.languageStorageKey);
    if (saved === 'ru' || saved === 'en') return saved;
  } catch {
    // The portal language remains the fallback.
  }
  return normalizeLanguage(portalLanguage);
};

export const setLanguage = (requestedLanguage, persist = true) => {
  language = normalizeLanguage(requestedLanguage);
  if (persist) {
    try {
      localStorage.setItem(GAME_CONFIG.languageStorageKey, language);
    } catch {
      // Switching still works for the current session.
    }
  }
  return language;
};

export const setLanguageFromPortal = (portalLanguage) => {
  const code = String(portalLanguage || 'ru').toLowerCase();
  return setLanguage(code, false);
};

export const getLanguage = () => language;
export const t = (ru, en) => (language === 'ru' ? ru : en);

export const coinWord = (amount) => {
  const value = Math.abs(amount) % 100;
  const last = value % 10;
  if (value > 10 && value < 20) return 'монет';
  if (last === 1) return 'монеты';
  return 'монет';
};

export const applyDocumentLanguage = (requestedLanguage, persist = false) => {
  setLanguage(requestedLanguage, persist);
  document.documentElement.lang = language;

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.nodeValue;
    const trimmed = value.trim();
    const russianSource = STATIC_EN[trimmed] ? trimmed : STATIC_RU.get(trimmed);
    if (!russianSource) continue;
    const translated = language === 'ru' ? russianSource : STATIC_EN[russianSource];
    node.nodeValue = value.replace(trimmed, translated);
  }
  document.title = t('Line.io - Стань великим!', 'Line.io - Become Great!');
  return language;
};
