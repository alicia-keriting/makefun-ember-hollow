// Ember Hollow — boot, loop and staging.
// Loads the seeded island, wires input to the survivor, runs the wolf pack and the
// day/night clock, and honours ?shot=<name>&seed=<n> so screenshots are staged
// renders of the real game rather than edited images.

import { CFG } from './config.js';
import { createWorld, clockState, tileAt, TILE } from './world.js';
import { createPlayer, updatePlayer, act, eat, craftCampfire, craftSpear, feedFire, nearFire } from './player.js';
import { spawnPack, updateWolves } from './wolves.js';
import { drawWorld, cameraFor } from './render.js';
import { drawHud } from './hud.js';
import { attachInput, moveAxis, tap, pointer, keys, endFrame } from './input.js';
import { stageShot } from './stage.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || CFG.defaultSeed;
const shot = params.get('shot');

const world = createWorld(seed);
const player = createPlayer(world);
const messages = [];
const state = {
  t: 0,
  wolves: [],
  packed: 0,       // wolves that have spawned for the current night
  aimX: player.x + 100,
  aimY: player.y,
  over: false,
  overAt: 0,
  killsTotal: 0,
};

function log(text) {
  messages.push({ text, at: state.t });
  if (messages.length > 8) messages.shift();
}
state.log = log;

attachInput(canvas);

// ---- staging: real game state, posed for the camera ------------------------
if (shot) stageShot({ shot, world, player, state, params, log });

// ---- one frame -------------------------------------------------------------
function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000);
  frame.last = now;
  if (!state.over) state.t += dt;

  const aimAngle = Math.atan2(state.aimY - player.y, state.aimX - player.x);

  if (!state.over) {
    updatePlayer(player, world, dt, moveAxis(), aimAngle);

    // Spawn a pack when night arrives, once per cycle.
    const clock = clockState(state.t);
    if ((clock.phase === 'dusk' || clock.phase === 'night') && state.packed < clock.day) {
      state.packed = clock.day;
      const n = 2 + Math.min(3, clock.day);
      state.wolves.push(...spawnPack(world, player, n));
      log(`Dusk: ${n} wolves are on the prowl`);
    }
    state.wolves = updateWolves(state.wolves, world, player, dt, state.t);

    // Harvest kills into the pack.
    for (let i = state.wolves.length - 1; i >= 0; i--) {
      if (state.wolves[i].hp <= 0) {
        state.wolves.splice(i, 1);
        player.inv.meat += 1;
        player.kills++;
        state.killsTotal++;
        log('Wolf down — collected meat');
      }
    }

    // --- actions -----------------------------------------------------------
    const aiming = pointer.down || keys.has('Space');
    if (aiming) {
      const result = act(player, world, state.wolves, state.t);
      if (result.kind === 'chop' || result.kind === 'mine') log(result.kind === 'chop' ? 'Chopping tree…' : 'Mining rock…');
      else if (result.kind === 'pick') log(`Picked ${result.n} sunberries`);
      else if (result.kind === 'chop-down') log(`Tree felled: +${result.n} wood`);
      else if (result.kind === 'mine-down') log(`Rock broken: +${result.n} stone`);
      else if (result.kind === 'hit-wolf') log(`Hit wolf for ${result.dmg}`);
    }
    if (tap('Digit1')) craftCampfire(player, log);
    if (tap('Digit2')) craftSpear(player, log);
    if (tap('KeyE')) eat(player, log);
    if (tap('KeyF')) {
      const f = nearFire(player, player.x, player.y);
      if (f) feedFire(player, f, log);
      else log('No campfire nearby to feed');
    }
    if (tap('KeyQ')) {
      player.equipped = player.equipped === 'spear' ? 'hands' : 'spear';
      log(`Equipped ${player.equipped}`);
    }

    if (player.hp <= 0 && !state.over) {
      state.over = true;
      state.overAt = state.t;
      log('You fell to the hollow… press R to try again');
    }
  } else if (tap('KeyR')) {
    location.reload();
  }

  // Pointer aim in world space.
  const camera = cameraFor(player, state.aimX, state.aimY);
  state.aimX = (pointer.x + camera.x);
  state.aimY = (pointer.y + camera.y);

  ctx.save();
  drawWorld(ctx, world, player, state.wolves, state.t, camera);
  drawHud(ctx, player, state.t, messages);

  if (state.over) drawGameOver(ctx, state);
  else if (state.t < 6 && !shot) drawIntro(ctx, state.t);

  ctx.restore();
  endFrame();
  requestAnimationFrame(frame);
}

function drawIntro(ctx, t) {
  const a = t < 4 ? Math.min(1, t) : Math.max(0, 1 - (t - 4) / 2);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(8, 11, 15, 0.8)';
  ctx.fillRect(0, 0, CFG.viewW, 96);
  ctx.fillStyle = '#f2ead4';
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('EMBER HOLLOW', CFG.viewW / 2, 44);
  ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = '#c9d4c4';
  ctx.fillText('gather by day · craft a fire · survive the wolves', CFG.viewW / 2, 72);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(8, 6, 6, 0.78)';
  ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8b4ae';
  ctx.font = 'bold 44px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('THE HOLLOW TOOK YOU', CFG.viewW / 2, CFG.viewH / 2 - 24);
  ctx.fillStyle = '#c9d4c4';
  ctx.font = '17px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`survived ${Math.floor(state.t)}s · day ${clockState(state.t).day} · ${state.killsTotal} wolves felled`, CFG.viewW / 2, CFG.viewH / 2 + 12);
  ctx.fillText('press R to walk back in', CFG.viewW / 2, CFG.viewH / 2 + 44);
  ctx.textAlign = 'left';
}

requestAnimationFrame(frame);
