// render.js — all drawing: twin living scenes, HUD, found-bloom markers, garden growth, overlays.

import { GAME_TAGLINE, GAME_TITLE, HOOK_LINE, PANEL, SEASONS, VIEW } from './config.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BUTTONS = {
  hint: { x: 1010, y: 636, w: 118, h: 52, label: 'Hint (H)' },
  pause: { x: 1140, y: 636, w: 116, h: 52, label: 'Pause' },
  restart: { x: 24, y: 636, w: 128, h: 52, label: 'Restart' },
  shuffle: { x: 164, y: 636, w: 170, h: 52, label: 'New scene' },
  play: { x: 490, y: 470, w: 300, h: 72, label: 'Play' },
  next: { x: 490, y: 486, w: 300, h: 68, label: 'Next level' },
  retry: { x: 490, y: 486, w: 300, h: 68, label: 'Try again' },
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function text(ctx, str, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function chip(ctx, x, y, w, h, fill) {
  rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
}

export function drawGame(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#1d3a2a'); grad.addColorStop(1, '#0f2418');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Decorative vines along the frame.
  for (let i = 0; i < 26; i++) {
    const x = 24 + i * 49, sway = Math.sin(state.now / 900 + i) * 3;
    circle(ctx, x, 8 + sway, 7, i % 3 ? '#2e7a46' : '#ff8fb8');
    circle(ctx, x, VIEW.height - 6 - sway, 7, i % 3 ? '#2e7a46' : '#ffd23f');
  }
  drawHud(ctx, state);
  drawPanel(ctx, state, state.original, PANEL.leftX, 'ORIGINAL');
  drawPanel(ctx, state, state.twin, PANEL.rightX, 'LIVING TWIN — it grows!');
  drawGardenMeter(ctx, state);
  drawButtons(ctx, state);
  if (state.screen === 'menu') drawMenu(ctx, state);
  if (state.screen === 'won') drawSettlement(ctx, state, true);
  if (state.screen === 'lost') drawSettlement(ctx, state, false);
  if (state.paused && state.screen === 'playing') drawPaused(ctx);
}

function drawHud(ctx, state) {
  text(ctx, 'LIVING GARDEN', 26, 34, 27, '#b8ffc9', 'left', 900);
  text(ctx, GAME_TAGLINE, 26, 62, 15, '#d8f0dc', 'left', 700);
  // The counter: the most important readout, big and central.
  const left = state.differences.length - state.foundCount;
  chip(ctx, 400, 12, 480, 56, '#fff7d8');
  text(ctx, `${state.foundCount} found  ·  ${left} left`, 640, 41, 36, '#1d4a2a');
  // Timer + score.
  const urgent = state.timeLeft <= 20 && state.screen === 'playing';
  chip(ctx, 912, 12, 160, 56, urgent ? '#ff5d5d' : '#274a36');
  const mm = Math.floor(Math.max(0, state.timeLeft) / 60);
  const ss = String(Math.floor(Math.max(0, state.timeLeft) % 60)).padStart(2, '0');
  text(ctx, `⏱ ${mm}:${ss}`, 992, 41, 30, '#ffffff');
  chip(ctx, 1084, 12, 172, 56, '#274a36');
  text(ctx, `★ ${state.score}`, 1170, 41, 28, '#ffd23f');
  // Timer bar.
  rr(ctx, 912, 74, 344, 10, 5); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
  rr(ctx, 912, 74, 344 * Math.max(0, state.timeLeft / state.seconds), 10, 5);
  ctx.fillStyle = urgent ? '#ff5d5d' : '#7ae08a'; ctx.fill();
  // Hook banner + level identity.
  chip(ctx, 330, 76, 620, 34, '#ff5d8f');
  text(ctx, `🌸 ${HOOK_LINE}`, 640, 94, 19, '#ffffff');
  text(ctx, `Level ${state.level}/60 · ${state.biome.name}`, 26, 94, 18, '#ffffff', 'left', 900);
  text(ctx, `scene #${state.sceneNumber}/480`, 1254, 94, 16, '#cfe8d4', 'right', 700);
}

function drawPanel(ctx, state, elements, panelX, label) {
  const { top, width, height } = PANEL;
  ctx.save();
  rr(ctx, panelX - 4, top - 4, width + 8, height + 8, 20);
  ctx.fillStyle = '#fff7d8'; ctx.fill();
  rr(ctx, panelX, top, width, height, 16); ctx.clip();
  ctx.translate(panelX, top);
  drawSceneBackdrop(ctx, state);
  for (const el of elements) drawElement(ctx, el, state);
  drawGrowthLayer(ctx, state);
  drawMarkers(ctx, state);
  ctx.restore();
  chip(ctx, panelX + width / 2 - 150, top + height - 17, 300, 34, 'rgba(20,40,28,0.88)');
  text(ctx, label, panelX + width / 2, top + height, 17, '#ffffff');
}

function drawSceneBackdrop(ctx, state) {
  const { biome } = state;
  const sky = ctx.createLinearGradient(0, 0, 0, PANEL.height);
  sky.addColorStop(0, biome.sky[0]); sky.addColorStop(0.62, biome.sky[1]); sky.addColorStop(0.63, biome.ground);
  sky.addColorStop(1, biome.ground);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, PANEL.width, PANEL.height);
  // Garden bed stripes so the ground reads as planted rows.
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  for (let i = 0; i < 5; i++) ctx.fillRect(0, 372 + i * 20, PANEL.width, 7);
}

function drawElement(ctx, el, state) {
  if (el.hidden) return;
  ctx.save();
  ctx.translate(el.x, el.y);
  if (el.glow || (el.kind === 'lantern' && state.growth > 0.25)) {
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, el.s * 1.5);
    halo.addColorStop(0, 'rgba(255,230,140,0.75)'); halo.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, el.s * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.rotate(el.rot || 0);
  ctx.scale((el.flip || 1) * (el.scaleX || 1), el.scaleY || 1);
  if (el.dim) ctx.globalAlpha = 0.42;
  const painter = PAINTERS[el.kind] || PAINTERS.rock;
  painter(ctx, el, state);
  if (el.twin) { ctx.save(); ctx.translate(el.s * 0.85, el.s * 0.18); ctx.scale(0.72, 0.72); painter(ctx, el, state); ctx.restore(); }
  ctx.restore();
  drawElementOverlays(ctx, el, state);
}

function drawElementOverlays(ctx, el, state) {
  ctx.save();
  ctx.translate(el.x, el.y);
  if (el.pattern) {
    ctx.save();
    ctx.beginPath(); ctx.arc(0, -el.s * 0.25, el.s * 0.62, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    if (el.pattern === 1) for (let i = -3; i < 4; i++) ctx.fillRect(-el.s, i * el.s * 0.34 - 3, el.s * 2, 6);
    if (el.pattern === 2) for (let i = 0; i < 9; i++) circle(ctx, Math.cos(i * 2.4) * el.s * 0.42, -el.s * 0.25 + Math.sin(i * 2.4) * el.s * 0.42, 4.5, 'rgba(255,255,255,0.9)');
    if (el.pattern === 3) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++)
      if ((i + j) % 2 === 0) ctx.fillRect(i * el.s * 0.36, -el.s * 0.25 + j * el.s * 0.36, el.s * 0.36, el.s * 0.36);
    ctx.restore();
  }
  if (el.outline) {
    ctx.lineWidth = 5; ctx.strokeStyle = '#1d2a4a';
    ctx.beginPath(); ctx.arc(0, -el.s * 0.25, el.s * 0.66, 0, Math.PI * 2); ctx.stroke();
  }
  if (el.ring) {
    ctx.lineWidth = 6; ctx.strokeStyle = '#ffd23f';
    ctx.beginPath(); ctx.ellipse(0, el.s * 0.42, el.s * 0.8, el.s * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (el.sparkle) for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + state.now / 400;
    drawSparkle(ctx, Math.cos(a) * el.s * 0.8, -el.s * 0.3 + Math.sin(a) * el.s * 0.55, 7, '#fff3b8');
  }
  drawAccessory(ctx, el);
  ctx.restore();
}

function drawAccessory(ctx, el) {
  const top = -el.s * 0.95;
  if (el.accessory === 'star') drawSparkle(ctx, 0, top, 15, '#ffd23f');
  if (el.accessory === 'hat') {
    ctx.fillStyle = '#7a5fb8'; ctx.beginPath();
    ctx.moveTo(-16, top + 12); ctx.lineTo(0, top - 26); ctx.lineTo(16, top + 12); ctx.closePath(); ctx.fill();
    circle(ctx, 0, top - 28, 6, '#ffd23f');
  }
  if (el.accessory === 'bow') {
    ctx.fillStyle = '#ff5d8f';
    ctx.beginPath(); ctx.ellipse(-11, top, 12, 7, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(11, top, 12, 7, 0.5, 0, Math.PI * 2); ctx.fill();
    circle(ctx, 0, top, 5, '#ffd23f');
  }
  if (el.accessory === 'halo') {
    ctx.lineWidth = 5; ctx.strokeStyle = '#ffe98a';
    ctx.beginPath(); ctx.ellipse(0, top - 4, 17, 6, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (el.accessory === 'crown') {
    ctx.fillStyle = '#ffd23f'; ctx.beginPath();
    ctx.moveTo(-17, top + 10); ctx.lineTo(-17, top - 8); ctx.lineTo(-8, top + 2); ctx.lineTo(0, top - 14);
    ctx.lineTo(8, top + 2); ctx.lineTo(17, top - 8); ctx.lineTo(17, top + 10); ctx.closePath(); ctx.fill();
  }
  if (el.accessory === 'scarf') {
    rr(ctx, -el.s * 0.5, -el.s * 0.32, el.s, 11, 5); ctx.fillStyle = '#e84a5f'; ctx.fill();
    rr(ctx, el.s * 0.22, -el.s * 0.32, 11, el.s * 0.55, 5); ctx.fillStyle = '#ff8a3f'; ctx.fill();
  }
}

function drawSparkle(ctx, x, y, r, color) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, rad = i % 2 ? r * 0.38 : r;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fill(); ctx.restore();
}

/** The living part: every find sprouts new blooms along the garden bed in BOTH panels. */
function drawGrowthLayer(ctx, state) {
  const blooms = Math.round(state.growth * 26);
  const colors = ['#ff5d8f', '#ffd23f', '#ff8a3f', '#b87aff', '#ffffff'];
  for (let i = 0; i < blooms; i++) {
    const x = 18 + (i * 53) % 566;
    const y = 436 - ((i * 29) % 34);
    const sway = Math.sin(state.now / 600 + i * 1.7) * 2;
    ctx.strokeStyle = '#1e6b34'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.quadraticCurveTo(x + sway, y + 6, x + sway, y); ctx.stroke();
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      circle(ctx, x + sway + Math.cos(a) * 6, y + Math.sin(a) * 6, 5.5, colors[i % colors.length]);
    }
    circle(ctx, x + sway, y, 4, '#fff3b8');
  }
  if (state.growth >= 0.99) for (let i = 0; i < 14; i++)
    drawSparkle(ctx, 30 + (i * 83) % 540, 60 + (i * 47) % 240, 9, '#ffe98a');
}

/** Found = gold ring + blooming flower badge on both panels; hint and wrong marks too. */
function drawMarkers(ctx, state) {
  for (const d of state.differences) {
    if (!d.found) continue;
    const age = Math.min(1, (state.now - d.foundAt) / 450);
    const pop = 1 + Math.sin(age * Math.PI) * 0.35;
    ctx.lineWidth = 6; ctx.strokeStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * pop, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * pop + 5, 0, Math.PI * 2); ctx.stroke();
    // Bloom badge at the ring's top-right: the difference literally flowered.
    const bx = d.x + d.r * 0.72, by = d.y - d.r * 0.72;
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * Math.PI * 2 + state.now / 2400;
      circle(ctx, bx + Math.cos(a) * 8, by + Math.sin(a) * 8, 7, '#ff5d8f');
    }
    circle(ctx, bx, by, 5.5, '#ffd23f');
    text(ctx, '✓', d.x, d.y + d.r + 13, 19, '#ffffff');
  }
  if (state.hintMark && state.now < state.hintMark.until) {
    const pulse = 1 + Math.sin(state.now / 130) * 0.16;
    ctx.lineWidth = 5; ctx.setLineDash([10, 8]); ctx.strokeStyle = '#4ac9ff';
    ctx.beginPath(); ctx.arc(state.hintMark.x, state.hintMark.y, 52 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, '?', state.hintMark.x, state.hintMark.y - 62, 30, '#4ac9ff');
  }
  for (const w of state.wrongMarks) {
    if (state.now - w.at > 700) continue;
    ctx.lineWidth = 6; ctx.strokeStyle = '#ff4a4a'; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w.x - 13, w.y - 13); ctx.lineTo(w.x + 13, w.y + 13);
    ctx.moveTo(w.x + 13, w.y - 13); ctx.lineTo(w.x - 13, w.y + 13);
    ctx.stroke();
  }
  if (state.cursor.visible && state.screen === 'playing') {
    ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(state.cursor.x, state.cursor.y, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#ff5d8f';
    ctx.beginPath(); ctx.arc(state.cursor.x, state.cursor.y, 29, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawGardenMeter(ctx, state) {
  text(ctx, 'GARDEN GROWTH', 24, 606, 16, '#b8ffc9', 'left', 900);
  const season = SEASONS[Math.min(SEASONS.length - 1, Math.floor(state.growth * SEASONS.length))];
  text(ctx, `🌱 ${season} — ${Math.round(state.growth * 100)}% grown`, 990, 606, 17, '#ffd9ec', 'right', 800);
  rr(ctx, 24, 618, 1232, 14, 7); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
  if (state.growth > 0) {
    const grad = ctx.createLinearGradient(24, 0, 1256, 0);
    grad.addColorStop(0, '#7ae08a'); grad.addColorStop(0.6, '#ffd23f'); grad.addColorStop(1, '#ff5d8f');
    rr(ctx, 24, 618, 1232 * state.growth, 14, 7); ctx.fillStyle = grad; ctx.fill();
  }
  // Message line, centre bottom.
  if (state.message) text(ctx, state.message, 640, 662, 22, '#ffffff');
  else text(ctx, 'Click a difference in either picture · arrows + Enter work too · wrong click −5s',
    640, 662, 17, '#cfe8d4', 'center', 700);
  if (state.combo > 1) text(ctx, `COMBO ×${state.combo}`, 640, 694, 20, '#ffd23f');
}

function drawButtons(ctx, state) {
  if (state.screen !== 'playing') return;
  const draw = (b, label, fill) => {
    rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.stroke();
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2, 19, '#ffffff');
  };
  draw(BUTTONS.restart, '↻ Restart', '#33543f');
  draw(BUTTONS.shuffle, '🎲 New scene', '#33543f');
  draw(BUTTONS.hint, `💡 Hint ×${state.hintsLeft}`, state.hintsLeft ? '#b8860b' : '#5a5a5a');
  draw(BUTTONS.pause, state.paused ? '▶ Resume' : '⏸ Pause', '#33543f');
}

function overlay(ctx) {
  ctx.fillStyle = 'rgba(10,26,16,0.62)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
function bigButton(ctx, b, label) {
  rr(ctx, b.x, b.y, b.w, b.h, 20); ctx.fillStyle = '#ff5d8f'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  text(ctx, label, b.x + b.w / 2, b.y + b.h / 2, 30, '#ffffff');
}

function drawMenu(ctx, state) {
  overlay(ctx);
  rr(ctx, 240, 120, 800, 470, 28); ctx.fillStyle = '#fff7d8'; ctx.fill();
  text(ctx, '🌸 LIVING GARDEN 🌸', 640, 178, 46, '#1d4a2a', 'center', 900);
  text(ctx, GAME_TITLE, 640, 228, 27, '#d94a7a');
  text(ctx, GAME_TAGLINE, 640, 266, 21, '#33543f');
  const lines = [
    'Two near-identical living pictures. Find every sneaky change.',
    'Each find BLOOMS: flowers sprout, lanterns light, seasons turn.',
    'Unfound changes slowly grow bolder as the clock runs down.',
    'Click either picture · H = hint · arrows + Enter · wrong = −5s',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 316 + i * 34, 20, '#274a36', 'center', 700));
  bigButton(ctx, BUTTONS.play, `▶  Play level ${state.level}`);
  text(ctx, '12 biomes · 480 seeded scenes · 36 kinds of change', 640, 568, 16, '#6a7a6a', 'center', 700);
}

function drawSettlement(ctx, state, won) {
  overlay(ctx);
  rr(ctx, 340, 150, 600, 410, 28); ctx.fillStyle = '#fff7d8'; ctx.fill();
  text(ctx, won ? '🌻 GARDEN IN FULL BLOOM!' : '🌧 The garden rests…', 640, 212, 36, won ? '#1d4a2a' : '#5a3a3a', 'center', 900);
  if (won) {
    for (let i = 0; i < 3; i++)
      text(ctx, i < state.stars ? '★' : '☆', 580 + i * 60, 272, 54, i < state.stars ? '#ffb800' : '#c9c9b8');
    text(ctx, `All ${state.differences.length} differences found · ${Math.ceil(state.timeLeft)}s to spare`, 640, 326, 21, '#33543f');
  } else {
    const left = state.differences.length - state.foundCount;
    text(ctx, `Time up — ${left} difference${left === 1 ? '' : 's'} still hiding`, 640, 272, 23, '#5a3a3a');
    text(ctx, `You grew the garden ${Math.round(state.growth * 100)}%`, 640, 312, 21, '#33543f');
  }
  text(ctx, `Score ${state.score} · Level ${state.level}/60 · ${state.biome.name}`, 640, 366, 21, '#274a36');
  text(ctx, `${state.foundCount} found · ${state.differences.length - state.foundCount} left`, 640, 402, 20, '#d94a7a');
  bigButton(ctx, won ? BUTTONS.next : BUTTONS.retry, won ? 'Next level ▶' : 'Try again ↻');
}

function drawPaused(ctx) {
  overlay(ctx);
  text(ctx, '⏸ Paused — press P to resume', 640, 360, 40, '#ffffff', 'center', 900);
}

// ---- element painters (each draws centred near 0,0; ground kinds sit on y≈+s*0.6) ----
const PAINTERS = {
  sun(ctx, el) {
    ctx.strokeStyle = el.accent; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * el.s * 0.78, Math.sin(a) * el.s * 0.78);
      ctx.lineTo(Math.cos(a) * el.s * 1.12, Math.sin(a) * el.s * 1.12);
      ctx.stroke();
    }
    circle(ctx, 0, 0, el.s * 0.68, el.color);
    circle(ctx, -el.s * 0.22, -el.s * 0.08, 3.4, '#8a5a10');
    circle(ctx, el.s * 0.22, -el.s * 0.08, 3.4, '#8a5a10');
    ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, el.s * 0.08, el.s * 0.3, 0.25, Math.PI - 0.25); ctx.stroke();
  },
  moon(ctx, el) {
    circle(ctx, 0, 0, el.s * 0.72, el.color);
    circle(ctx, el.s * 0.34, -el.s * 0.18, el.s * 0.6, 'rgba(30,42,90,0.92)');
    circle(ctx, -el.s * 0.3, el.s * 0.22, 4, '#e8d89a');
    circle(ctx, -el.s * 0.12, -el.s * 0.34, 3, '#e8d89a');
  },
  star(ctx, el) { drawSparkle(ctx, 0, 0, el.s, el.color); },
  cloud(ctx, el) {
    ctx.fillStyle = el.color;
    for (const [x, y, r] of [[-0.55, 0.12, 0.42], [0, -0.16, 0.55], [0.55, 0.1, 0.44], [0.1, 0.22, 0.5]])
      circle(ctx, x * el.s, y * el.s, r * el.s, el.color);
    rr(ctx, -el.s * 0.85, el.s * 0.05, el.s * 1.7, el.s * 0.42, el.s * 0.2);
    ctx.fillStyle = el.accent; ctx.globalAlpha *= 0.55; ctx.fill(); ctx.globalAlpha /= 0.55;
  },
  bird(ctx, el) {
    ctx.strokeStyle = el.color; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-el.s * 0.5, 0, el.s * 0.55, Math.PI * 1.12, Math.PI * 1.92); ctx.stroke();
    ctx.beginPath(); ctx.arc(el.s * 0.5, 0, el.s * 0.55, Math.PI * 1.08, Math.PI * 1.88); ctx.stroke();
    circle(ctx, 0, el.s * 0.12, 4, el.accent);
  },
  rainbow(ctx, el) {
    const bands = ['#ff5d5d', '#ff9a3f', '#ffd23f', '#5dc95d', '#4a9aff', '#b87aff'];
    bands.forEach((c, i) => {
      ctx.lineWidth = 11; ctx.strokeStyle = c; ctx.globalAlpha *= 0.75;
      ctx.beginPath(); ctx.arc(0, 0, el.s - i * 12, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha /= 0.75;
    });
  },
  mountain(ctx, el) {
    ctx.fillStyle = el.color; ctx.beginPath();
    ctx.moveTo(-el.s, el.s * 0.62); ctx.lineTo(0, -el.s * 0.95); ctx.lineTo(el.s, el.s * 0.62); ctx.closePath(); ctx.fill();
    ctx.fillStyle = el.accent; ctx.beginPath();
    ctx.moveTo(-el.s * 0.26, -el.s * 0.52); ctx.lineTo(0, -el.s * 0.95); ctx.lineTo(el.s * 0.26, -el.s * 0.52);
    ctx.lineTo(el.s * 0.1, -el.s * 0.4); ctx.lineTo(0, -el.s * 0.54); ctx.lineTo(-el.s * 0.12, -el.s * 0.4);
    ctx.closePath(); ctx.fill();
  },
  hill(ctx, el) {
    ctx.fillStyle = el.color;
    ctx.beginPath(); ctx.ellipse(0, el.s * 0.34, el.s, el.s * 0.42, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-el.s, el.s * 0.3, el.s * 2, el.s * 0.5);
  },
  river(ctx, el) {
    ctx.fillStyle = el.color; ctx.fillRect(-el.s, -16, el.s * 2, 34);
    ctx.strokeStyle = el.accent; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const x = -el.s + 40 + i * 68;
      ctx.beginPath(); ctx.moveTo(x, -6 + (i % 3) * 8); ctx.quadraticCurveTo(x + 16, -12 + (i % 3) * 8, x + 34, -6 + (i % 3) * 8); ctx.stroke();
    }
  },
  bridge(ctx, el) {
    ctx.strokeStyle = el.color; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, el.s * 0.42, el.s * 0.95, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = el.accent;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(i * el.s * 0.26, -el.s * 0.34 + Math.abs(i) * 4);
      ctx.lineTo(i * el.s * 0.26, el.s * 0.24); ctx.stroke();
    }
  },
  house(ctx, el) { drawHouse(ctx, el, 1); },
  cabin(ctx, el) { drawHouse(ctx, el, 1.15); },
  pagoda(ctx, el) {
    ctx.fillStyle = el.color;
    rr(ctx, -el.s * 0.34, -el.s * 0.1, el.s * 0.68, el.s * 0.95, 4); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const y = -el.s * (0.12 + i * 0.42), w = el.s * (0.95 - i * 0.2);
      ctx.fillStyle = el.accent; ctx.beginPath();
      ctx.moveTo(-w, y); ctx.quadraticCurveTo(0, y - el.s * 0.34, w, y);
      ctx.quadraticCurveTo(0, y - el.s * 0.1, -w, y); ctx.fill();
    }
    drawWindows(ctx, el, 0.2);
  },
  windmill(ctx, el) {
    ctx.fillStyle = el.color; ctx.beginPath();
    ctx.moveTo(-el.s * 0.36, el.s * 0.85); ctx.lineTo(-el.s * 0.2, -el.s * 0.5);
    ctx.lineTo(el.s * 0.2, -el.s * 0.5); ctx.lineTo(el.s * 0.36, el.s * 0.85); ctx.closePath(); ctx.fill();
    ctx.fillStyle = el.accent;
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.translate(0, -el.s * 0.62); ctx.rotate((i / 4) * Math.PI * 2 + 0.4);
      rr(ctx, -5, -el.s * 0.85, 14, el.s * 0.85, 6); ctx.fill(); ctx.restore();
    }
    circle(ctx, 0, -el.s * 0.62, 7, '#8a5a30');
    drawWindows(ctx, el, 0.34);
  },
  lighthouse(ctx, el) {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : el.accent;
      const y = el.s * 0.85 - i * el.s * 0.36, w = el.s * (0.42 - i * 0.05);
      ctx.fillRect(-w / 2, y - el.s * 0.36, w, el.s * 0.36);
    }
    rr(ctx, -el.s * 0.26, -el.s * 0.86, el.s * 0.52, el.s * 0.3, 5);
    ctx.fillStyle = '#ffd93f'; ctx.fill();
    ctx.fillStyle = '#2a3a5a'; ctx.beginPath();
    ctx.moveTo(-el.s * 0.34, -el.s * 0.86); ctx.lineTo(0, -el.s * 1.18); ctx.lineTo(el.s * 0.34, -el.s * 0.86);
    ctx.closePath(); ctx.fill();
  },
  waterfall(ctx, el) {
    ctx.fillStyle = '#6a8a7a'; ctx.beginPath();
    ctx.moveTo(-el.s * 0.7, el.s * 0.9); ctx.lineTo(-el.s * 0.5, -el.s * 0.9);
    ctx.lineTo(el.s * 0.5, -el.s * 0.9); ctx.lineTo(el.s * 0.7, el.s * 0.9); ctx.closePath(); ctx.fill();
    const grad = ctx.createLinearGradient(0, -el.s, 0, el.s);
    grad.addColorStop(0, '#bfeaff'); grad.addColorStop(1, '#3fa8d9');
    ctx.fillStyle = grad; ctx.fillRect(-el.s * 0.2, -el.s * 0.9, el.s * 0.4, el.s * 1.8);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 4; i++) circle(ctx, -el.s * 0.24 + i * el.s * 0.16, el.s * 0.92, 8, 'rgba(255,255,255,0.8)');
  },
  boat(ctx, el) {
    ctx.fillStyle = el.accent; ctx.beginPath();
    ctx.moveTo(-el.s * 0.8, el.s * 0.3); ctx.lineTo(el.s * 0.8, el.s * 0.3);
    ctx.lineTo(el.s * 0.52, el.s * 0.72); ctx.lineTo(-el.s * 0.52, el.s * 0.72); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, el.s * 0.3); ctx.lineTo(0, -el.s * 0.95); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath();
    ctx.moveTo(3, -el.s * 0.92); ctx.lineTo(3, el.s * 0.2); ctx.lineTo(el.s * 0.66, el.s * 0.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = el.color; ctx.beginPath();
    ctx.moveTo(-3, -el.s * 0.8); ctx.lineTo(-3, el.s * 0.2); ctx.lineTo(-el.s * 0.52, el.s * 0.2); ctx.closePath(); ctx.fill();
  },
  tree(ctx, el) {
    ctx.fillStyle = '#7a4a28'; ctx.fillRect(-5, el.s * 0.1, 10, el.s * 0.62);
    for (const [x, y, r] of [[0, -el.s * 0.5, 0.62], [-el.s * 0.42, -el.s * 0.18, 0.46], [el.s * 0.42, -el.s * 0.18, 0.46]])
      circle(ctx, x, y, el.s * r, el.color);
    for (let i = 0; i < el.extra + 3; i++) {
      const a = i * 2.39;
      circle(ctx, Math.cos(a) * el.s * 0.48, -el.s * 0.34 + Math.sin(a) * el.s * 0.42, 5, el.accent);
    }
  },
  pine(ctx, el) {
    ctx.fillStyle = '#6a4020'; ctx.fillRect(-5, el.s * 0.34, 10, el.s * 0.4);
    ctx.fillStyle = el.color;
    for (let i = 0; i < 3; i++) {
      const y = el.s * (0.42 - i * 0.42), w = el.s * (0.72 - i * 0.17);
      ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(0, y - el.s * 0.72); ctx.lineTo(w, y); ctx.closePath(); ctx.fill();
    }
    circle(ctx, 0, -el.s * 1.02, 5, el.accent);
  },
  lantern(ctx, el) {
    ctx.strokeStyle = '#4a3325'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, el.s * 1.5); ctx.lineTo(0, -el.s * 0.7);
    ctx.quadraticCurveTo(0, -el.s * 1.05, el.s * 0.5, -el.s * 1.0); ctx.stroke();
    ctx.fillStyle = el.color;
    ctx.beginPath(); ctx.ellipse(el.s * 0.5, -el.s * 0.55, el.s * 0.42, el.s * 0.52, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = el.accent; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(el.s * 0.5, -el.s * 0.55, el.s * 0.2, el.s * 0.52, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = el.accent; ctx.fillRect(el.s * 0.5 - 8, -el.s * 1.14, 16, 7);
  },
  flower(ctx, el) {
    ctx.strokeStyle = '#1e7a34'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, el.s * 1.15); ctx.quadraticCurveTo(3, el.s * 0.5, 0, 0); ctx.stroke();
    ctx.fillStyle = '#2e9e46';
    ctx.beginPath(); ctx.ellipse(-7, el.s * 0.62, 8, 4, -0.6, 0, Math.PI * 2); ctx.fill();
    const petals = 4 + el.extra;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      circle(ctx, Math.cos(a) * el.s * 0.52, Math.sin(a) * el.s * 0.52, el.s * 0.42, el.color);
    }
    circle(ctx, 0, 0, el.s * 0.4, el.accent);
  },
  mushroom(ctx, el) {
    ctx.fillStyle = '#fff3d8'; rr(ctx, -el.s * 0.26, -el.s * 0.1, el.s * 0.52, el.s * 0.72, 7); ctx.fill();
    ctx.fillStyle = el.color;
    ctx.beginPath(); ctx.arc(0, -el.s * 0.05, el.s * 0.78, Math.PI, Math.PI * 2); ctx.fill();
    for (let i = 0; i < el.extra; i++)
      circle(ctx, -el.s * 0.45 + i * el.s * 0.24, -el.s * (0.34 + (i % 2) * 0.24), 4.2, el.accent);
  },
  rock(ctx, el) {
    ctx.fillStyle = el.color; ctx.beginPath();
    ctx.moveTo(-el.s * 0.85, el.s * 0.5); ctx.lineTo(-el.s * 0.5, -el.s * 0.28);
    ctx.lineTo(el.s * 0.1, -el.s * 0.55); ctx.lineTo(el.s * 0.8, -el.s * 0.1);
    ctx.lineTo(el.s * 0.9, el.s * 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = el.accent; ctx.beginPath();
    ctx.moveTo(-el.s * 0.5, -el.s * 0.28); ctx.lineTo(el.s * 0.1, -el.s * 0.55);
    ctx.lineTo(el.s * 0.3, el.s * 0.5); ctx.lineTo(-el.s * 0.2, el.s * 0.5); ctx.closePath(); ctx.fill();
  },
  pumpkin(ctx, el) {
    for (const [x, r] of [[-0.42, 0.52], [0.42, 0.52], [0, 0.62]])
      ctx.beginPath(), ctx.ellipse(x * el.s, 0, el.s * r * 0.78, el.s * r, 0, 0, Math.PI * 2),
      ctx.fillStyle = el.color, ctx.fill();
    ctx.fillStyle = el.accent; ctx.fillRect(-4, -el.s * 0.85, 8, el.s * 0.34);
    ctx.fillStyle = '#ffd93f';
    ctx.beginPath(); ctx.moveTo(-el.s * 0.36, -el.s * 0.12); ctx.lineTo(-el.s * 0.14, -el.s * 0.12);
    ctx.lineTo(-el.s * 0.25, el.s * 0.08); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(el.s * 0.14, -el.s * 0.12); ctx.lineTo(el.s * 0.36, -el.s * 0.12);
    ctx.lineTo(el.s * 0.25, el.s * 0.08); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd93f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, el.s * 0.14, el.s * 0.3, 0.3, Math.PI - 0.3); ctx.stroke();
  },
  rabbit(ctx, el) {
    ctx.fillStyle = el.color;
    ctx.beginPath(); ctx.ellipse(-el.s * 0.24, -el.s * 0.95, el.s * 0.17, el.s * 0.55, -0.16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(el.s * 0.2, -el.s * 0.95, el.s * 0.17, el.s * 0.55, 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = el.accent;
    ctx.beginPath(); ctx.ellipse(-el.s * 0.24, -el.s * 0.95, el.s * 0.08, el.s * 0.36, -0.16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(el.s * 0.2, -el.s * 0.95, el.s * 0.08, el.s * 0.36, 0.16, 0, Math.PI * 2); ctx.fill();
    circle(ctx, 0, -el.s * 0.3, el.s * 0.52, el.color);
    ctx.beginPath(); ctx.ellipse(0, el.s * 0.42, el.s * 0.62, el.s * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = el.color; ctx.fill();
    circle(ctx, -el.s * 0.18, -el.s * 0.38, 3.4, '#2a2a3a');
    circle(ctx, el.s * 0.18, -el.s * 0.38, 3.4, '#2a2a3a');
    circle(ctx, 0, -el.s * 0.2, 4, '#ff8fb8');
  },
  fox(ctx, el) {
    ctx.fillStyle = el.accent;
    ctx.beginPath(); ctx.ellipse(el.s * 0.72, el.s * 0.34, el.s * 0.55, el.s * 0.26, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = el.color;
    ctx.beginPath(); ctx.ellipse(0, el.s * 0.36, el.s * 0.68, el.s * 0.46, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-el.s * 0.52, -el.s * 0.62); ctx.lineTo(-el.s * 0.3, -el.s * 0.18);
    ctx.lineTo(-el.s * 0.08, -el.s * 0.52); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(el.s * 0.08, -el.s * 0.52); ctx.lineTo(el.s * 0.3, -el.s * 0.18);
    ctx.lineTo(el.s * 0.52, -el.s * 0.62); ctx.closePath(); ctx.fill();
    circle(ctx, 0, -el.s * 0.14, el.s * 0.5, el.color);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, el.s * 0.08, el.s * 0.3, el.s * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    circle(ctx, -el.s * 0.18, -el.s * 0.24, 3.4, '#2a2a3a');
    circle(ctx, el.s * 0.18, -el.s * 0.24, 3.4, '#2a2a3a');
    circle(ctx, 0, el.s * 0.02, 4.4, '#2a2a3a');
  },
  cat(ctx, el) {
    ctx.strokeStyle = el.color; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(el.s * 0.5, el.s * 0.6);
    ctx.quadraticCurveTo(el.s * 1.05, el.s * 0.4, el.s * 0.92, -el.s * 0.24); ctx.stroke();
    ctx.fillStyle = el.color;
    ctx.beginPath(); ctx.ellipse(0, el.s * 0.4, el.s * 0.56, el.s * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-el.s * 0.44, -el.s * 0.56); ctx.lineTo(-el.s * 0.2, -el.s * 0.2);
    ctx.lineTo(-el.s * 0.04, -el.s * 0.5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(el.s * 0.04, -el.s * 0.5); ctx.lineTo(el.s * 0.2, -el.s * 0.2);
    ctx.lineTo(el.s * 0.44, -el.s * 0.56); ctx.closePath(); ctx.fill();
    circle(ctx, 0, -el.s * 0.16, el.s * 0.5, el.color);
    circle(ctx, -el.s * 0.18, -el.s * 0.22, 3.6, '#1e5a34');
    circle(ctx, el.s * 0.18, -el.s * 0.22, 3.6, '#1e5a34');
    circle(ctx, 0, -el.s * 0.04, 3.6, '#ff8fb8');
    ctx.strokeStyle = 'rgba(42,42,58,0.7)'; ctx.lineWidth = 2;
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
      ctx.beginPath(); ctx.moveTo(s * el.s * 0.24, -el.s * 0.06 + i * 6);
      ctx.lineTo(s * el.s * 0.62, -el.s * 0.12 + i * 9); ctx.stroke();
    }
  },
  butterfly(ctx, el) {
    ctx.fillStyle = el.color;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(s * el.s * 0.52, -el.s * 0.3, el.s * 0.52, el.s * 0.36, s * -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(s * el.s * 0.44, el.s * 0.3, el.s * 0.42, el.s * 0.3, s * 0.6, 0, Math.PI * 2); ctx.fill();
      circle(ctx, s * el.s * 0.55, -el.s * 0.32, 4, '#ffffff');
    }
    ctx.fillStyle = el.accent;
    ctx.beginPath(); ctx.ellipse(0, 0, el.s * 0.16, el.s * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = el.accent; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -el.s * 0.55); ctx.quadraticCurveTo(-el.s * 0.4, -el.s * 0.95, -el.s * 0.55, -el.s * 0.9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -el.s * 0.55); ctx.quadraticCurveTo(el.s * 0.4, -el.s * 0.95, el.s * 0.55, -el.s * 0.9); ctx.stroke();
  },
};

function drawHouse(ctx, el, scale) {
  const s = el.s * scale;
  ctx.fillStyle = el.color;
  rr(ctx, -s * 0.55, -s * 0.28, s * 1.1, s * 0.95, 5); ctx.fill();
  ctx.fillStyle = el.accent; ctx.beginPath();
  ctx.moveTo(-s * 0.72, -s * 0.24); ctx.lineTo(0, -s * 0.92); ctx.lineTo(s * 0.72, -s * 0.24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5a30'; ctx.fillRect(s * 0.3, -s * 0.86, s * 0.18, s * 0.34);
  ctx.fillStyle = '#7a4a28';
  rr(ctx, -s * 0.15, s * 0.14, s * 0.3, s * 0.53, 9); ctx.fill();
  circle(ctx, s * 0.07, s * 0.42, 3.4, '#ffd23f');
  drawWindows(ctx, el, 0.42, s);
}

function drawWindows(ctx, el, spread, s = el.s) {
  const lit = el.lit || el.glow;
  const positions = [[-spread, 0.02], [spread, 0.02], [-spread, 0.42], [spread, 0.42], [0, -0.34]];
  for (let i = 0; i < Math.min(el.extra, positions.length); i++) {
    const [x, y] = positions[i];
    rr(ctx, x * s - 8, y * s - 8, 16, 16, 3);
    ctx.fillStyle = lit ? '#ffe98a' : '#bfeaff'; ctx.fill();
    ctx.strokeStyle = '#7a4a28'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x * s, y * s - 8); ctx.lineTo(x * s, y * s + 8); ctx.stroke();
  }
}
