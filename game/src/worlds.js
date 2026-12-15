// worlds.js — 12 biomes × 40 seeded layouts = 480 living scenes, generated as vector elements.
// A scene is a list of drawable elements; the twin panel is the same list with mutations applied.

import { BIOME_COUNT, LAYOUTS_PER_BIOME, SCENE } from './config.js';
import { makeRng, seedFrom } from './random.js';

export const BIOMES = [
  { name: 'Meadow Dawn', sky: ['#7ec8ff', '#d8f6ff'], hill: '#5fbf6e', ground: '#3f9e4d', mountain: '#7d9cc4', tree: '#2e8b46', accent: '#ffcf3f', night: false, special: 'windmill' },
  { name: 'Sakura Village', sky: ['#ffd9ec', '#fff3e0'], hill: '#8fd18b', ground: '#57ab5e', mountain: '#b08cc6', tree: '#ff9ecb', accent: '#ff5d8f', night: false, special: 'pagoda' },
  { name: 'Desert Oasis', sky: ['#ffd98a', '#fff0c9'], hill: '#f2c063', ground: '#e8a94e', mountain: '#d98a5a', tree: '#3f9e63', accent: '#2fb3c9', night: false, special: 'lighthouse' },
  { name: 'Snowy Pines', sky: ['#a8d4f0', '#eef8ff'], hill: '#e8f4fc', ground: '#d6ecfa', mountain: '#8fb4d9', tree: '#1f6f5b', accent: '#e84a5f', night: false, special: 'cabin' },
  { name: 'Autumn Harbor', sky: ['#ffb37a', '#ffe8c9'], hill: '#d98a4a', ground: '#b96a35', mountain: '#8a6a9e', tree: '#e8641e', accent: '#2e7fb8', night: false, special: 'lighthouse' },
  { name: 'Jungle Falls', sky: ['#8fe3c0', '#e6fff2'], hill: '#3fae6a', ground: '#27854c', mountain: '#4a8f7a', tree: '#14663c', accent: '#ffd23f', night: false, special: 'waterfall' },
  { name: 'Lavender Dusk', sky: ['#7a5fb8', '#f2b8d8'], hill: '#7a6fc0', ground: '#5a4f9e', mountain: '#4a3f7d', tree: '#3f7a5b', accent: '#ffd98a', night: true, special: 'windmill' },
  { name: 'Coral Coast', sky: ['#6fe0e8', '#e0fbff'], hill: '#ffe3a3', ground: '#ffd97a', mountain: '#5aa8c9', tree: '#2fae72', accent: '#ff6b6b', night: false, special: 'boat' },
  { name: 'Bamboo Mist', sky: ['#b8e6d8', '#f2fff8'], hill: '#6fc49a', ground: '#4a9e72', mountain: '#7ab8a0', tree: '#2e8b5b', accent: '#ff8a5b', night: false, special: 'pagoda' },
  { name: 'Pumpkin Hollow', sky: ['#5a3f7d', '#c96a3f'], hill: '#6a4a35', ground: '#4a3325', mountain: '#3a2a4a', tree: '#2a1f35', accent: '#ff8a1e', night: true, special: 'cabin' },
  { name: 'Starry Alpine', sky: ['#1e2a5a', '#4a5fa8'], hill: '#3a4a7d', ground: '#2a3863', mountain: '#5a6fae', tree: '#1e4a3f', accent: '#ffe98a', night: true, special: 'cabin' },
  { name: 'Rainbow Orchard', sky: ['#8ad8ff', '#fff8d8'], hill: '#7ad87a', ground: '#4ab84a', mountain: '#9a7ac9', tree: '#2e9e46', accent: '#ff4a8a', night: false, special: 'windmill' },
];

const FLOWER_COLORS = ['#ff5d8f', '#ffd23f', '#ff8a3f', '#b87aff', '#ffffff', '#ff4a4a', '#4ac9ff'];
const ROOF_COLORS = ['#e84a5f', '#f28a2e', '#7a5fb8', '#2e9e8b', '#d94a7a', '#3f7fd9'];
const WALL_COLORS = ['#fff3d8', '#ffe0ec', '#d8f0ff', '#e8ffd8', '#fff0c9'];

let nextId = 1;
function element(kind, x, y, s, color, accent, rng, opts = {}) {
  return {
    id: nextId++, kind, x, y, s, color, accent,
    variant: rng.int(0, 3), flip: rng.chance(0.5) ? -1 : 1,
    rot: 0, pattern: 0, accessory: 'none', glow: false, hidden: false,
    dim: false, sparkle: false, outline: false, extra: rng.int(2, 5),
    layer: opts.layer ?? 5, mutable: opts.mutable ?? true,
    r: opts.r ?? Math.max(16, s * 0.62),
  };
}

/** Generate one deterministic scene. biomeIndex 0..11, layoutIndex 0..39. */
export function generateScene(biomeIndex, layoutIndex) {
  const biome = BIOMES[biomeIndex % BIOME_COUNT];
  const rng = makeRng(seedFrom(20261215, biomeIndex, layoutIndex));
  nextId = 1;
  const els = [];
  const W = SCENE.width;

  // Sky: sun or moon, clouds, birds, stars.
  els.push(element(biome.night ? 'moon' : 'sun', rng.range(70, W - 70), rng.range(52, 92), rng.range(30, 40),
    biome.night ? '#fff3b8' : '#ffd93f', '#ff9a2e', rng, { layer: 1 }));
  if (biome.night) for (let i = 0; i < 26; i++)
    els.push(element('star', rng.range(16, W - 16), rng.range(14, 170), rng.range(5, 9), '#ffffff', '#ffe98a', rng, { layer: 1, r: 13 }));
  for (let i = 0; i < 4; i++)
    els.push(element('cloud', rng.range(60, W - 60), rng.range(38, 128), rng.range(34, 54), '#ffffff', '#d8ecff', rng, { layer: 2 }));
  for (let i = 0; i < 3; i++)
    els.push(element('bird', rng.range(50, W - 50), rng.range(56, 158), rng.range(13, 19), '#2a3a5a', biome.accent, rng, { layer: 2, r: 17 }));
  if (biome.name === 'Rainbow Orchard' || rng.chance(0.3))
    els.push(element('rainbow', rng.range(220, 380), 268, rng.range(120, 160), '#ff5d5d', '#ffd23f', rng, { layer: 1, mutable: false }));

  // Mountains and hills (backdrop, never mutated).
  for (let i = 0; i < 3; i++)
    els.push(element('mountain', 90 + i * 205 + rng.range(-34, 34), 292, rng.range(105, 150), biome.mountain, '#ffffff', rng, { layer: 2, mutable: false }));
  els.push(element('hill', 140, 330, 260, biome.hill, biome.ground, rng, { layer: 3, mutable: false }));
  els.push(element('hill', 470, 342, 280, biome.hill, biome.ground, rng, { layer: 3, mutable: false }));

  // The biome's landmark.
  els.push(element(biome.special, rng.pick([86, 512]) + rng.range(-14, 14), 300, rng.range(62, 78),
    rng.pick(WALL_COLORS), rng.pick(ROOF_COLORS), rng, { layer: 4 }));

  // Village houses along the horizon.
  const houseXs = rng.shuffle([150, 245, 340, 435]).slice(0, 3);
  for (const hx of houseXs)
    els.push(element('house', hx + rng.range(-16, 16), rng.range(306, 326), rng.range(44, 58),
      rng.pick(WALL_COLORS), rng.pick(ROOF_COLORS), rng, { layer: 5 }));

  // Trees: pines and round canopies.
  for (let i = 0; i < 6; i++)
    els.push(element(rng.chance(0.5) ? 'pine' : 'tree', rng.range(36, W - 36), rng.range(300, 368),
      rng.range(34, 58), biome.tree, rng.pick(FLOWER_COLORS), rng, { layer: 6 }));

  // River band with a little bridge.
  els.push(element('river', W / 2, 414, W / 2, '#3fa8d9', '#bfeaff', rng, { layer: 4, mutable: false }));
  els.push(element('bridge', rng.range(180, 420), 408, rng.range(52, 68), '#b87a45', '#8a5a30', rng, { layer: 7 }));

  // Lanterns on posts — they light up as the garden grows.
  for (let i = 0; i < 3; i++)
    els.push(element('lantern', rng.range(50, W - 50), rng.range(356, 392), rng.range(17, 23),
      '#ffcf5b', '#e84a5f', rng, { layer: 8, r: 20 }));

  // Ground garden: flowers, mushrooms, rocks, pumpkins in season.
  for (let i = 0; i < 14; i++)
    els.push(element('flower', rng.range(24, W - 24), rng.range(384, 448), rng.range(11, 17),
      rng.pick(FLOWER_COLORS), '#fff3b8', rng, { layer: 8, r: 16 }));
  for (let i = 0; i < 3; i++)
    els.push(element('mushroom', rng.range(36, W - 36), rng.range(378, 438), rng.range(15, 22),
      rng.pick(['#e84a5f', '#f28a2e', '#b87aff']), '#ffffff', rng, { layer: 8, r: 19 }));
  for (let i = 0; i < 3; i++)
    els.push(element('rock', rng.range(36, W - 36), rng.range(386, 444), rng.range(15, 24),
      '#9aa8b8', '#6a7a8c', rng, { layer: 7, r: 20 }));
  if (biome.name === 'Pumpkin Hollow') for (let i = 0; i < 4; i++)
    els.push(element('pumpkin', rng.range(40, W - 40), rng.range(392, 446), rng.range(16, 24),
      '#ff8a1e', '#2e7a3f', rng, { layer: 8, r: 21 }));

  // Animals and butterflies bring it alive.
  for (let i = 0; i < 2; i++)
    els.push(element(rng.pick(['rabbit', 'fox', 'cat']), rng.range(60, W - 60), rng.range(392, 440),
      rng.range(19, 26), rng.pick(['#ffffff', '#f28a4a', '#8a8a9e', '#ffd9a3']), '#ff9ecb', rng, { layer: 9, r: 23 }));
  for (let i = 0; i < 3; i++)
    els.push(element('butterfly', rng.range(50, W - 50), rng.range(250, 380), rng.range(12, 17),
      rng.pick(FLOWER_COLORS), '#2a3a5a', rng, { layer: 9, r: 17 }));

  els.sort((a, b) => a.layer - b.layer);
  return { biome, biomeIndex, layoutIndex, elements: els };
}

/** Count proof for the title numbers: every biome × layout really generates a scene. */
export function countAllScenes() {
  let scenes = 0, elements = 0;
  for (let b = 0; b < BIOME_COUNT; b++) for (let l = 0; l < LAYOUTS_PER_BIOME; l++) {
    const scene = generateScene(b, l);
    scenes++;
    elements += scene.elements.length;
  }
  return { scenes, elements, biomes: BIOME_COUNT, layoutsPerBiome: LAYOUTS_PER_BIOME };
}
