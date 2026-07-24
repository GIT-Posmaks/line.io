const FOCUSED_EYE_SKINS = new Set([
  'blue', 'cyan', 'indigo', 'silver', 'black', 'burgundy', 'brown',
  'grad_ocean', 'grad_night', 'first_light', 'star_absorption', 'portal',
  'speedster', 'survivor', 'chimera', 'fanged', 'weekly_silver', 'weekly_bronze',
]);
const SURPRISED_EYE_SKINS = new Set([
  'orange', 'yellow', 'green', 'lime', 'mint', 'pink', 'coral',
  'grad_sunset', 'grad_neon', 'grad_aurora', 'grad_candy',
  'emerald_star', 'coin_hunter', 'eyes', 'classic_snake', 'reborn',
  'golden_apple', 'golden_flow', 'supernova', 'weekly_gold',
]);

const EYE_IRIS_COLORS = Object.freeze({
  spark: '#61d8ff', emerald_star: '#ffd166', royal: '#67e8f9', eyes: '#ff7ad9',
  coin_hunter: '#4361ee', survivor: '#72d7ff', speedster: '#f9f871',
  classic_snake: '#6ee7ff', reborn: '#71d8ff', golden_apple: '#6d4aff',
  first_light: '#7557ff', star_absorption: '#67e8f9', golden_flow: '#5346e8',
  supernova: '#7df9ff', chimera: '#ffd76b', fanged: '#83e8ff', portal: '#ffd166',
  weekly_gold: '#7656ff', weekly_silver: '#59d9ff', weekly_bronze: '#67e8a5',
  red: '#62d6ff', orange: '#4f7cff', yellow: '#7c3aed', green: '#ffd166',
  cyan: '#ffad4d', blue: '#ffd166', violet: '#67e8f9', pink: '#55dcff',
  lime: '#7648e8', mint: '#ff78b7', teal: '#ffd166', indigo: '#92f0c4',
  lavender: '#00c6ff', coral: '#5278ff', burgundy: '#77dcff', brown: '#62d69b',
  silver: '#7656ff', black: '#ff334d',
  grad_sunset: '#5d5cff', grad_ocean: '#ffd166', grad_neon: '#ff62c7',
  grad_berry: '#61e6ff', grad_fire: '#62d6ff', grad_aurora: '#ffd166',
  grad_candy: '#65edff', grad_night: '#ff4f70',
});

const EYE_OVERRIDES = Object.freeze({
  eyes: Object.freeze({ eyeIrisScale: 1.18, eyePupilScale: 1.12, eyeShineCount: 3 }),
  classic_snake: Object.freeze({ eyeIrisScale: 1.08, eyePupilScale: 1.1, eyeShineCount: 2 }),
  golden_apple: Object.freeze({ eyeIrisScale: 1.08, eyePupilScale: 1.08, eyeShineCount: 3 }),
  black: Object.freeze({ eyePupilScale: 0.76, eyeShineCount: 1 }),
  red: Object.freeze({ eyeShineCount: 2 }),
  teal: Object.freeze({ eyeAsymmetry: 0.2, eyeIrisScale: 1.04, eyeShineCount: 2 }),
  coral: Object.freeze({ eyeAsymmetry: -0.18, eyePupilScale: 1.06, eyeShineCount: 2 }),
  weekly_gold: Object.freeze({ eyeIrisScale: 1.08, eyeShineCount: 3 }),
  weekly_silver: Object.freeze({ eyePupilScale: 0.88, eyeShineCount: 2 }),
  weekly_bronze: Object.freeze({ eyeIrisScale: 1.04, eyeShineCount: 2 }),
});

const getDefaultEyeStyle = (id) => {
  if (FOCUSED_EYE_SKINS.has(id)) return 'focused';
  if (SURPRISED_EYE_SKINS.has(id)) return 'surprised';
  return 'standard';
};

const VALID_EYE_STYLES = new Set(['standard', 'focused', 'surprised']);

const withEyes = (id, visual = {}) => {
  const requestedStyle = visual.eyeStyle || getDefaultEyeStyle(id);
  const eyeOverrides = EYE_OVERRIDES[id] || {};
  return Object.freeze({
    ...eyeOverrides,
    ...visual,
    eyes: true,
    eyeStyle: VALID_EYE_STYLES.has(requestedStyle) ? requestedStyle : 'standard',
    eyeIrisColor: visual.eyeIrisColor || eyeOverrides.eyeIrisColor || EYE_IRIS_COLORS[id] || '#5b6ee1',
  });
};

const achievement = (id, name, nameEn, paint, stat, target, text, textEn, visual = {}, title = null, titleEn = null) =>
  Object.freeze({
    id,
    name,
    nameEn,
    paint,
    category: 'achievement',
    coinPrice: 0,
    achievement: Object.freeze({ stat, target, text, textEn, title, titleEn }),
    visual: withEyes(id, visual),
  });

const riftAchievement = (id, name, nameEn, paint, achievementId, text, textEn, visual) =>
  Object.freeze({
    id,
    name,
    nameEn,
    paint,
    category: 'achievement',
    coinPrice: 0,
    achievement: Object.freeze({ custom: true, id: achievementId, text, textEn }),
    visual: withEyes(id, visual),
  });

const solid = (id, name, nameEn, paint, coinPrice, starter = false) =>
  Object.freeze({ id, name, nameEn, paint, category: 'solid', coinPrice, starter, visual: withEyes(id) });

const gradient = (id, name, nameEn, paint) =>
  Object.freeze({ id, name, nameEn, paint, category: 'gradient', coinPrice: 199, visual: withEyes(id) });

export const SKINS = Object.freeze([
  achievement('spark', 'Искра', 'Spark', 'linear-gradient(90deg,#ffb000,#ff6a00)', 'score', 2_000, 'Набрано 2 000 очков', 'Score 2,000 points',
    { embers: true, glow: '#ff8a00' }),
  achievement('emerald_star', 'Изумрудная звезда', 'Emerald Star', 'linear-gradient(90deg,#047857,#10b981,#84cc16)', 'score', 5_000, 'Набрано 5 000 очков', 'Score 5,000 points',
    { scales: true, splitTail: true, outline: '#065f46' }),
  achievement('royal', 'Королевский', 'Royal', 'linear-gradient(90deg,#4c1d95,#7c3aed,#f59e0b)', 'score', 10_000, 'Набрано 10 000 очков', 'Score 10,000 points',
    { crown: true, rings: true, outline: '#3b0764', glow: '#f59e0b' }),
  achievement('eyes', 'Глазастик', 'Big Eyes', 'linear-gradient(90deg,#111827,#334155,#0f766e)', 'score', 20_000, 'Набрано 20 000 очков', 'Score 20,000 points',
    { eyes: true, armor: true, splitTail: true, outline: '#0f172a', glow: '#14b8a6' }),
  achievement('coin_hunter', 'Охотник за монетами', 'Coin Hunter', 'linear-gradient(90deg,#8a5200,#f4b942,#ffd166)', 'coinsEarned', 20, 'Суммарно заработано 20 монет', 'Earn 20 coins in total',
    { coinDisks: true, scales: true, fishTail: true, outline: '#7a4b00' }),
  achievement('survivor', 'Выживший', 'Survivor', 'linear-gradient(90deg,#d62828,#f24c00,#ff9f1c)', 'totalRevivesUsed', 10, 'Использовано 10 возрождений', 'Use 10 revives',
    { armor: true, embers: true, spikes: true, splitTail: true, outline: '#8f1d14', glow: '#ff7a00' }),
  achievement('speedster', 'Скоростной', 'Speedster', 'linear-gradient(90deg,#0ea5e9,#2563eb,#7c3aed)', 'maxSpeed', 10, 'Достигнута скорость 10.00×', 'Reach 10.00× speed',
    { chevrons: true, cometTail: true, rings: true, outline: '#1e3a8a', glow: '#22d3ee' }),
  achievement('classic_snake', 'Пожиратель яблок', 'Apple Eater', 'linear-gradient(90deg,#4a68da,#5f7ef1,#6f95ff)', 'snakeApplesCollectedTotal', 250, 'Съешьте в сумме 250 яблок в режиме «Змейка»', 'Eat a total of 250 apples in Snake mode',
    { eyes: true, hungryEyes: true, eyeShine: true, outline: '#4362d1', glow: '#87a4ff' }),
  achievement('reborn', 'Возрожденная', 'Reborn', 'linear-gradient(90deg,#ff3f34,#ef2c24,#d61f1f)', 'snakeRewardedAdsWatched', 10, 'Посмотрите 10 реклам в режиме «Змейка»', 'Watch 10 ads in Snake mode',
    { eyes: true, spotsColor: '#991b1b', outline: '#8f1d1d', glow: '#ff7c7c' }),
  achievement('golden_apple', 'Золотое яблоко', 'Golden Apple', 'linear-gradient(90deg,#c88a00,#f4c542,#ffe48a)', 'snakeGoldenApplesCollectedTotal', 25, 'Съешьте в сумме 25 золотых яблок в режиме «Змейка»', 'Eat a total of 25 golden apples in Snake mode',
    { eyes: true, hungryEyes: true, eyeShine: true, outline: '#b77900', glow: '#ffe08a' }, 'А причем тут Minecraft?', 'What Does Minecraft Have to Do With It?'),
  riftAchievement('first_light', 'Первый свет', 'First Light', 'linear-gradient(90deg,#eef7ff,#93c5fd,#2563eb)', 'first_contact',
    'Пережит первый звёздный разлом', 'Survive the first star rift',
    { eyes: true, tongue: true, stars: true, splitTail: true, outline: '#60a5fa', glow: '#bfdbfe' }),
  riftAchievement('star_absorption', 'Звёздное поглощение', 'Star Absorption', 'linear-gradient(90deg,#050816,#312e81,#ffffff)', 'star_absorption',
    'Пережиты 3 звёздных разлома за один забег', 'Survive 3 star rifts in one run',
    { eyes: true, tongue: true, stars: true, rings: true, cometTail: true, outline: '#e0e7ff', glow: '#818cf8' }),
  riftAchievement('golden_flow', 'Золотой поток', 'Golden Flow', 'linear-gradient(90deg,#6b3f00,#d98e04,#ffd447)', 'golden_flow',
    'Собрано 15 золотых яблок за событие «Золотая лихорадка»', 'Collect 15 golden apples during Gold Rush',
    { eyes: true, tongue: true, scales: true, coinDisks: true, fishTail: true, outline: '#6f4700', glow: '#fbbf24' }),
  riftAchievement('supernova', 'Сверхновая', 'Supernova', 'linear-gradient(90deg,#fff3b0,#ff7b00,#d90429,#7b2cbf)', 'supernova',
    'Суммарно собрано 25 сфер разлома за одну игру', 'Collect a total of 25 rift orbs in one run',
    { eyes: true, tongue: true, spikes: true, stars: true, embers: true, cometTail: true, aura: true, outline: '#ffffff', glow: '#ff7a00' }),
  riftAchievement('chimera', 'Химера', 'Chimera', 'linear-gradient(90deg,#4c1d95,#0f9d58,#f59e0b,#b91c1c)', 'chimera',
    'Получены 3 мутации и набрано 16 000 очков', 'Get 3 mutations and reach 16,000 points',
    { eyes: true, horns: true, spikes: true, scales: true, fishTail: true, armor: true, outline: '#2d184b', glow: '#7c3aed' }),
  riftAchievement('fanged', 'Клыкастый', 'Fanged', 'linear-gradient(90deg,#3f0d12,#8b1e2d,#e63946)', 'fanged',
    '«Клыки» использованы 3 раза за забег', 'Use Fangs 3 times in one run',
    { eyes: true, fangs: true, spikes: true, armor: true, chevrons: true, splitTail: true, outline: '#fecaca', glow: '#ef4444' }),
  riftAchievement('portal', 'Портальный', 'Portal', 'linear-gradient(90deg,#0b1020,#5b21b6,#06b6d4,#e0f2fe)', 'portal_master',
    'Выполнено 10 переходов через края за забег', 'Cross arena edges 10 times in one run',
    { eyes: true, rings: true, portalNodes: true, splitTail: true, aura: true, outline: '#67e8f9', glow: '#8b5cf6' }),

  achievement('weekly_gold', 'Солнечный император', 'Solar Emperor', 'linear-gradient(90deg,#8a5a00,#f4c542,#fff0a8,#f59e0b)', 'weeklyGoldWins', 1, 'Занять топ 1 в еженедельном соревновании.', 'Take 1st place in the weekly competition.',
    { eyes: true, eyeShine: true, crown: true, aura: true, armor: true, cometTail: true, bladeScales: true, orbitalGems: true, tailBlade: true, rings: true, outline: '#7a4a00', glow: '#ffd76b' }),
  achievement('weekly_silver', 'Лунный регент', 'Lunar Regent', 'linear-gradient(90deg,#5b6475,#cbd5e1,#f8fafc,#94a3b8)', 'weeklySilverWins', 1, 'Занять топ 2 в еженедельном соревновании.', 'Take 2nd place in the weekly competition.',
    { eyes: true, eyeShine: true, armor: true, rings: true, splitTail: true, bladeScales: true, orbitalGems: true, tailBlade: true, aura: true, outline: '#5b6475', glow: '#dbe5f1' }),
  achievement('weekly_bronze', 'Бронзовый король', 'Bronze King', 'linear-gradient(90deg,#6f3d1b,#c97a35,#f5b27a,#9a5a2c)', 'weeklyBronzeWins', 1, 'Занять топ 3 в еженедельном соревновании.', 'Take 3rd place in the weekly competition.',
    { eyes: true, eyeShine: true, horns: true, armor: true, spikes: true, fishTail: true, bladeScales: true, tailBlade: true, chevrons: true, outline: '#7c4a26', glow: '#e5a46b' }),

  solid('red', 'Красный', 'Red', '#ef4444', 10),
  solid('orange', 'Оранжевый', 'Orange', '#f97316', 10),
  solid('yellow', 'Жёлтый', 'Yellow', '#eab308', 10),
  solid('green', 'Зелёный', 'Green', '#22c55e', 10),
  solid('cyan', 'Голубой', 'Cyan', '#06b6d4', 20),
  solid('blue', 'Синий', 'Blue', '#536bdf', 0, true),
  solid('violet', 'Фиолетовый', 'Violet', '#8b5cf6', 20),
  solid('pink', 'Розовый', 'Pink', '#ec4899', 20),
  solid('lime', 'Лаймовый', 'Lime', '#84cc16', 20),
  solid('mint', 'Мятный', 'Mint', '#34d399', 20),
  solid('teal', 'Бирюзовый', 'Teal', '#14b8a6', 20),
  solid('indigo', 'Индиго', 'Indigo', '#4f46e5', 20),
  solid('lavender', 'Лавандовый', 'Lavender', '#a78bfa', 20),
  solid('coral', 'Коралловый', 'Coral', '#fb7185', 20),
  solid('burgundy', 'Бордовый', 'Burgundy', '#9f1239', 20),
  solid('brown', 'Кофейный', 'Coffee', '#92400e', 20),
  solid('silver', 'Серебряный', 'Silver', '#94a3b8', 20),
  solid('black', 'Графитовый', 'Graphite', '#1f2937', 20),

  gradient('grad_sunset', 'Закат', 'Sunset', 'linear-gradient(90deg,#ff4d6d,#ff8c42,#ffd166)'),
  gradient('grad_ocean', 'Океан', 'Ocean', 'linear-gradient(90deg,#023e8a,#0077b6,#00b4d8)'),
  gradient('grad_neon', 'Неон', 'Neon', 'linear-gradient(90deg,#39ff14,#00e5ff,#7c3aed)'),
  gradient('grad_berry', 'Ягоды', 'Berries', 'linear-gradient(90deg,#5a189a,#c9184a,#ff4d6d)'),
  gradient('grad_fire', 'Пламя', 'Flame', 'linear-gradient(90deg,#b91c1c,#f97316,#facc15)'),
  gradient('grad_aurora', 'Аврора', 'Aurora', 'linear-gradient(90deg,#059669,#14b8a6,#2563eb)'),
  gradient('grad_candy', 'Конфета', 'Candy', 'linear-gradient(90deg,#db2777,#8b5cf6,#2563eb)'),
  gradient('grad_night', 'Ночная волна', 'Night Wave', 'linear-gradient(90deg,#111827,#312e81,#7c3aed)'),
]);

const SKIN_BY_ID = new Map(SKINS.map((skin) => [skin.id, skin]));

export const getSkin = (id) => SKIN_BY_ID.get(id) || SKIN_BY_ID.get('blue');
export const getSkinName = (id, language) => {
  const skin = getSkin(id);
  return language === 'ru' ? skin.name : skin.nameEn;
};
export const getSkinPaint = (id) => getSkin(id).paint;
export const getSkinVisual = (id) => getSkin(id).visual || {};
export const getAchievementSkins = () => SKINS.filter((skin) => skin.category === 'achievement');
const WEEKLY_SKIN_ORDER = Object.freeze(['weekly_gold', 'weekly_silver', 'weekly_bronze']);

export const getShopSkins = (tab) => {
  const filtered = SKINS.filter((skin) => skin.category === tab || (tab === 'solid' && skin.category === 'achievement'));
  if (tab !== 'solid') return filtered;
  return [...filtered].sort((left, right) => {
    const leftRank = WEEKLY_SKIN_ORDER.indexOf(left.id);
    const rightRank = WEEKLY_SKIN_ORDER.indexOf(right.id);
    if (leftRank < 0 && rightRank < 0) return 0;
    if (leftRank < 0) return 1;
    if (rightRank < 0) return -1;
    return leftRank - rightRank;
  });
};
