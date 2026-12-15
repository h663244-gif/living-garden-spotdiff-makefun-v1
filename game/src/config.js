// config.js — the game's numbers in one place: canvas, panels, content counts, difficulty curve.

export const GAME_TITLE = 'Every Difference You Find Grows the Garden!';
export const GAME_TAGLINE = '480 living scenes · 36 sneaky changes · 60 levels';
export const HOOK_LINE = 'Found differences BLOOM — grow the whole garden!';

export const VIEW = { width: 1280, height: 720 };
export const PANEL = { width: 600, height: 462, top: 116, leftX: 24, rightX: 656 };
export const SCENE = { width: 600, height: 462 };

export const BIOME_COUNT = 12;
export const LAYOUTS_PER_BIOME = 40;
export const SCENE_COUNT = BIOME_COUNT * LAYOUTS_PER_BIOME; // 480 seeded living scenes
export const MUTATION_KIND_COUNT = 36;
export const LEVEL_COUNT = 60;

export const SEASONS = ['First Sprouts', 'Budding', 'In Bloom', 'Full Bloom', 'Golden Harvest'];

/** Difficulty for a 1-based level: more differences, subtler changes, less time per find. */
export function levelConfig(level) {
  const lv = Math.max(1, Math.min(LEVEL_COUNT, level));
  const differences = Math.min(12, 5 + Math.floor((lv - 1) / 7)); // 5 → 12
  const seconds = Math.round(210 - (lv - 1) * 1.7); // 210s → ~110s
  const subtlety = Math.min(1, (lv - 1) / 45); // 0 obvious → 1 sneaky
  const hints = lv <= 20 ? 3 : lv <= 45 ? 2 : 1;
  return { level: lv, differences, seconds, subtlety, hints };
}

/** Which biome and layout a level visits; layouts cycle so all 480 scenes are reachable. */
export function sceneForLevel(level, runSeed = 0) {
  const lv = Math.max(1, Math.min(LEVEL_COUNT, level));
  const biomeIndex = (lv - 1) % BIOME_COUNT;
  const layoutIndex = (Math.floor((lv - 1) / BIOME_COUNT) * 8 + runSeed) % LAYOUTS_PER_BIOME;
  return { biomeIndex, layoutIndex, sceneNumber: biomeIndex * LAYOUTS_PER_BIOME + layoutIndex + 1 };
}

export const SCORE = { find: 100, comboStep: 25, wrongPenaltySeconds: 5, hintCost: 150, secondBonus: 5 };
export const CLICK_TOLERANCE = 34; // scene units around a difference centre that count as a find
