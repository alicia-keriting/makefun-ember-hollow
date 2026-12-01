// The island itself: a seeded tile map of grass, sand, water and forest, dotted with
// trees, rocks and berry bushes, plus the day/night clock that decides when the wolves
// come. Everything here is pure data; render.js draws it, actors.js walks on it.

import { CFG } from './config.js';
import { mulberry32, hashTile } from './rng.js';

export const TILE = { GRASS: 0, SAND: 1, WATER: 2, PATH: 3 };

export function createWorld(seed) {
  const rand = mulberry32(seed);
  const { worldW: w, worldH: h } = CFG;
  const tiles = new Uint8Array(w * h);
  const features = []; // {kind:'tree'|'rock'|'bush', x, y, hp, regrow}

  const cx = w / 2;
  const cy = h / 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / cx;
      const dy = (y - cy) / cy;
      const island = 1 - Math.sqrt(dx * dx + dy * dy); // 1 at centre, <0 outside
      const wobble = (hashTile(x, y, seed) - 0.5) * 0.35;
      const level = island + wobble;
      let tile = TILE.GRASS;
      if (level < 0.06) tile = TILE.WATER;
      else if (level < 0.13) tile = TILE.SAND;
      tiles[y * w + x] = tile;
    }
  }

  const isLand = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WATER;
  const occupied = new Set();
  const key = (x, y) => `${x},${y}`;

  const scatter = (kind, count, hp) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard++;
      const x = 2 + Math.floor(rand() * (w - 4));
      const y = 2 + Math.floor(rand() * (h - 4));
      if (!isLand(x, y)) continue;
      if (Math.abs(x - cx) < 3 && Math.abs(y - cy) < 3) continue; // keep spawn clear
      if (occupied.has(key(x, y))) continue;
      // trees crowd the middle ring, rocks and bushes are rarer and further out.
      const dist = Math.hypot(x - cx, y - cy);
      if (kind === 'tree' && dist > w * 0.42) continue;
      if (kind === 'rock' && dist < w * 0.16) continue;
      if (kind === 'bush' && (dist < w * 0.12 || rand() > 0.6)) continue;
      occupied.add(key(x, y));
      features.push({ kind, x, y, hp, maxHp: hp, regrow: 0, seed: Math.floor(rand() * 1e9) });
      placed++;
    }
  };

  scatter('tree', 210, CFG.treeHp);
  scatter('rock', 70, CFG.rockHp);
  scatter('bush', 55, 1);

  // A short dirt path out of the clearing makes the spawn read as a camp.
  for (let i = 0; i < 14; i++) {
    const x = Math.floor(cx + i * 0.8);
    const y = Math.floor(cy + Math.sin(i * 0.7) * 2);
    if (isLand(x, y)) tiles[y * w + x] = TILE.PATH;
  }

  return { seed, w, h, tiles, features, rand };
}

export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= world.w || y >= world.h) return TILE.WATER;
  return world.tiles[y * world.w + x];
}

export function walkable(world, x, y) {
  return tileAt(world, Math.floor(x), Math.floor(y)) !== TILE.WATER;
}

export function featureAt(world, tx, ty) {
  for (const f of world.features) {
    if (f.x === tx && f.y === ty && (f.kind !== 'bush' || f.regrow <= 0)) return f;
  }
  return null;
}

// ---- the clock -------------------------------------------------------------
// t is seconds since the world loaded; the cycle is dayLen + nightLen and repeats.
// Returns phase name, a 0..1 light level (1 = full daylight) and the cycle day number.

export function clockState(t) {
  const cycle = CFG.dayLen + CFG.nightLen;
  const day = Math.floor(t / cycle) + 1;
  const within = t % cycle;
  let phase;
  let light;
  if (within < CFG.dayLen - CFG.duskLen) {
    phase = 'day';
    light = 1;
  } else if (within < CFG.dayLen) {
    phase = 'dusk';
    const k = (within - (CFG.dayLen - CFG.duskLen)) / CFG.duskLen;
    light = 1 - k * 0.85;
  } else if (within < CFG.dayLen + CFG.dawnLen) {
    phase = 'dawn';
    const k = (within - CFG.dayLen) / CFG.dawnLen;
    light = 0.15 + k * 0.85;
  } else {
    phase = 'night';
    light = 0.15;
  }
  return { phase, light, day, within, cycle, night: phase === 'night' || phase === 'dawn' || phase === 'dusk' };
}
