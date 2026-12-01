// HUD: health and hunger readouts, inventory strip, equipped tool, clock, built
// counts, the message line and the craft hints — drawn in the same ink-and-ember
// palette as the world so it reads as part of the art.

import { CFG } from './config.js';
import { clockState } from './world.js';

export function drawHud(ctx, player, t, messages) {
  const clock = clockState(t);
  const { viewW: W, viewH: H } = CFG;

  // ---- top-left: vitals ----------------------------------------------------
  panel(ctx, 14, 14, 262, 92);
  label(ctx, 'SURVIVOR', 26, 36, '#e8dfc8', 13);

  bar(ctx, 26, 46, 238, 18, player.hp / CFG.startHealth, '#c4453a', '#3a1a17', `HEALTH ${Math.ceil(player.hp)}`);
  bar(ctx, 26, 74, 238, 18, player.hunger / 100, '#d9a441', '#3a2f16', `HUNGER ${Math.ceil(player.hunger)}`);

  // ---- top-right: clock ----------------------------------------------------
  panel(ctx, W - 214, 14, 200, 66);
  const icon = clock.phase === 'night' ? '☾' : clock.phase === 'dusk' ? '◐' : clock.phase === 'dawn' ? '◑' : '☀';
  label(ctx, `${icon} DAY ${clock.day} · ${clock.phase.toUpperCase()}`, W - 200, 40, '#e8dfc8', 15);
  const next = clock.phase === 'day' ? `night in ${Math.ceil(CFG.dayLen - clock.within)}s`
    : clock.phase === 'dusk' ? 'wolves are coming'
    : clock.phase === 'night' ? `dawn in ${Math.ceil(CFG.dayLen + CFG.nightLen - clock.within)}s`
    : 'sunrise';
  label(ctx, next, W - 200, 62, '#9fb0a4', 12);

  // ---- bottom-left: message line ------------------------------------------
  let my = H - 40;
  for (let i = messages.length - 1; i >= 0 && i >= messages.length - 3; i--) {
    const m = messages[i];
    const age = m.at === undefined ? 0 : t - m.at;
    if (age > 6) continue;
    ctx.globalAlpha = age > 4.5 ? 1 - (age - 4.5) / 1.5 : 1;
    label(ctx, m.text, 20, my, '#f2ead4', 14);
    ctx.globalAlpha = 1;
    my -= 22;
  }

  // ---- bottom-centre: inventory strip -------------------------------------
  const slots = [
    ['wood', player.inv.wood, '#a9743f'],
    ['stone', player.inv.stone, '#9aa3ab'],
    ['berry', player.inv.berry, '#c9466b'],
    ['meat', player.inv.meat, '#b8604a'],
  ];
  const slotW = 92;
  const gap = 8;
  const total = slots.length * slotW + (slots.length - 1) * gap;
  const sx = (W - total) / 2;
  const sy = H - 78;
  for (let i = 0; i < slots.length; i++) {
    const [name, count, tint] = slots[i];
    const x = sx + i * (slotW + gap);
    ctx.fillStyle = 'rgba(10, 13, 17, 0.82)';
    ctx.strokeStyle = count > 0 ? '#5d6b5f' : '#333b36';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, sy, slotW, 60, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tint;
    roundRect(ctx, x + 10, sy + 10, 24, 24, 5);
    ctx.fill();
    ctx.fillStyle = '#e8dfc8';
    ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(count), x + slotW - 10, sy + 30);
    ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = '#9fb0a4';
    ctx.textAlign = 'center';
    ctx.fillText(name.toUpperCase(), x + slotW / 2, sy + 52);
  }

  // ---- bottom-right: tool + craft -----------------------------------------
  panel(ctx, W - 300, H - 122, 286, 108);
  const tool = player.equipped === 'spear' ? 'FLINT SPEAR' : player.hasAxe ? 'STONE AXE' : 'BARE HANDS';
  label(ctx, `TOOL  ${tool}`, W - 286, H - 98, '#e8dfc8', 13);
  const fc = CFG.recipeCampfire;
  const sc = CFG.recipeSpear;
  const fireOk = player.inv.wood >= fc.wood && player.inv.stone >= fc.stone;
  const spearOk = !player.hasSpear && player.inv.wood >= sc.wood && player.inv.stone >= sc.stone;
  label(ctx, `[1] campfire  ${fc.wood}w ${fc.stone}s${player.fires.length ? `  (lit ${player.fires.length})` : ''}`,
    W - 286, H - 76, fireOk ? '#8fd08a' : '#7d8a80', 12);
  label(ctx, `[2] spear     ${sc.wood}w ${sc.stone}s${player.hasSpear ? '  (crafted)' : ''}`,
    W - 286, H - 56, spearOk ? '#8fd08a' : '#7d8a80', 12);
  label(ctx, `[E] eat berry/meat   [F] feed fire`, W - 286, H - 34, '#7d8a80', 12);

  // ---- damage vignette -----------------------------------------------------
  if (player.hurtFlash > 0) {
    const a = Math.min(0.5, player.hurtFlash * 1.4);
    const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
    grad.addColorStop(0, 'rgba(160, 20, 16, 0)');
    grad.addColorStop(1, `rgba(160, 20, 16, ${a})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10, 13, 17, 0.78)';
  ctx.strokeStyle = '#3b463f';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
}

function label(ctx, text, x, y, color, size) {
  ctx.fillStyle = color;
  ctx.font = `${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function bar(ctx, x, y, w, h, ratio, fill, track, text) {
  ctx.fillStyle = track;
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, Math.max(6, w * Math.min(1, ratio)), h, 5);
  ctx.fill();
  ctx.fillStyle = '#f6efdd';
  ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + w / 2, y + h - 4);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
