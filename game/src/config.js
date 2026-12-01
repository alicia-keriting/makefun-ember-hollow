// Tunables for Ember Hollow: every balance number, size and timing lives here so the
// game loop, the HUD and the staging hooks all read the same constants.

export const CFG = {
  viewW: 1280,
  viewH: 720,
  tile: 32,
  worldW: 72,
  worldH: 72,

  // Clock: one full cycle is day + night; dusk and dawn are the ramps inside them.
  dayLen: 150,
  nightLen: 90,
  duskLen: 14,
  dawnLen: 12,

  // Player feel.
  playerSpeed: 168,
  playerRadius: 11,
  reach: 52,
  swingCd: 0.42,
  swingTime: 0.2,
  startHealth: 100,
  startHunger: 100,
  hungerDrain: 0.3,      // per second while alive
  starvingDps: 2.5,      // health lost per second at zero hunger
  regenHealth: 0.45,     // health regained per second while well fed
  regenHungerAt: 70,     // hunger needed for regen

  // Gathering.
  chopDamage: 34,
  treeHp: 100,
  rockHp: 100,
  woodPerTree: 3,
  stonePerRock: 3,
  berryPerPick: 2,
  bushRegrow: 45,

  // Crafting: spend gathered resources to answer the night.
  recipeCampfire: { wood: 5, stone: 3 },
  recipeSpear: { wood: 3, stone: 1 },
  fireFuel: 150,         // seconds of light per fire
  fireFeed: 40,          // seconds added per log fed in
  fireRadius: 155,

  // Food.
  berryHunger: 16,
  meatHunger: 26,
  meatHealth: 6,

  // Wolves: the threat that owns the dark.
  wolfHp: 100,
  wolfSpeed: 104,
  wolfSight: 430,
  wolfDamage: 9,
  wolfAttackCd: 0.9,
  wolfAttackRange: 34,
  spearDmg: 40,
  spearReach: 64,
  axeDmg: 26,

  // Screenshots / staging.
  defaultSeed: 7,
};
