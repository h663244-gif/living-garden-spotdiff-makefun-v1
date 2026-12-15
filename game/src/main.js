// main.js — game state and flow: levels, timer, finds that bloom, hints, settlement.

import { CLICK_TOLERANCE, LEVEL_COUNT, PANEL, SCORE, VIEW, levelConfig, sceneForLevel } from './config.js';
import { generateScene } from './worlds.js';
import { plantDifferences } from './mutations.js';
import { BUTTONS, drawGame } from './render.js';
import { attachInput, inside } from './input.js';
import { shotPlan } from './shots.js';
import * as sound from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = {
  screen: 'menu', level: 1, runSeed: 0, biome: null, sceneNumber: 1,
  original: [], twin: [], differences: [], foundCount: 0,
  seconds: 180, timeLeft: 180, elapsed: 0, score: 0, combo: 0, hintsLeft: 3,
  growth: 0, growthTarget: 0, message: '', messageUntil: 0,
  wrongMarks: [], hintMark: null, stars: 0, paused: false,
  cursor: { x: 300, y: 230, visible: false }, now: performance.now(),
  announcedGrowth: 0,
};

function startLevel(level, runSeed = state.runSeed) {
  const cfg = levelConfig(level);
  const where = sceneForLevel(level, runSeed);
  const scene = generateScene(where.biomeIndex, where.layoutIndex);
  const planted = plantDifferences(scene, cfg.differences, cfg.subtlety, 9000 + level * 131 + runSeed * 17);
  Object.assign(state, {
    level: cfg.level, runSeed, biome: scene.biome, sceneNumber: where.sceneNumber,
    original: planted.original, twin: planted.twin, differences: planted.differences,
    foundCount: 0, seconds: cfg.seconds, timeLeft: cfg.seconds, elapsed: 0,
    combo: 0, hintsLeft: cfg.hints, growth: 0, growthTarget: 0,
    message: '', wrongMarks: [], hintMark: null, stars: 0, paused: false,
    announcedGrowth: 0,
  });
  for (const el of state.twin) el.baseS = el.s;
  announce(`${scene.biome.name}, level ${cfg.level}. Find ${cfg.differences} differences.`);
}

function announce(text) { statusEl.textContent = text; }
function say(text, ms = 2600) { state.message = text; state.messageUntil = state.now + ms; announce(text); }

function markAt(x, y) {
  if (state.screen !== 'playing' || state.paused) return;
  const hit = state.differences.find((d) => !d.found && Math.hypot(d.x - x, d.y - y) <= Math.max(CLICK_TOLERANCE, d.r));
  if (hit) {
    hit.found = true;
    hit.foundAt = state.now;
    state.foundCount++;
    state.combo++;
    const gained = SCORE.find + (state.combo - 1) * SCORE.comboStep;
    state.score += gained;
    state.growthTarget = state.foundCount / state.differences.length;
    sound.playBloom(state.combo);
    const left = state.differences.length - state.foundCount;
    say(left ? `🌸 ${hit.label} It bloomed! +${gained} · ${left} left` : `🌻 ${hit.label} The garden is in full bloom!`);
    if (left === 0) winLevel();
  } else {
    state.combo = 0;
    state.timeLeft = Math.max(0, state.timeLeft - SCORE.wrongPenaltySeconds);
    state.wrongMarks.push({ x, y, at: state.now });
    sound.playWrong();
    say(`🍂 Not a difference — −${SCORE.wrongPenaltySeconds}s. Keep looking!`);
    if (state.timeLeft <= 0) loseLevel();
  }
}

function winLevel() {
  state.screen = 'won';
  state.score += Math.ceil(state.timeLeft) * SCORE.secondBonus;
  const ratio = state.timeLeft / state.seconds;
  state.stars = ratio > 0.45 ? 3 : ratio > 0.2 ? 2 : 1;
  sound.playWin();
  try { localStorage.setItem('living-garden-level', String(Math.min(LEVEL_COUNT, state.level + 1))); } catch { /* private mode */ }
  announce(`Level complete with ${state.stars} stars. Score ${state.score}.`);
}

function loseLevel() {
  state.screen = 'lost';
  sound.playLose();
  // Reveal the hiding places so the loss teaches the eye.
  for (const d of state.differences) if (!d.found) { d.found = true; d.foundAt = state.now; }
  announce('Time up. The remaining differences are circled.');
}

function useHint() {
  if (state.screen !== 'playing' || state.paused) return;
  const hiding = state.differences.filter((d) => !d.found);
  if (!hiding.length) return;
  if (state.hintsLeft <= 0) { say('💡 No hints left this level — trust your eyes!'); return; }
  state.hintsLeft--;
  state.score = Math.max(0, state.score - SCORE.hintCost);
  const target = hiding[Math.floor(Math.random() * hiding.length)];
  state.hintMark = { x: target.x, y: target.y, until: state.now + 3200 };
  sound.playHint();
  say('💡 Something in the blue ring is different…');
}

function onPointer(point) {
  sound.playClick();
  if (state.screen === 'menu') {
    if (inside(point, BUTTONS.play)) { state.screen = 'playing'; startLevel(state.level); }
    return;
  }
  if (state.screen === 'won') {
    if (inside(point, BUTTONS.next)) { state.screen = 'playing'; startLevel(state.level >= LEVEL_COUNT ? 1 : state.level + 1); }
    return;
  }
  if (state.screen === 'lost') {
    if (inside(point, BUTTONS.retry)) { state.screen = 'playing'; startLevel(state.level); }
    return;
  }
  if (inside(point, BUTTONS.hint)) return useHint();
  if (inside(point, BUTTONS.pause)) { state.paused = !state.paused; return; }
  if (inside(point, BUTTONS.restart)) return startLevel(state.level);
  if (inside(point, BUTTONS.shuffle)) return startLevel(state.level, (state.runSeed + 1) % 40);
  for (const panelX of [PANEL.leftX, PANEL.rightX]) {
    const x = point.x - panelX, y = point.y - PANEL.top;
    if (x >= 0 && x <= PANEL.width && y >= 0 && y <= PANEL.height) return markAt(x, y);
  }
}

function onKey(key) {
  const step = 26;
  if (key.startsWith('Arrow')) {
    state.cursor.visible = true;
    if (key === 'ArrowLeft') state.cursor.x = Math.max(16, state.cursor.x - step);
    if (key === 'ArrowRight') state.cursor.x = Math.min(PANEL.width - 16, state.cursor.x + step);
    if (key === 'ArrowUp') state.cursor.y = Math.max(16, state.cursor.y - step);
    if (key === 'ArrowDown') state.cursor.y = Math.min(PANEL.height - 16, state.cursor.y + step);
  } else if (key === 'Enter' || key === ' ') {
    if (state.screen === 'menu') { state.screen = 'playing'; startLevel(state.level); }
    else if (state.screen === 'won') { state.screen = 'playing'; startLevel(state.level >= LEVEL_COUNT ? 1 : state.level + 1); }
    else if (state.screen === 'lost') { state.screen = 'playing'; startLevel(state.level); }
    else markAt(state.cursor.x, state.cursor.y);
  } else if (key === 'h' || key === 'H') useHint();
  else if (key === 'p' || key === 'P') state.paused = !state.paused;
  else if (key === 'm' || key === 'M') { sound.setMuted(!sound.isMuted()); say(sound.isMuted() ? '🔇 Sound off' : '🔊 Sound on'); }
  else if (key === 'r' || key === 'R') { if (state.screen === 'playing') startLevel(state.level); }
}

function update(dt) {
  if (state.message && state.now > state.messageUntil) state.message = '';
  // Growth eases toward the found fraction: blooms sprout over ~a second.
  state.growth += (state.growthTarget - state.growth) * Math.min(1, dt * 2.4);
  if (state.screen !== 'playing' || state.paused) return;
  state.elapsed += dt;
  state.timeLeft -= dt;
  // The living twist: unfound differences slowly grow bolder while you hunt.
  const boldness = 1 + Math.min(0.24, state.elapsed / 420);
  for (const d of state.differences) {
    if (d.found) continue;
    const el = state.twin.find((e) => e.id === d.elementId);
    if (el && el.baseS) el.s = el.baseS * boldness;
  }
  if (state.elapsed > 45 && state.announcedGrowth < 1) {
    state.announcedGrowth = 1;
    say('🌿 The hiding differences are growing bolder…');
  }
  if (state.timeLeft <= 0) { state.timeLeft = 0; loseLevel(); }
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();
attachInput(canvas, { onPointer, onKey });

// Boot: resume progress, or pose deterministically for a screenshot.
try {
  const saved = Number(localStorage.getItem('living-garden-level'));
  if (saved >= 1 && saved <= LEVEL_COUNT) state.level = saved;
} catch { /* private mode */ }
startLevel(state.level);
const plan = shotPlan(window.location.search);
if (plan) {
  startLevel(plan.level, plan.seed % 40);
  state.screen = plan.screen;
  state.score = plan.score;
  state.combo = plan.combo;
  state.hintsLeft = plan.hintsLeft;
  state.timeLeft = plan.timeLeft;
  state.stars = plan.stars || 0;
  const toFind = Math.min(plan.found, state.differences.length);
  state.differences.slice(0, toFind).forEach((d, i) => { d.found = true; d.foundAt = performance.now() - 900 - i * 60; });
  state.foundCount = toFind;
  state.growth = state.growthTarget = toFind / state.differences.length;
  if (plan.showHint) {
    const hiding = state.differences.find((d) => !d.found);
    if (hiding) state.hintMark = { x: hiding.x, y: hiding.y, until: performance.now() + 60000 };
  }
  if (plan.screen === 'playing') say(`🌸 ${state.foundCount} bloomed — ${state.differences.length - state.foundCount} still hiding!`, 60000);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.now = now;
  if (!plan) update(dt);
  else state.growth = state.growthTarget;
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
