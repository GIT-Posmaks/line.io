export const RIFT_CONFIG = Object.freeze({
  decelerationMs: 2_500,
  titleMs: 1_500,
  accelerationMs: 2_000,
  returnMs: 1_600,
  graceMs: 700,
  durationMs: 25_000,
  starScore: 25,
  starSpawnMs: Object.freeze([300, 450]),
  starLimit: 25,
  moneySpawnMs: Object.freeze([5_000, 5_000]),
  moneyInitial: 3,
  moneySpawnCount: 3,
  moneyLimit: 15,
  moneyMaxActive: 15,
  stages: Object.freeze([
    Object.freeze({ score: 1_000, type: 'star', tailLength: 12, returnSpeed: 2 }),
    Object.freeze({ score: 2_500, type: 'star', tailLength: 17, returnSpeed: 2 }),
    Object.freeze({ score: 5_000, type: 'money', tailLength: 22, returnSpeed: 2.2 }),
    Object.freeze({ score: 7_500, type: 'star', tailLength: 27, returnSpeed: 2 }),
  ]),
});

export const MUTATION_CONFLICT_CATEGORIES = Object.freeze({
  speedRule: 'speed-rule',
  speedGrowth: 'speed-growth',
  trailRewrite: 'trail-rewrite',
});

const mutation = (
  id,
  icon,
  name,
  nameEn,
  description,
  descriptionEn,
  incompatible = [],
  conflictCategories = [],
) => Object.freeze({
  id,
  icon,
  name,
  nameEn,
  description,
  descriptionEn,
  incompatible: Object.freeze(incompatible),
  conflictCategories: Object.freeze(conflictCategories),
});

export const MUTATIONS = Object.freeze([
  mutation('magnet', '◉', 'Магнит', 'Magnet', 'Радиус подбора сфер увеличен на 25%.', 'Orb pickup radius is 25% larger.'),
  mutation('fangs', '⋁', 'Клыки', 'Fangs', 'Раз в 15 секунд столкновение с хвостом откусывает его часть.', 'Once every 15 seconds, a tail hit bites off part of it.'),
  mutation('driver', '⚡', 'Драйвер', 'Driver', 'Скорость плавно закрепляется на 6.00×.', 'Speed smoothly locks at 6.00×.', ['stabilizer', 'overload', 'slow_exchange'], [MUTATION_CONFLICT_CATEGORIES.speedRule]),
  mutation('teleport', '◎', 'Телепорт', 'Teleport', 'Края арены соединены; каждый переход немного ускоряет змейку.', 'Arena edges connect; each crossing adds a little speed.'),
  mutation('stabilizer', '≋', 'Стабилизатор', 'Stabilizer', 'Рост скорости −12%, пассивные очки −5%.', 'Speed growth −12%, passive score −5%.', ['driver', 'slow_and_steady'], [MUTATION_CONFLICT_CATEGORIES.speedGrowth]),
  mutation('overload', '✦', 'Перегрузка', 'Overload', 'Пассивные очки +15%, рост скорости +25%.', 'Passive score +15%, speed growth +25%.', ['driver', 'slow_and_steady'], [MUTATION_CONFLICT_CATEGORIES.speedGrowth]),
  mutation('deep_cut', '╱', 'Глубокий срез', 'Deep Cut', 'Розовая сфера убирает ещё 15% хвоста, но слегка ускоряет.', 'Pink orbs remove 15% more trail but add a little speed.', [], [MUTATION_CONFLICT_CATEGORIES.trailRewrite]),
  mutation('shield_echo', '⬡', 'Эхо щита', 'Shield Echo', 'Сработавший щит дополнительно снимает 15% оставшегося хвоста.', 'A spent shield also removes 15% of the remaining trail.'),
  mutation('emergency_molt', '◇', 'Экстренная линька', 'Emergency Molt', 'Один раз спасает от столкновения с собственным хвостом.', 'Survives one collision with your own tail.'),
  mutation('short_memory', '◷', 'Короткая память', 'Short Memory', 'Каждые 600 очков исчезает 5% старого следа; розовые сферы больше не появляются.', 'Every 600 points, 5% of old trail fades; pink orbs stop spawning.', [], [MUTATION_CONFLICT_CATEGORIES.trailRewrite]),
  mutation('coin_appetite', '●', 'Монетный аппетит', 'Coin Appetite', 'Обычная монета даёт 2 монеты, но добавляет 0.20× скорости.', 'A normal coin gives 2 coins but adds 0.20× speed.'),
  mutation('coin_resonance', '◉', 'Резонанс монет', 'Coin Resonance', 'После монеты следующая появляется на 20% раньше.', 'After a coin, the next one appears 20% sooner.'),
  mutation('orbital_pulse', '✧', 'Орбитальный импульс', 'Orbital Pulse', 'Раз в 20 секунд ближайшая сфера смещается к змейке.', 'Every 20 seconds, the nearest orb shifts closer.'),
  mutation('slow_exchange', '◐', 'Обмен замедления', 'Slow Exchange', 'Голубая сфера сильнее замедляет, но ослабляет следующий срез хвоста.', 'Blue orbs slow more but weaken the next trail cut.', ['driver', 'slow_and_steady']),
  mutation('hot_trail', '♨', 'Горячий след', 'Hot Trail', 'След старше 30 секунд исчезает, минимальная скорость — 5.00×.', 'Trail older than 30 seconds fades; minimum speed is 5.00×.', [], [MUTATION_CONFLICT_CATEGORIES.speedRule]),
  mutation('slow_and_steady', '≈', 'Тише едешь, дальше будешь', 'Slow and Steady', 'Скорость не может стать выше или ниже 3.00×, но получаемый опыт снижен на 15%.', 'Speed cannot go above or below 3.00×, but experience gained is reduced by 15%.', ['stabilizer', 'overload', 'slow_exchange'], [MUTATION_CONFLICT_CATEGORIES.speedRule]),
  mutation('low_gear', '⌄', 'Пониженная передача', 'Low Gear', 'Скорость не может превышать 6.00×.', 'Speed cannot exceed 6.00×.', [], [MUTATION_CONFLICT_CATEGORIES.speedRule]),
]);

const MUTATION_BY_ID = new Map(MUTATIONS.map((item) => [item.id, item]));
export const getMutation = (id) => MUTATION_BY_ID.get(id) || null;
export const getMutationName = (id, language) => {
  const item = getMutation(id);
  return item ? (language === 'ru' ? item.name : item.nameEn) : id;
};

export const areMutationsCompatible = (leftId, rightId) => {
  const left = getMutation(leftId);
  const right = getMutation(rightId);
  if (!left || !right || left.incompatible.includes(rightId) || right.incompatible.includes(leftId)) return false;
  const rightCategories = new Set(right.conflictCategories);
  return !left.conflictCategories.some((category) => rightCategories.has(category));
};

export const chooseMutationCards = (selectedIds, seenIds, random = Math.random) => {
  const selected = new Set(selectedIds);
  const seen = new Set(seenIds);
  const candidates = MUTATIONS.filter(
    (item) => !seen.has(item.id) && [...selected].every((id) => areMutationsCompatible(item.id, id)),
  );
  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [candidates[index], candidates[target]] = [candidates[target], candidates[index]];
  }
  const choices = [];
  for (const candidate of candidates) {
    if (choices.every((choice) => areMutationsCompatible(candidate.id, choice.id))) choices.push(candidate);
    if (choices.length === 3) break;
  }
  return choices;
};
