// Player, inventory and crafting: movement with collision, health and hunger, the
// gather/act swing, and the two recipes that turn wood and stone into safety.

import { CFG } from './config.js';
import { walkable, featureAt, tileAt, TILE } from './world.js';

export function createPlayer(world) {
  const cx = world.w / 2;
  const cy = world.h / 2;
  return {
    x: cx * CFG.tile,
    y: cy * CFG.tile,
    facing: 0,
    hp: CFG.startHealth,
    hunger: CFG.startHunger,
    inv: { wood: 0, stone: 0, berry: 0, meat: 0 },
    equipped: 'hands', // hands | axe | spear
    hasAxe: false,
    hasSpear: false,
    swing: 0,          // seconds left in the current swing animation
    swingCd: 0,
    fires: [],         // {x, y, fuel} built campfires
    built: { fires: 0, spear: false },
    kills: 0,
    gathered: 0,
    hurtFlash: 0,
    step: 0,
  };
}

export function updatePlayer(player, world, dt, axis, aimAngle) {
  player.facing = aimAngle;
  const speed = CFG.playerSpeed;
  const nx = player.x + axis.x * speed * dt;
  const ny = player.y + axis.y * speed * dt;
  const r = CFG.playerRadius;
  // Axis-separated collision so the player slides along trees and shorelines.
  if (walkable(world, (nx + Math.sign(axis.x) * r) / CFG.tile, player.y / CFG.tile)) player.x = nx;
  if (walkable(world, player.x / CFG.tile, (ny + Math.sign(axis.y) * r) / CFG.tile)) player.y = ny;
  if (axis.x !== 0 || axis.y !== 0) player.step += dt * 9;

  if (player.swingCd > 0) player.swingCd -= dt;
  if (player.swing > 0) player.swing -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;

  // Hunger ticks down; well-fed survivors heal, starving ones bleed.
  player.hunger = Math.max(0, player.hunger - CFG.hungerDrain * dt);
  if (player.hunger <= 0) {
    player.hp = Math.max(0, player.hp - CFG.starvingDps * dt);
  } else if (player.hunger >= CFG.regenHungerAt && player.hp < CFG.startHealth) {
    player.hp = Math.min(CFG.startHealth, player.hp + CFG.regenHealth * dt);
  }

  for (const f of player.fires) f.fuel = Math.max(0, f.fuel - dt);
  player.fires = player.fires.filter((f) => f.fuel > 0);
}

// The single "act" bound to click/space: swing at a wolf, chop a tree, mine a rock
// or pick a berry bush, whichever is in front of the player within reach.
export function act(player, world, wolves, now) {
  if (player.swingCd > 0) return { kind: 'none' };
  player.swingCd = CFG.swingCd;
  player.swing = CFG.swingTime;
  const tx = player.x + Math.cos(player.facing) * CFG.reach;
  const ty = player.y + Math.sin(player.facing) * CFG.reach;

  // Wolves first: the swing defends.
  let best = null;
  let bestD = CFG.reach + 14;
  for (const wolf of wolves) {
    const d = Math.hypot(wolf.x - tx, wolf.y - ty);
    if (d < bestD) {
      best = wolf;
      bestD = d;
    }
  }
  if (best) {
    const dmg = player.equipped === 'spear' ? CFG.spearDmg : player.hasAxe ? CFG.axeDmg : 14;
    best.hp -= dmg;
    best.knock = 26;
    best.hurt = 0.18;
    return { kind: 'hit-wolf', dmg };
  }

  const tx2 = Math.floor(tx / CFG.tile);
  const ty2 = Math.floor(ty / CFG.tile);
  const feature = featureAt(world, tx2, ty2);
  if (feature) {
    if (feature.kind === 'bush') {
      feature.regrow = CFG.bushRegrow;
      player.inv.berry += CFG.berryPerPick;
      player.gathered += CFG.berryPerPick;
      return { kind: 'pick', item: 'berry', n: CFG.berryPerPick };
    }
    feature.hp -= CFG.chopDamage;
    if (feature.hp <= 0) {
      const idx = world.features.indexOf(feature);
      if (idx >= 0) world.features.splice(idx, 1);
      if (feature.kind === 'tree') {
        player.inv.wood += CFG.woodPerTree;
        player.gathered += CFG.woodPerTree;
        return { kind: 'chop-down', item: 'wood', n: CFG.woodPerTree };
      }
      player.inv.stone += CFG.stonePerRock;
      player.gathered += CFG.stonePerRock;
      return { kind: 'mine-down', item: 'stone', n: CFG.stonePerRock };
    }
    return { kind: feature.kind === 'tree' ? 'chop' : 'mine', hp: feature.hp };
  }
  return { kind: 'none' };
}

export function eat(player, log) {
  if (player.inv.berry > 0) {
    player.inv.berry--;
    player.hunger = Math.min(100, player.hunger + CFG.berryHunger);
    log('Ate a sunberry (+hunger)');
    return true;
  }
  if (player.inv.meat > 0) {
    player.inv.meat--;
    player.hunger = Math.min(100, player.hunger + CFG.meatHunger);
    player.hp = Math.min(CFG.startHealth, player.hp + CFG.meatHealth);
    log('Ate roasted meat (+hunger, +health)');
    return true;
  }
  log('Nothing edible in the pack');
  return false;
}

export function craftCampfire(player, log) {
  const cost = CFG.recipeCampfire;
  if (player.inv.wood < cost.wood || player.inv.stone < cost.stone) {
    log(`Campfire needs ${cost.wood} wood + ${cost.stone} stone`);
    return false;
  }
  player.inv.wood -= cost.wood;
  player.inv.stone -= cost.stone;
  player.fires.push({ x: player.x + Math.cos(player.facing) * 46, y: player.y + Math.sin(player.facing) * 46, fuel: CFG.fireFuel });
  player.built.fires++;
  log('Campfire lit — the wolves keep their distance');
  return true;
}

export function craftSpear(player, log) {
  const cost = CFG.recipeSpear;
  if (player.hasSpear) {
    log('Already carrying a spear');
    return false;
  }
  if (player.inv.wood < cost.wood || player.inv.stone < cost.stone) {
    log(`Spear needs ${cost.wood} wood + ${cost.stone} stone`);
    return false;
  }
  player.inv.wood -= cost.wood;
  player.inv.stone -= cost.stone;
  player.hasSpear = true;
  player.equipped = 'spear';
  player.built.spear = true;
  log('Crafted a flint spear — equipped');
  return true;
}

export function nearFire(player, x, y) {
  for (const f of player.fires) {
    if (Math.hypot(f.x - x, f.y - y) < CFG.fireRadius) return f;
  }
  return null;
}

export function feedFire(player, fire, log) {
  if (player.inv.wood < 1) {
    log('No wood to feed the fire');
    return false;
  }
  player.inv.wood--;
  fire.fuel = Math.min(CFG.fireFuel + CFG.fireFeed, fire.fuel + CFG.fireFeed);
  log('Fed the fire (+light)');
  return true;
}

export { tileAt, TILE };
