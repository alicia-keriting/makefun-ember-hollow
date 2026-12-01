// Screenshot staging: pose a live game state for the camera. Each shot drives the
// same state object the play loop uses — no special rendering path, so what the
// screenshots show is what a player sees.

import { CFG } from './config.js';
import { spawnPack } from './wolves.js';

export function stageShot({ shot, world, player, state, params, log }) {
  const seedShift = Number(params.get('shift') || 0);
  state.t = 0;

  // Every staged shot starts kitted so the HUD reads as mid-run, not a fresh spawn.
  const kit = () => {
    player.inv.wood = 8;
    player.inv.stone = 5;
    player.inv.berry = 3;
    player.hp = 82;
    player.hunger = 64;
    player.hasAxe = true;
    player.equipped = 'axe' in player ? player.equipped : 'hands';
  };
  kit();

  const place = (tileX, tileY) => {
    player.x = tileX * CFG.tile + 16;
    player.y = tileY * CFG.tile + 16;
    state.aimX = player.x + 120;
    state.aimY = player.y;
  };

  const cx = Math.floor(world.w / 2);
  const cy = Math.floor(world.h / 2);

  if (shot === 'day') {
    // Noon gathering: mid-swing at a tree, full inventory strip visible.
    state.t = CFG.dayLen * 0.4;
    place(cx - 6 + seedShift, cy - 4);
    const tree = world.features.find((f) => f.kind === 'tree' && Math.abs(f.x - (cx - 6 + seedShift)) <= 2 && Math.abs(f.y - (cy - 4)) <= 2);
    if (tree) {
      player.facing = Math.atan2(tree.y * CFG.tile + 16 - player.y, tree.x * CFG.tile + 16 - player.x);
      state.aimX = tree.x * CFG.tile + 16;
      state.aimY = tree.y * CFG.tile + 16;
      tree.hp = 40;
    }
    player.swing = CFG.swingTime * 0.6;
    player.swingCd = 0.3;
    log('Chopping tree… +wood for the campfire');
    log('Day 1 · gather before dusk');
  } else if (shot === 'dusk') {
    // Golden hour with a lit campfire and a spear in hand.
    state.t = CFG.dayLen - CFG.duskLen * 0.5;
    place(cx + 3, cy + 2);
    player.hasSpear = true;
    player.equipped = 'spear';
    player.inv.wood = 6;
    player.inv.stone = 4;
    player.fires.push({ x: player.x + 60, y: player.y + 30, fuel: 120 });
    player.built.fires = 1;
    log('Campfire lit — the wolves keep their distance');
    log('Crafted a flint spear — equipped');
  } else if (shot === 'night') {
    // Night, firelight, a pack closing in — the threat on screen.
    state.t = CFG.dayLen + CFG.nightLen * 0.35;
    place(cx - 2, cy + 5);
    player.hasSpear = true;
    player.equipped = 'spear';
    player.hp = 57;
    player.inv.wood = 4;
    player.inv.stone = 2;
    player.inv.meat = 1;
    player.fires.push({ x: player.x + 70, y: player.y - 20, fuel: 95 });
    state.packed = 1;
    const pack = spawnPack(world, player, 3);
    // Pose the pack: two charging from the dark, one circling the fire's edge.
    pack.forEach((wolf, i) => {
      const ang = -0.6 + i * 1.1;
      wolf.x = player.x + Math.cos(ang) * (150 + i * 55);
      wolf.y = player.y + Math.sin(ang) * (130 + i * 40);
      wolf.state = 'hunt';
      wolf.bite = i === 0 ? 0.2 : 0;
    });
    state.wolves.push(...pack);
    log('Night: wolves are on the prowl');
    log('Keep the fire fed — they will not cross the light');
  } else if (shot === 'built') {
    // Something gathered, something built: two fires, spear, stocked pack.
    state.t = CFG.dayLen + CFG.nightLen * 0.6;
    place(cx + 5, cy - 3);
    player.hasSpear = true;
    player.equipped = 'spear';
    player.inv.wood = 11;
    player.inv.stone = 7;
    player.inv.berry = 5;
    player.inv.meat = 2;
    player.fires.push({ x: player.x + 62, y: player.y + 36, fuel: 140 });
    player.fires.push({ x: player.x - 78, y: player.y - 44, fuel: 110 });
    player.built.fires = 2;
    state.packed = 2;
    // Both fires glow in frame; the pack waits just at the edge of the light.
    state.wolves.push(...spawnPack(world, player, 3).map((w, i) => {
      const ang = [2.5, -0.9, 0.6][i];
      const dist = [175, 205, 240][i];
      w.x = player.x + Math.cos(ang) * dist;
      w.y = player.y + Math.sin(ang) * dist * 0.7;
      return w;
    }));
    log('Two fires burning, pack stocked');
    log('Built: 2 campfires · 1 flint spear');
  } else {
    // Unknown shot: plain noon so a typo still renders a sane frame.
    state.t = CFG.dayLen * 0.4;
    place(cx, cy);
    log(`staged shot "${shot}" (fallback)`);
  }

  // Clamp pose onto land in case the shift pushed it into water.
  if (world.tiles[Math.floor(player.y / CFG.tile) * world.w + Math.floor(player.x / CFG.tile)] === 2) {
    player.x = cx * CFG.tile + 16;
    player.y = cy * CFG.tile + 16;
  }
  state.staged = shot;
}
