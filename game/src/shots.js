// shots.js — deterministic screenshot poses (?shot=cover&seed=7) so the cover always shows
// twin pictures, bloomed found markers, several differences still hiding, and the counter.

export function shotPlan(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') || 7);
  const plans = {
    // Cover: mid-hunt in Meadow Dawn, 4 bloomed finds, 4 still hiding.
    cover: { level: 25, seed, found: 4, timeLeft: 96, score: 1450, combo: 4, hintsLeft: 2, screen: 'playing' },
    // A different biome mid-hunt.
    play: { level: 30, seed, found: 4, timeLeft: 74, score: 1200, combo: 3, hintsLeft: 2, screen: 'playing' },
    // Coral Coast with a live hint ring showing.
    hint: { level: 44, seed, found: 5, timeLeft: 58, score: 2100, combo: 5, hintsLeft: 1, screen: 'playing', showHint: true },
    // Full-bloom settlement over the finished twin pictures.
    end: { level: 20, seed, found: 99, timeLeft: 64, score: 2850, combo: 7, hintsLeft: 2, screen: 'won', stars: 3 },
  };
  return plans[shot] || plans.cover;
}
