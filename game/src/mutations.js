// mutations.js — 36 kinds of sneaky change. Each transforms one element of the twin panel;
// the renderer honours every property a mutation can set, so all 36 are real and visible.

import { makeRng, seedFrom } from './random.js';

const WARM = ['#ff4a4a', '#ff8a1e', '#ffd23f', '#ff5d8f'];
const COOL = ['#3f7fd9', '#2fb3c9', '#7a5fb8', '#2e9e8b'];
const PASTEL = ['#ffc9dd', '#c9e8ff', '#d8ffc9', '#fff3b8'];

// tier 0 = obvious (early levels), 1 = medium, 2 = sneaky (late levels).
export const MUTATION_KINDS = [
  { id: 'vanish', name: 'It vanished!', tier: 0, apply: (el) => { el.hidden = true; } },
  { id: 'appear', name: 'Something appeared!', tier: 0, apply: (el, m, orig) => { orig.hidden = true; } },
  { id: 'recolor-warm', name: 'Turned warm-coloured', tier: 0, apply: (el, m, o, rng) => { el.color = rng.pick(WARM); } },
  { id: 'recolor-cool', name: 'Turned cool-coloured', tier: 0, apply: (el, m, o, rng) => { el.color = rng.pick(COOL); } },
  { id: 'recolor-pastel', name: 'Faded to pastel', tier: 1, apply: (el, m, o, rng) => { el.color = rng.pick(PASTEL); } },
  { id: 'accent-swap', name: 'Its trim changed colour', tier: 1, apply: (el, m, o, rng) => { el.accent = rng.pick([...WARM, ...COOL]); } },
  { id: 'grow', name: 'It grew bigger', tier: 0, apply: (el, m) => { el.s *= 1 + 0.38 * m; } },
  { id: 'shrink', name: 'It shrank', tier: 0, apply: (el, m) => { el.s *= 1 - 0.36 * m; } },
  { id: 'stretch-tall', name: 'It stretched tall', tier: 1, apply: (el, m) => { el.scaleY = 1 + 0.45 * m; } },
  { id: 'squash-wide', name: 'It squashed wide', tier: 1, apply: (el, m) => { el.scaleX = 1 + 0.45 * m; el.scaleY = 1 - 0.2 * m; } },
  { id: 'flip', name: 'It flipped over', tier: 1, apply: (el) => { el.flip = -el.flip; } },
  { id: 'tilt-left', name: 'It tilted left', tier: 2, apply: (el, m) => { el.rot = -0.34 * m; } },
  { id: 'tilt-right', name: 'It tilted right', tier: 2, apply: (el, m) => { el.rot = 0.34 * m; } },
  { id: 'shift-left', name: 'It slid sideways', tier: 2, apply: (el, m) => { el.x -= 26 * m; } },
  { id: 'shift-up', name: 'It floated up', tier: 2, apply: (el, m) => { el.y -= 24 * m; } },
  { id: 'stripes', name: 'It gained stripes', tier: 1, apply: (el) => { el.pattern = 1; } },
  { id: 'dots', name: 'It gained polka dots', tier: 1, apply: (el) => { el.pattern = 2; } },
  { id: 'checker', name: 'It turned checkered', tier: 1, apply: (el) => { el.pattern = 3; } },
  { id: 'star-topper', name: 'A star sprouted on top', tier: 0, apply: (el) => { el.accessory = 'star'; } },
  { id: 'party-hat', name: 'It is wearing a hat', tier: 0, apply: (el) => { el.accessory = 'hat'; } },
  { id: 'bow', name: 'It grew a bow', tier: 1, apply: (el) => { el.accessory = 'bow'; } },
  { id: 'halo', name: 'It gained a halo', tier: 1, apply: (el) => { el.accessory = 'halo'; } },
  { id: 'glow', name: 'It started glowing', tier: 1, apply: (el) => { el.glow = true; } },
  { id: 'dim', name: 'It went dim', tier: 2, apply: (el) => { el.dim = true; } },
  { id: 'sparkle', name: 'It sparkles now', tier: 1, apply: (el) => { el.sparkle = true; } },
  { id: 'bold-outline', name: 'Its outline went bold', tier: 2, apply: (el) => { el.outline = true; } },
  { id: 'extra-petals', name: 'More petals / windows', tier: 2, apply: (el) => { el.extra += 3; } },
  { id: 'fewer-petals', name: 'Fewer petals / windows', tier: 2, apply: (el) => { el.extra = Math.max(1, el.extra - 2); } },
  { id: 'windows-lit', name: 'Its windows lit up', tier: 1, apply: (el) => { el.lit = true; el.glow = true; } },
  { id: 'variant-swap', name: 'Its shape changed', tier: 1, apply: (el) => { el.variant = (el.variant + 1) % 4; } },
  { id: 'double', name: 'It doubled', tier: 0, apply: (el) => { el.twin = true; } },
  { id: 'ring', name: 'A ring appeared around it', tier: 1, apply: (el) => { el.ring = true; } },
  { id: 'crown', name: 'It wears a crown', tier: 0, apply: (el) => { el.accessory = 'crown'; } },
  { id: 'scarf', name: 'It wrapped a scarf', tier: 1, apply: (el) => { el.accessory = 'scarf'; } },
  { id: 'tiny-shift', name: 'It nudged a little', tier: 2, apply: (el, m) => { el.x += 15 * m; el.y += 9 * m; } },
  { id: 'grow-and-glow', name: 'It grew and glows', tier: 0, apply: (el, m) => { el.s *= 1 + 0.3 * m; el.glow = true; } },
];

/**
 * Build the two panels for a scene: clones of the elements plus `count` chosen differences,
 * spread across the picture, with kinds drawn from the tiers the level's subtlety allows.
 */
export function plantDifferences(scene, count, subtlety, seed) {
  const rng = makeRng(seedFrom(seed, scene.biomeIndex, scene.layoutIndex, count));
  const original = scene.elements.map((el) => ({ ...el }));
  const twin = scene.elements.map((el) => ({ ...el }));
  const byId = (list, id) => list.find((el) => el.id === id);

  const maxTier = subtlety < 0.25 ? 1 : 2;
  const minTier = subtlety > 0.65 ? 1 : 0;
  const kindPool = MUTATION_KINDS.filter((k) => k.tier >= minTier && k.tier <= maxTier);

  const candidates = rng.shuffle(scene.elements.filter((el) => el.mutable));
  const chosen = [];
  for (const el of candidates) {
    if (chosen.length >= count) break;
    if (chosen.some((c) => Math.hypot(c.x - el.x, c.y - el.y) < 76)) continue;
    chosen.push(el);
  }
  // If the spread rule starved us (dense scene), top up ignoring distance.
  for (const el of candidates) {
    if (chosen.length >= count) break;
    if (!chosen.includes(el)) chosen.push(el);
  }

  const magnitude = 1 - subtlety * 0.45;
  const usedKinds = new Set();
  const differences = chosen.map((target) => {
    let kind = rng.pick(kindPool);
    for (let tries = 0; tries < 8 && usedKinds.has(kind.id); tries++) kind = rng.pick(kindPool);
    usedKinds.add(kind.id);
    const twinEl = byId(twin, target.id);
    const origEl = byId(original, target.id);
    kind.apply(twinEl, magnitude, origEl, rng);
    return {
      elementId: target.id, kindId: kind.id, label: kind.name,
      x: target.x, y: target.y, r: Math.max(26, target.r + 8), found: false, foundAt: 0,
    };
  });
  return { original, twin, differences };
}

export function mutationKindCount() { return MUTATION_KINDS.length; }
