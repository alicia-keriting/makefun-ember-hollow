// World renderer: camera-followed tiles, trees, rocks, bushes, the player, wolves,
// campfire light, a day/night light ramp and simple weather. One clear job: paint
// the frame from game state, never mutate it.

import { CFG } from './config.js';
import { TILE, tileAt, clockState } from './world.js';
import { hashTile } from './rng.js';
import { roundRect } from './hud.js';

export function drawWorld(ctx, world, player, wolves, t, camera) {
  const { viewW: W, viewH: H, tile } = CFG;
  const clock = clockState(t);
  const camX = camera.x;
  const camY = camera.y;

  const x0 = Math.max(0, Math.floor(camX / tile) - 1);
  const y0 = Math.max(0, Math.floor(camY / tile) - 1);
  const x1 = Math.min(world.w, Math.ceil((camX + W) / tile) + 1);
  const y1 = Math.min(world.h, Math.ceil((camY + H) / tile) + 1);

  // Water bed + grass base.
  ctx.fillStyle = '#12242e';
  ctx.fillRect(0, 0, W, H);

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const sx = Math.round(x * tile - camX);
      const sy = Math.round(y * tile - camY);
      const kind = tileAt(world, x, y);
      const h = hashTile(x, y, world.seed);
      if (kind === TILE.WATER) {
        ctx.fillStyle = h > 0.5 ? '#16303c' : '#142b36';
        ctx.fillRect(sx, sy, tile, tile);
        // ripple
        const wave = Math.sin(t * 1.6 + x * 0.9 + y * 0.6) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(120, 180, 195, ${0.05 + wave * 0.07})`;
        ctx.fillRect(sx, sy + 8 + wave * 6, tile, 3);
      } else if (kind === TILE.SAND) {
        ctx.fillStyle = h > 0.5 ? '#b9a677' : '#b2a074';
        ctx.fillRect(sx, sy, tile, tile);
        if (h > 0.86) {
          ctx.fillStyle = '#9c8b62';
          ctx.fillRect(sx + (h * 23) % 24, sy + (h * 41) % 24, 3, 3);
        }
      } else if (kind === TILE.PATH) {
        ctx.fillStyle = h > 0.5 ? '#6b563a' : '#655136';
        ctx.fillRect(sx, sy, tile, tile);
      } else {
        ctx.fillStyle = h > 0.5 ? '#2f5133' : '#2c4c30';
        ctx.fillRect(sx, sy, tile, tile);
        if (h > 0.8) {
          ctx.fillStyle = '#3a6140';
          ctx.fillRect(sx + (h * 29) % 26, sy + (h * 17) % 26, 2, 5);
        } else if (h < 0.06) {
          ctx.fillStyle = '#4a7a52';
          ctx.fillRect(sx + (h * 97) % 24, sy + (h * 61) % 24, 4, 4);
        }
      }
    }
  }

  // Depth-sorted props: bushes and rocks first, then trees, then actors.
  const props = [];
  for (const f of world.features) {
    const sx = f.x * tile + tile / 2 - camX;
    const sy = f.y * tile + tile / 2 - camY;
    if (sx < -80 || sy < -110 || sx > W + 80 || sy > H + 80) continue;
    props.push({ type: f.kind, f, sx, sy });
  }
  props.push({ type: 'player', sx: player.x - camX, sy: player.y - camY });
  for (const wolf of wolves) props.push({ type: 'wolf', wolf, sx: wolf.x - camX, sy: wolf.y - camY });
  props.push({ type: 'fires', list: player.fires });
  props.sort((a, b) => (a.sy ?? 0) - (b.sy ?? 0));

  for (const p of props) {
    if (p.type === 'tree') drawTree(ctx, p.sx, p.sy, p.f, t);
    else if (p.type === 'rock') drawRock(ctx, p.sx, p.sy, p.f);
    else if (p.type === 'bush') drawBush(ctx, p.sx, p.sy, p.f, t);
    else if (p.type === 'player') drawPlayer(ctx, p.sx, p.sy, player, t);
    else if (p.type === 'wolf') drawWolf(ctx, p.sx, p.sy, p.wolf, t);
    else if (p.type === 'fires') for (const f of p.list) drawFire(ctx, f.x - camX, f.y - camY, f, t);
  }

  applyLight(ctx, world, player, wolves, t, camX, camY, clock);
  drawWeather(ctx, t, clock);
}

function drawTree(ctx, x, y, f, t) {
  const sway = Math.sin(t * 0.9 + f.seed) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3524';
  ctx.fillRect(x - 4, y - 10, 8, 24);
  const dmg = 1 - f.hp / f.maxHp;
  ctx.fillStyle = dmg > 0.5 ? '#25472b' : '#2a5330';
  ctx.beginPath();
  ctx.arc(x + sway, y - 24, 20, 0, Math.PI * 2);
  ctx.arc(x - 12 + sway, y - 14, 14, 0, Math.PI * 2);
  ctx.arc(x + 13 + sway, y - 13, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#356a3d';
  ctx.beginPath();
  ctx.arc(x - 5 + sway, y - 30, 9, 0, Math.PI * 2);
  ctx.fill();
  if (dmg > 0) {
    ctx.fillStyle = '#c9b487';
    ctx.fillRect(x - 3, y - 2, 6, 3 + dmg * 6);
  }
}

function drawRock(ctx, x, y, f) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 9, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6d757c';
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 9);
  ctx.lineTo(x - 8, y - 8);
  ctx.lineTo(x + 4, y - 12);
  ctx.lineTo(x + 14, y - 2);
  ctx.lineTo(x + 12, y + 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#858d94';
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 6);
  ctx.lineTo(x + 3, y - 9);
  ctx.lineTo(x + 8, y - 3);
  ctx.closePath();
  ctx.fill();
  if (f.hp < f.maxHp) {
    ctx.strokeStyle = '#3d4348';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 6);
    ctx.lineTo(x + 2, y + 2);
    ctx.lineTo(x - 2, y + 8);
    ctx.stroke();
  }
}

function drawBush(ctx, x, y, f, t) {
  const ready = f.regrow <= 0;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#26502e';
  ctx.beginPath();
  ctx.arc(x, y - 2, 13, 0, Math.PI * 2);
  ctx.arc(x - 9, y + 3, 9, 0, Math.PI * 2);
  ctx.arc(x + 9, y + 3, 9, 0, Math.PI * 2);
  ctx.fill();
  if (ready) {
    ctx.fillStyle = '#d94b73';
    const bob = Math.sin(t * 2 + f.seed) * 0.5;
    for (const [ox, oy] of [[-6, -4], [4, -6], [0, 3], [8, 2]]) {
      ctx.beginPath();
      ctx.arc(x + ox, y + oy + bob, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#1c3d22';
    ctx.beginPath();
    ctx.arc(x, y - 2, 13, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, x, y, player, t) {
  const bob = Math.sin(player.step) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // legs
  ctx.fillStyle = '#3b4a63';
  ctx.fillRect(x - 7, y + 2, 5, 11 + Math.sin(player.step) * 2);
  ctx.fillRect(x + 2, y + 2, 5, 11 - Math.sin(player.step) * 2);
  // coat
  ctx.fillStyle = '#8c5a33';
  roundRect(ctx, x - 10, y - 14 + bob, 20, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#6f4527';
  ctx.fillRect(x - 10, y - 2 + bob, 20, 4);
  // head + hood
  ctx.fillStyle = '#e3c49b';
  ctx.beginPath();
  ctx.arc(x, y - 20 + bob, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5f3d22';
  ctx.beginPath();
  ctx.arc(x, y - 23 + bob, 8, Math.PI, Math.PI * 2);
  ctx.fill();

  // tool in hand, swung on attack
  const swing = player.swing > 0 ? 1 - player.swing / CFG.swingTime : 0;
  const ang = player.facing + (player.swing > 0 ? Math.sin(swing * Math.PI) * 1.3 - 0.6 : 0.4);
  const hx = x + Math.cos(ang) * 16;
  const hy = y + bob - 4 + Math.sin(ang) * 16;
  if (player.equipped === 'spear') {
    ctx.strokeStyle = '#c9b487';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx - Math.cos(ang) * 16, hy - Math.sin(ang) * 16);
    ctx.lineTo(hx + Math.cos(ang) * 14, hy + Math.sin(ang) * 14);
    ctx.stroke();
    ctx.fillStyle = '#aab3ba';
    ctx.beginPath();
    ctx.arc(hx + Math.cos(ang) * 16, hy + Math.sin(ang) * 16, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (player.hasAxe) {
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx - Math.cos(ang) * 8, hy - Math.sin(ang) * 8);
    ctx.lineTo(hx + Math.cos(ang) * 10, hy + Math.sin(ang) * 10);
    ctx.stroke();
    ctx.fillStyle = '#b9c0c6';
    ctx.fillRect(hx + Math.cos(ang) * 8 - 4, hy + Math.sin(ang) * 8 - 6, 9, 8);
  }

  if (player.swing > 0) {
    ctx.strokeStyle = 'rgba(255, 236, 190, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 4, CFG.reach * 0.8, player.facing - 0.9, player.facing + 0.5);
    ctx.stroke();
  }
}

function drawWolf(ctx, x, y, wolf, t) {
  const limp = wolf.hurt > 0 ? 2 : 0;
  const bob = Math.sin(wolf.step) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 9, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // body
  ctx.fillStyle = wolf.hurt > 0 ? '#c98b8b' : '#5a616b';
  roundRect(ctx, x - 15, y - 8 + bob + limp, 30, 15, 7);
  ctx.fill();
  // legs
  ctx.fillStyle = '#4a5059';
  ctx.fillRect(x - 11, y + 4, 4, 8 + Math.sin(wolf.step) * 2);
  ctx.fillRect(x + 6, y + 4, 4, 8 - Math.sin(wolf.step) * 2);
  // head, ears, snout
  ctx.fillStyle = '#646c77';
  ctx.beginPath();
  ctx.arc(x + 15, y - 6 + bob, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a616b';
  ctx.beginPath();
  ctx.moveTo(x + 10, y - 11 + bob);
  ctx.lineTo(x + 13, y - 19 + bob);
  ctx.lineTo(x + 16, y - 11 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a3f46';
  ctx.fillRect(x + 19, y - 5 + bob, 7, 5);
  // eyes: red when lunging
  ctx.fillStyle = wolf.bite > 0 ? '#ff5a45' : '#ffd23f';
  ctx.fillRect(x + 14, y - 9 + bob, 3, 3);
  // tail
  ctx.strokeStyle = '#4a5059';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 14, y - 4 + bob);
  ctx.quadraticCurveTo(x - 24, y - 10 + Math.sin(t * 4 + wolf.id) * 4, x - 26, y - 2);
  ctx.stroke();

  // health pip so hits read instantly
  if (wolf.hp < CFG.wolfHp) {
    ctx.fillStyle = '#241113';
    ctx.fillRect(x - 14, y - 24, 28, 4);
    ctx.fillStyle = '#c4453a';
    ctx.fillRect(x - 14, y - 24, 28 * Math.max(0, wolf.hp / CFG.wolfHp), 4);
  }
}

function drawFire(ctx, x, y, fire, t) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 6, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // stone ring
  ctx.fillStyle = '#7d8288';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 14, y + Math.sin(a) * 7, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // logs
  ctx.strokeStyle = '#5b4227';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 9, y + 4);
  ctx.lineTo(x + 9, y - 2);
  ctx.moveTo(x - 9, y - 2);
  ctx.lineTo(x + 9, y + 4);
  ctx.stroke();
  // flame: layered, flickering
  const flick = Math.sin(t * 11 + x) * 3;
  const low = fire.fuel < 30;
  const scale = low ? 0.55 : 1;
  ctx.fillStyle = low ? 'rgba(224, 120, 44, 0.85)' : '#f28c28';
  ctx.beginPath();
  ctx.moveTo(x - 8 * scale, y + 2);
  ctx.quadraticCurveTo(x - 10 * scale, y - 14 * scale + flick, x + flick * 0.5, y - 24 * scale - flick);
  ctx.quadraticCurveTo(x + 10 * scale, y - 14 * scale - flick, x + 8 * scale, y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(x - 4 * scale, y + 2);
  ctx.quadraticCurveTo(x - 5 * scale, y - 8 * scale - flick * 0.5, x, y - 14 * scale + flick * 0.5);
  ctx.quadraticCurveTo(x + 5 * scale, y - 8 * scale + flick * 0.5, x + 4 * scale, y + 2);
  ctx.closePath();
  ctx.fill();
}

// Night overlay with radial holes punched for the player's lantern and every fire,
// so light is a real resource you can see the shape of.
function applyLight(ctx, world, player, wolves, t, camX, camY, clock) {
  const { viewW: W, viewH: H } = CFG;
  const darkness = 1 - clock.light;
  if (darkness <= 0.02) return;

  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const o = off.getContext('2d');
  o.fillStyle = `rgba(8, 12, 26, ${Math.min(0.88, darkness * 0.9)})`;
  o.fillRect(0, 0, W, H);
  // Erase the darkness where light falls: destination-out carves transparent holes
  // through the night layer so the lit ground beneath shows through.
  o.globalCompositeOperation = 'destination-out';

  const punch = (x, y, r, strength) => {
    const g = o.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.55})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = g;
    o.beginPath();
    o.arc(x, y, r, 0, Math.PI * 2);
    o.fill();
  };

  punch(player.x - camX, player.y - camY, 190, 0.95);
  for (const f of player.fires) {
    const pulse = 1 + Math.sin(t * 7 + f.x) * 0.05;
    punch(f.x - camX, f.y - camY, CFG.fireRadius * pulse, 1);
  }
  o.globalCompositeOperation = 'source-over';
  ctx.drawImage(off, 0, 0);

  // Warm halo over the holes: firelight should read as orange, not just "absent dark".
  for (const f of player.fires) {
    const pulse = 1 + Math.sin(t * 7 + f.x) * 0.05;
    const g = ctx.createRadialGradient(f.x - camX, f.y - camY, 0, f.x - camX, f.y - camY, CFG.fireRadius * pulse);
    g.addColorStop(0, 'rgba(255, 170, 70, 0.30)');
    g.addColorStop(1, 'rgba(255, 170, 70, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x - camX, f.y - camY, CFG.fireRadius * pulse, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWeather(ctx, t, clock) {
  const { viewW: W, viewH: H } = CFG;
  // Drizzle during the day of every second day: visible streaks, cool tint.
  const rainy = clock.day % 2 === 0 && clock.phase !== 'night';
  if (rainy) {
    ctx.strokeStyle = 'rgba(160, 195, 210, 0.30)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const seedX = (i * 137.5) % W;
      const speed = 620 + (i % 7) * 40;
      const yy = ((t * speed + i * 83) % (H + 40)) - 20;
      const xx = (seedX + t * 60) % W;
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx - 6, yy + 16);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(70, 105, 130, 0.10)';
    ctx.fillRect(0, 0, W, H);
  }
  // Warm vignette at golden hour.
  if (clock.phase === 'dusk' || clock.phase === 'dawn') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, clock.phase === 'dusk' ? 'rgba(255, 140, 60, 0.16)' : 'rgba(120, 150, 255, 0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}

// Camera: follows the player with a gentle lead toward the aim so danger ahead
// stays on screen.
export function cameraFor(player, aimX, aimY) {
  const leadX = (aimX - player.x) * 0.12;
  const leadY = (aimY - player.y) * 0.12;
  const x = clamp(player.x - CFG.viewW / 2 + leadX, 0, CFG.worldW * CFG.tile - CFG.viewW);
  const y = clamp(player.y - CFG.viewH / 2 + leadY, 0, CFG.worldH * CFG.tile - CFG.viewH);
  return { x, y };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
