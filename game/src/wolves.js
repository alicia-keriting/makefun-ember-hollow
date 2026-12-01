// The threat: grey wolves that spawn at dusk, hunt by sight, bite in melee, and
// keep away from lit campfires. They flee at dawn and drop meat when killed.

import { CFG } from './config.js';
import { clockState, walkable } from './world.js';
import { nearFire } from './player.js';

let nextId = 1;

export function createWolf(x, y) {
  return {
    id: nextId++,
    x,
    y,
    hp: CFG.wolfHp,
    speed: CFG.wolfSpeed * (0.9 + Math.random() * 0.2),
    attackCd: 0,
    hurt: 0,
    knock: 0,
    state: 'hunt', // hunt | flee
    bite: 0,       // animation timer for the lunge
    step: Math.random() * 6,
  };
}

// Spawn a pack around the player when night falls: never on water, never on top of
// the player, always inside sight range so the threat is visible before it lands.
export function spawnPack(world, player, count) {
  const pack = [];
  let guard = 0;
  while (pack.length < count && guard < 200) {
    guard++;
    const ang = Math.random() * Math.PI * 2;
    const dist = 300 + Math.random() * 180;
    const x = player.x + Math.cos(ang) * dist;
    const y = player.y + Math.sin(ang) * dist;
    if (!walkable(world, x / CFG.tile, y / CFG.tile)) continue;
    pack.push(createWolf(x, y));
  }
  return pack;
}

export function updateWolves(wolves, world, player, dt, t) {
  const clock = clockState(t);
  const out = [];

  for (const wolf of wolves) {
    if (wolf.hp <= 0) continue; // killed; player.js logs the drop
    if (wolf.hurt > 0) wolf.hurt -= dt;
    if (wolf.attackCd > 0) wolf.attackCd -= dt;
    if (wolf.bite > 0) wolf.bite -= dt;

    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    const fire = nearFire(player, wolf.x, wolf.y);

    // Firelight scatters them: they circle outside its radius instead of charging.
    if (fire) {
      wolf.state = 'flee';
      const fx = wolf.x - fire.x;
      const fy = wolf.y - fire.y;
      const fd = Math.hypot(fx, fy) || 1;
      moveWolf(wolf, world, (fx / fd) * wolf.speed * dt, (fy / fd) * wolf.speed * dt);
      wolf.step += dt * 8;
      out.push(wolf); // flee, not despawn: circling the light is the whole threat
      continue;
    }

    if (!clock.night || clock.phase === 'dusk' && dist > CFG.wolfSight) {
      // At dawn (or out of sight at dusk) they melt back into the treeline.
      if (clock.phase === 'day' || clock.phase === 'dawn') {
        const ang = Math.atan2(-dy, -dx);
        moveWolf(wolf, world, Math.cos(ang) * wolf.speed * dt, Math.sin(ang) * wolf.speed * dt);
        if (dist > 620) continue; // despawn off-screen
        out.push(wolf);
        continue;
      }
    }

    if (dist > CFG.wolfSight && wolf.state !== 'flee') {
      // Out of sight: drift toward the player so packs re-engage rather than idling.
      moveWolf(wolf, world, (dx / dist) * wolf.speed * 0.5 * dt, (dy / dist) * wolf.speed * 0.5 * dt);
      out.push(wolf);
      continue;
    }

    if (dist <= CFG.wolfAttackRange) {
      if (wolf.attackCd <= 0) {
        wolf.attackCd = CFG.wolfAttackCd;
        wolf.bite = 0.25;
        player.hp = Math.max(0, player.hp - CFG.wolfDamage);
        player.hurtFlash = 0.3;
      }
      // Hold position while chewing; a small sidestep keeps the pack from stacking.
      const side = Math.sin(t * 3 + wolf.id) * 0.4;
      moveWolf(wolf, world, -dx / dist * 8 * dt + -dy / dist * side * 20 * dt, -dy / dist * 8 * dt + dx / dist * side * 20 * dt);
    } else {
      // Knockback decays after a hit.
      if (wolf.knock > 0) {
        const k = wolf.knock * dt;
        moveWolf(wolf, world, -(dx / dist) * -k, -(dy / dist) * -k);
        wolf.knock = Math.max(0, wolf.knock - dt * 60);
      }
      moveWolf(wolf, world, (dx / dist) * wolf.speed * dt, (dy / dist) * wolf.speed * dt);
    }
    wolf.step += dt * 8;
    out.push(wolf);
  }
  return out;
}

function moveWolf(wolf, world, mx, my) {
  const nx = wolf.x + mx;
  const ny = wolf.y + my;
  if (walkable(world, nx / CFG.tile, wolf.y / CFG.tile)) wolf.x = nx;
  if (walkable(world, wolf.x / CFG.tile, ny / CFG.tile)) wolf.y = ny;
}
